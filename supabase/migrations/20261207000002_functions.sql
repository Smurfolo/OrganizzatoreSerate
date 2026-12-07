-- =====================================================================
-- Serata — funzioni helper e RPC (SPEC §6.1)
-- Gli errori applicativi sono sollevati con un messaggio-codice in MAIUSCOLO
-- (es. 'INVALID_CODE') che il client traduce in italiano (src/lib/errors.ts).
-- =====================================================================

-- ---------- Helper usati dalle policy RLS (security definer: niente ricorsione) ----------

create or replace function public.is_admin()
returns boolean
language sql stable security definer set search_path = public
as $$
  select exists (select 1 from public.admins where user_id = auth.uid());
$$;

create or replace function public.is_participant(p_event_id uuid)
returns boolean
language sql stable security definer set search_path = public
as $$
  select exists (
    select 1 from public.participants
    where event_id = p_event_id and user_id = auth.uid()
  );
$$;

create or replace function public.my_participant_id(p_event_id uuid)
returns uuid
language sql stable security definer set search_path = public
as $$
  select id from public.participants
  where event_id = p_event_id and user_id = auth.uid();
$$;

-- Partecipante di un evento visibile agli ospiti (open o closed)
create or replace function public.can_view_event(p_event_id uuid)
returns boolean
language sql stable security definer set search_path = public
as $$
  select exists (
    select 1
    from public.participants p
    join public.events e on e.id = p.event_id
    where p.event_id = p_event_id
      and p.user_id = auth.uid()
      and e.status in ('open', 'closed')
  );
$$;

create or replace function public.poll_event_id(p_poll_id uuid)
returns uuid
language sql stable security definer set search_path = public
as $$
  select event_id from public.polls where id = p_poll_id;
$$;

-- Evento aperto e scadenza generale non superata (vale per "chi porta cosa" e modifiche profilo)
create or replace function public.event_is_open(p_event_id uuid)
returns boolean
language sql stable security definer set search_path = public
as $$
  select exists (
    select 1 from public.events
    where id = p_event_id
      and status = 'open'
      and now() < coalesce(voting_deadline, 'infinity'::timestamptz)
  );
$$;

create or replace function public.poll_is_open(p_poll_id uuid)
returns boolean
language sql stable security definer set search_path = public
as $$
  select exists (
    select 1
    from public.polls p
    join public.events e on e.id = p.event_id
    where p.id = p_poll_id
      and e.status = 'open'
      and now() < coalesce(p.deadline, e.voting_deadline, 'infinity'::timestamptz)
  );
$$;

create or replace function public.poll_allows_proposals(p_poll_id uuid)
returns boolean
language sql stable security definer set search_path = public
as $$
  select coalesce((select allow_guest_proposals from public.polls where id = p_poll_id), false);
$$;

-- L'opzione ha voti di qualcuno diverso dal proponente?
create or replace function public.option_has_foreign_votes(p_option_id uuid)
returns boolean
language sql stable security definer set search_path = public
as $$
  select exists (
    select 1
    from public.votes v
    join public.poll_options o on o.id = v.option_id
    where v.option_id = p_option_id
      and v.participant_id is distinct from o.proposed_by
  );
$$;

-- Visibilità risultati (SPEC §4.3). A sondaggio chiuso i risultati sono visibili a tutti
-- tranne che in 'after_close' prima della chiusura.
create or replace function public.can_see_poll_results(p_poll_id uuid)
returns boolean
language plpgsql stable security definer set search_path = public
as $$
declare
  v_visibility public.results_visibility;
  v_event_id uuid;
  v_pid uuid;
begin
  if public.is_admin() then
    return true;
  end if;

  select visibility, event_id into v_visibility, v_event_id
  from public.polls where id = p_poll_id;
  if not found or not public.can_view_event(v_event_id) then
    return false;
  end if;

  if v_visibility = 'always' or not public.poll_is_open(p_poll_id) then
    return true;
  end if;

  if v_visibility = 'after_vote' then
    v_pid := public.my_participant_id(v_event_id);
    return exists (select 1 from public.votes where poll_id = p_poll_id and participant_id = v_pid);
  end if;

  return false; -- after_close con poll ancora aperto
