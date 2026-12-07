-- =====================================================================
-- Serata — schema (SPEC §6)
-- =====================================================================

-- ===== Utility =====
create table public.admins (
  user_id uuid primary key references auth.users on delete cascade,
  created_at timestamptz not null default now()
);

-- Alfabeto senza 0/O/1/I/L (SPEC §3.3)
create or replace function public.generate_event_code()
returns text
language plpgsql
volatile
set search_path = public
as $$
declare
  alphabet constant text := 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
  candidate text;
  i int;
begin
  loop
    candidate := '';
    for i in 1..6 loop
      candidate := candidate || substr(alphabet, 1 + floor(random() * length(alphabet))::int, 1);
    end loop;
    exit when not exists (select 1 from public.events where code = candidate);
  end loop;
  return candidate;
end;
$$;

-- ===== Catalogo =====
create type public.catalog_kind as enum ('boardgame','switch_game','movie','series','dish');

create table public.catalog_items (
  id uuid primary key default gen_random_uuid(),
  kind public.catalog_kind not null,
  name text not null check (char_length(trim(name)) between 1 and 120),
  image_url text,
  notes text,
  tags text[] not null default '{}',
  metadata jsonb not null default '{}',   -- campi specifici per kind (SPEC §5.4)
  is_active boolean not null default true,
  created_at timestamptz not null default now()
);
create index catalog_items_kind_idx on public.catalog_items (kind, is_active);

-- ===== Eventi =====
create type public.event_status as enum ('draft','open','closed','archived');

create table public.events (
  id uuid primary key default gen_random_uuid(),
  code text unique not null default public.generate_event_code(),
  title text not null check (char_length(trim(title)) between 1 and 120),
  date_label text,
  description text,
  status public.event_status not null default 'draft',
  voting_deadline timestamptz,
  expected_guests int check (expected_guests is null or expected_guests between 1 and 200),
  -- Ordine sezioni: id dei poll (uuid come testo) e la chiave speciale 'contributions'
  section_order text[] not null default '{}',
  contributions_enabled boolean not null default true,
  poster_config jsonb not null default '{}',
  admin_notes text,
  created_by uuid references auth.users on delete set null,
  created_at timestamptz not null default now(),
  constraint events_code_format check (code ~ '^[ABCDEFGHJKMNPQRSTUVWXYZ23456789]{6}$')
);
create index events_status_idx on public.events (status);

create table public.participants (
  id uuid primary key default gen_random_uuid(),
  event_id uuid not null references public.events on delete cascade,
  user_id uuid not null references auth.users on delete cascade,  -- utente anonimo
  display_name text not null check (char_length(display_name) between 1 and 40),
  plus_ones int not null default 0 check (plus_ones between 0 and 5),
  plus_one_names text[] not null default '{}',
  created_at timestamptz not null default now(),
  unique (event_id, user_id)
);
create index participants_user_idx on public.participants (user_id);

-- ===== Sondaggi =====
create type public.poll_kind as enum ('menu','boardgame','switch','cinema','custom');
create type public.poll_mode as enum ('single','multi');
create type public.results_visibility as enum ('after_vote','after_close','always');

create table public.polls (
  id uuid primary key default gen_random_uuid(),
  event_id uuid not null references public.events on delete cascade,
  kind public.poll_kind not null,
  title text not null check (char_length(trim(title)) between 1 and 80),
  mode public.poll_mode not null default 'single',
  visibility public.results_visibility not null default 'after_vote',
  allow_guest_proposals boolean not null default true,
  deadline timestamptz,                    -- override della scadenza evento
  info_note text,                          -- es. "4 controller disponibili"
  position int not null default 0
);
create index polls_event_idx on public.polls (event_id);

create table public.poll_options (
  id uuid primary key default gen_random_uuid(),
  poll_id uuid not null references public.polls on delete cascade,
  catalog_item_id uuid references public.catalog_items on delete set null,
  label text not null check (char_length(trim(label)) between 1 and 120),
  image_url text,
  metadata jsonb not null default '{}',     -- snapshot dei campi utili
  proposed_by uuid references public.participants on delete cascade,  -- null = admin
  brought_by uuid references public.participants on delete set null,   -- "porto io" (giochi)
  created_at timestamptz not null default now()
);
create index poll_options_poll_idx on public.poll_options (poll_id);

create table public.votes (
  id uuid primary key default gen_random_uuid(),
  poll_id uuid not null references public.polls on delete cascade,
  option_id uuid not null references public.poll_options on delete cascade,
  participant_id uuid not null references public.participants on delete cascade,
  created_at timestamptz not null default now(),
  unique (option_id, participant_id)
);
create index votes_poll_idx on public.votes (poll_id);
create index votes_participant_idx on public.votes (participant_id);

-- Coerenza: option_id deve appartenere a poll_id
create or replace function public.votes_check_poll()
returns trigger
language plpgsql
set search_path = public
as $$
begin
  if not exists (select 1 from public.poll_options where id = new.option_id and poll_id = new.poll_id) then
    raise exception 'option % does not belong to poll %', new.option_id, new.poll_id;
  end if;
  return new;
end;
$$;

create trigger votes_check_poll
before insert or update on public.votes
for each row execute function public.votes_check_poll();

-- ===== Chi porta cosa =====
create type public.contribution_category as enum
  ('antipasto','primo','secondo','contorno','dolce','bevande','vino','altro');

create table public.contribution_slots (
  id uuid primary key default gen_random_uuid(),
  event_id uuid not null references public.events on delete cascade,
  category public.contribution_category not null,
  label text not null check (char_length(trim(label)) between 1 and 80),
  quantity_needed int not null default 1 check (quantity_needed between 1 and 50),
  position int not null default 0
);
create index contribution_slots_event_idx on public.contribution_slots (event_id);

create table public.contributions (
  id uuid primary key default gen_random_uuid(),
  event_id uuid not null references public.events on delete cascade,
  participant_id uuid not null references public.participants on delete cascade,
  slot_id uuid references public.contribution_slots on delete cascade,   -- null = voce libera
  category public.contribution_category not null,
  description text check (description is null or char_length(description) <= 200),
  created_at timestamptz not null default now(),
  -- una voce libera deve avere una descrizione
  constraint contributions_free_needs_description
    check (slot_id is not null or char_length(trim(coalesce(description, ''))) > 0)
);
create index contributions_event_idx on public.contributions (event_id);
create index contributions_slot_idx on public.contributions (slot_id);
