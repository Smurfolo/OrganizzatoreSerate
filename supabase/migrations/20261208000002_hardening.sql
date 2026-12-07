-- =====================================================================
-- Serata — Hardening prima della messa online
-- 1. Note admin fuori da events (gli ospiti leggono events con select *).
-- 2. Ospiti: niente update diretto su participants (si passa da join_event, che valida).
-- 3. Proposte ospite: niente immagini arbitrarie, metadata limitati.
-- =====================================================================

-- ---------- 1. Note private dell'admin ----------
create table public.event_admin_notes (
  event_id uuid primary key references public.events on delete cascade,
  notes text not null default '',
  updated_at timestamptz not null default now()
);
alter table public.event_admin_notes enable row level security;
create policy event_admin_notes_admin_all on public.event_admin_notes
  for all to authenticated using (public.is_admin()) with check (public.is_admin());

insert into public.event_admin_notes (event_id, notes)
select id, admin_notes from public.events where admin_notes is not null and admin_notes <> '';

alter table public.events drop column admin_notes;

-- ---------- 2. participants: modifiche solo tramite join_event ----------
drop policy if exists participants_update_own on public.participants;
revoke update on public.participants from authenticated;

alter table public.participants
  add constraint participants_name_not_blank check (char_length(trim(display_name)) between 1 and 40),
  add constraint participants_plus_one_names_len check (coalesce(array_length(plus_one_names, 1), 0) <= plus_ones);

-- ---------- 3. Proposte degli ospiti ----------
drop policy if exists options_guest_insert on public.poll_options;
create policy options_guest_insert on public.poll_options
  for insert to authenticated
  with check (
    proposed_by is not null
    and proposed_by = public.my_participant_id(public.poll_event_id(poll_id))
    and catalog_item_id is null
    and image_url is null
    and pg_column_size(metadata) <= 2048
    and (brought_by is null or brought_by = proposed_by)
    and public.poll_allows_proposals(poll_id)
    and public.poll_is_open(poll_id)
  );