end;
$$;

-- ---------- RPC ospite ----------

-- Anteprima prima dell'ingresso: chi ha il codice vede titolo e data, nient'altro.
create or replace function public.peek_event(p_code text)
returns table (event_id uuid, title text, date_label text, status public.event_status)
language plpgsql stable security definer set search_path = public
as $$
#variable_conflict use_column
declare
  v_event public.events%rowtype;
begin
  select * into v_event from public.events where code = upper(trim(coalesce(p_code, '')));
  if not found then
    raise exception 'INVALID_CODE';
  end if;
  if v_event.status not in ('open', 'closed') then
    raise exception 'EVENT_UNAVAILABLE';
  end if;
  return query select v_event.id, v_event.title, v_event.date_label, v_event.status;
end;
$$;

create or replace function public.join_event(
  p_code text,
  p_name text,
  p_plus_ones int default 0,
  p_plus_one_names text[] default '{}'
)
returns table (event_id uuid, participant_id uuid)
language plpgsql volatile security definer set search_path = public
as $$
#variable_conflict use_column
declare
  v_uid uuid := auth.uid();
  v_event public.events%rowtype;
  v_name text := trim(coalesce(p_name, ''));
  v_names text[];
  v_pid uuid;
begin
  if v_uid is null then
    raise exception 'NOT_AUTHENTICATED';
  end if;

  select * into v_event from public.events where code = upper(trim(coalesce(p_code, '')));
  if not found then
    raise exception 'INVALID_CODE';
  end if;
  if v_event.status not in ('open', 'closed') then
    raise exception 'EVENT_UNAVAILABLE';
  end if;

  if char_length(v_name) not between 1 and 40 then
    raise exception 'INVALID_NAME';
  end if;
  if p_plus_ones is null or p_plus_ones not between 0 and 5 then
    raise exception 'INVALID_PLUS_ONES';
  end if;

  -- Nomi dei +1: puliti, senza vuoti, max 40 caratteri, al massimo p_plus_ones
  select coalesce(array_agg(left(trim(n), 40) order by ord), '{}')
    into v_names
  from unnest(coalesce(p_plus_one_names, '{}')) with ordinality as t(n, ord)
  where trim(n) <> '';
  v_names := coalesce(v_names[1:p_plus_ones], '{}');

  select id into v_pid from public.participants
  where event_id = v_event.id and user_id = v_uid;

  if v_pid is null then
    insert into public.participants (event_id, user_id, display_name, plus_ones, plus_one_names)
    values (v_event.id, v_uid, v_name, p_plus_ones, v_names)
    on conflict (event_id, user_id) do nothing
    returning id into v_pid;

    if v_pid is null then -- inserito in parallelo da un'altra scheda
      select id into v_pid from public.participants
      where event_id = v_event.id and user_id = v_uid;
    end if;
  elsif v_event.status = 'open' then
    update public.participants
       set display_name = v_name, plus_ones = p_plus_ones, plus_one_names = v_names
     where id = v_pid;
  end if;

  return query select v_event.id, v_pid;
end;
$$;

-- single: sostituisce il voto precedente; multi: toggle. Ritoccare l'opzione già votata la toglie.
-- Restituisce true se dopo la chiamata il voto sull'opzione è presente.
create or replace function public.cast_vote(p_option_id uuid)
returns boolean
language plpgsql volatile security definer set search_path = public
as $$
declare
  v_poll public.polls%rowtype;
  v_pid uuid;
begin
  select p.* into v_poll
  from public.poll_options o
  join public.polls p on p.id = o.poll_id
  where o.id = p_option_id;
  if not found then
    raise exception 'OPTION_NOT_FOUND';
  end if;

  v_pid := public.my_participant_id(v_poll.event_id);
  if v_pid is null then
    raise exception 'NOT_PARTICIPANT';
  end if;
  if not public.poll_is_open(v_poll.id) then
    raise exception 'POLL_CLOSED';
  end if;

  -- Serializza i voti dello stesso partecipante sullo stesso poll (doppio tap, più schede)
  perform pg_advisory_xact_lock(hashtextextended(v_poll.id::text || ':' || v_pid::text, 0));

  if exists (select 1 from public.votes where option_id = p_option_id and participant_id = v_pid) then
    delete from public.votes where option_id = p_option_id and participant_id = v_pid;
    return false;
  end if;

  if v_poll.mode = 'single' then
    delete from public.votes where poll_id = v_poll.id and participant_id = v_pid;
  end if;

  insert into public.votes (poll_id, option_id, participant_id)
  values (v_poll.id, p_option_id, v_pid);
  return true;
