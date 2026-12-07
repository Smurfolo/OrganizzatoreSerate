-- =====================================================================
-- Serata — Row Level Security (SPEC §7)
-- Le policy sono tutte "to authenticated": gli ospiti hanno una sessione anonima
-- (ruolo authenticated), il ruolo anon puro non vede nulla.
-- =====================================================================

alter table public.admins             enable row level security;
alter table public.catalog_items      enable row level security;
alter table public.events             enable row level security;
alter table public.participants       enable row level security;
alter table public.polls              enable row level security;
alter table public.poll_options       enable row level security;
alter table public.votes              enable row level security;
alter table public.contribution_slots enable row level security;
alter table public.contributions      enable row level security;

-- ---------- admins: lettura solo admin, scrittura solo da SQL/dashboard ----------
create policy admins_select on public.admins
  for select to authenticated using (public.is_admin());

-- ---------- catalog_items ----------
create policy catalog_select on public.catalog_items
  for select to authenticated using (true);
create policy catalog_admin_all on public.catalog_items
  for all to authenticated using (public.is_admin()) with check (public.is_admin());

-- ---------- events ----------
create policy events_select on public.events
  for select to authenticated
  using (public.is_admin() or (status in ('open', 'closed') and public.is_participant(id)));
create policy events_admin_all on public.events
  for all to authenticated using (public.is_admin()) with check (public.is_admin());

-- ---------- participants ----------
-- Insert solo via join_event (security definer).
create policy participants_select on public.participants
  for select to authenticated
  using (public.is_admin() or user_id = auth.uid() or public.can_view_event(event_id));
create policy participants_update_own on public.participants
  for update to authenticated
  using (user_id = auth.uid() and public.event_is_open(event_id))
  with check (user_id = auth.uid() and public.event_is_open(event_id));
create policy participants_admin_all on public.participants
  for all to authenticated using (public.is_admin()) with check (public.is_admin());

-- L'ospite può aggiornare solo i campi del proprio profilo, non event_id/user_id.
revoke update on public.participants from authenticated;
grant update (display_name, plus_ones, plus_one_names) on public.participants to authenticated;
-- L'admin ha comunque bisogno di aggiornare tutto: passa dalle colonne consentite
-- (event_id/user_id non vanno mai cambiati, nemmeno dall'admin).

-- ---------- polls ----------
create policy polls_select on public.polls
  for select to authenticated
  using (public.is_admin() or public.can_view_event(event_id));
create policy polls_admin_all on public.polls
  for all to authenticated using (public.is_admin()) with check (public.is_admin());

-- ---------- poll_options ----------
create policy options_select on public.poll_options
  for select to authenticated
  using (public.is_admin() or public.can_view_event(public.poll_event_id(poll_id)));

-- Proposta dell'ospite (anche "porto io un gioco": brought_by = sé stesso)
create policy options_guest_insert on public.poll_options
  for insert to authenticated
  with check (
    proposed_by is not null
    and proposed_by = public.my_participant_id(public.poll_event_id(poll_id))
    and catalog_item_id is null
    and (brought_by is null or brought_by = proposed_by)
    and public.poll_allows_proposals(poll_id)
    and public.poll_is_open(poll_id)
  );

-- L'autore elimina la propria proposta finché nessun altro l'ha votata
create policy options_guest_delete on public.poll_options
  for delete to authenticated
  using (
    proposed_by is not null
    and proposed_by = public.my_participant_id(public.poll_event_id(poll_id))
    and public.poll_is_open(poll_id)
    and not public.option_has_foreign_votes(id)
  );

create policy options_admin_all on public.poll_options
  for all to authenticated using (public.is_admin()) with check (public.is_admin());

-- ---------- votes ----------
-- Scrittura ospite solo via cast_vote (security definer): nessuna policy di insert/delete.
create policy votes_select on public.votes
  for select to authenticated
  using (
    public.is_admin()
    or participant_id = public.my_participant_id(public.poll_event_id(poll_id))
    or public.can_see_poll_results(poll_id)
  );
create policy votes_admin_all on public.votes
  for all to authenticated using (public.is_admin()) with check (public.is_admin());

-- ---------- contribution_slots ----------
create policy slots_select on public.contribution_slots
  for select to authenticated
  using (public.is_admin() or public.can_view_event(event_id));
create policy slots_admin_all on public.contribution_slots
  for all to authenticated using (public.is_admin()) with check (public.is_admin());

-- ---------- contributions (sempre visibili ai partecipanti) ----------
create policy contributions_select on public.contributions
  for select to authenticated
  using (public.is_admin() or public.can_view_event(event_id));

-- Voce libera "Porto io…": gli slot passano da claim_slot
create policy contributions_guest_insert on public.contributions
  for insert to authenticated
  with check (
    slot_id is null
    and participant_id = public.my_participant_id(event_id)
    and public.event_is_open(event_id)
  );
create policy contributions_guest_delete on public.contributions
  for delete to authenticated
  using (
    participant_id = public.my_participant_id(event_id)
    and public.event_is_open(event_id)
  );
create policy contributions_admin_all on public.contributions
  for all to authenticated using (public.is_admin()) with check (public.is_admin());