end;
$$;

-- Prenota uno slot "chi porta cosa" in modo atomico (lock sulla riga dello slot)
create or replace function public.claim_slot(p_slot_id uuid, p_description text default null)
returns uuid
language plpgsql volatile security definer set search_path = public
as $$
declare
  v_slot public.contribution_slots%rowtype;
  v_pid uuid;
  v_taken int;
  v_id uuid;
begin
  select * into v_slot from public.contribution_slots where id = p_slot_id for update;
  if not found then
    raise exception 'SLOT_NOT_FOUND';
  end if;

  v_pid := public.my_participant_id(v_slot.event_id);
  if v_pid is null then
    raise exception 'NOT_PARTICIPANT';
  end if;
  if not public.event_is_open(v_slot.event_id) then
    raise exception 'EVENT_CLOSED';
  end if;

  select count(*) into v_taken from public.contributions where slot_id = p_slot_id;
  if v_taken >= v_slot.quantity_needed then
    raise exception 'SLOT_FULL';
  end if;

  insert into public.contributions (event_id, participant_id, slot_id, category, description)
  values (v_slot.event_id, v_pid, p_slot_id, v_slot.category, nullif(left(trim(coalesce(p_description, '')), 200), ''))
  returning id into v_id;
  return v_id;
end;
$$;

-- ---------- RPC admin ----------

create or replace function public.regenerate_event_code(p_event_id uuid)
returns text
language plpgsql volatile security definer set search_path = public
as $$
declare
  v_code text;
begin
  if not public.is_admin() then
    raise exception 'FORBIDDEN';
  end if;
  v_code := public.generate_event_code();
  update public.events set code = v_code where id = p_event_id;
  if not found then
    raise exception 'EVENT_NOT_FOUND';
  end if;
  return v_code;
end;
$$;

-- Contatori per la dashboard admin (SPEC §5.1)
create or replace function public.admin_event_stats()
returns table (event_id uuid, participants_count int, people_count int, votes_count int)
language plpgsql stable security definer set search_path = public
as $$
begin
  if not public.is_admin() then
    raise exception 'FORBIDDEN';
  end if;
  return query
  select e.id,
         (select count(*)::int from public.participants p where p.event_id = e.id),
         (select coalesce(sum(1 + p.plus_ones), 0)::int from public.participants p where p.event_id = e.id),
         (select count(*)::int from public.votes v join public.polls pl on pl.id = v.poll_id where pl.event_id = e.id)
  from public.events e;
end;
$$;

-- ---------- Permessi di esecuzione ----------
-- Le RPC richiedono una sessione (anche anonima): niente esecuzione per il ruolo anon.
revoke execute on function public.peek_event(text) from public, anon;
grant execute on function public.peek_event(text) to authenticated;
revoke execute on function public.join_event(text, text, int, text[]) from public, anon;
revoke execute on function public.cast_vote(uuid) from public, anon;
revoke execute on function public.claim_slot(uuid, text) from public, anon;
revoke execute on function public.regenerate_event_code(uuid) from public, anon;
revoke execute on function public.admin_event_stats() from public, anon;
-- generate_event_code() resta eseguibile da authenticated: è il default di events.code
-- e viene valutata con i privilegi dell'admin che inserisce l'evento.
revoke execute on function public.generate_event_code() from public, anon;

grant execute on function public.join_event(text, text, int, text[]) to authenticated;
grant execute on function public.cast_vote(uuid) to authenticated;
grant execute on function public.claim_slot(uuid, text) to authenticated;
grant execute on function public.regenerate_event_code(uuid) to authenticated;
grant execute on function public.admin_event_stats() to authenticated;
