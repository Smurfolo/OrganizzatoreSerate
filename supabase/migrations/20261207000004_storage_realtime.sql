-- =====================================================================
-- Serata — Storage (SPEC §7) e Realtime (SPEC §8)
-- =====================================================================

-- ---------- Storage: bucket pubblici in lettura, scrittura solo admin ----------
insert into storage.buckets (id, name, public)
values ('catalog-images', 'catalog-images', true),
       ('poster-assets',  'poster-assets',  true)
on conflict (id) do nothing;

create policy serata_assets_read on storage.objects
  for select
  using (bucket_id in ('catalog-images', 'poster-assets'));

create policy serata_assets_admin_insert on storage.objects
  for insert to authenticated
  with check (bucket_id in ('catalog-images', 'poster-assets') and public.is_admin());

create policy serata_assets_admin_update on storage.objects
  for update to authenticated
  using (bucket_id in ('catalog-images', 'poster-assets') and public.is_admin())
  with check (bucket_id in ('catalog-images', 'poster-assets') and public.is_admin());

create policy serata_assets_admin_delete on storage.objects
  for delete to authenticated
  using (bucket_id in ('catalog-images', 'poster-assets') and public.is_admin());

-- ---------- Realtime (postgres_changes rispetta RLS) ----------
-- events/polls/slots aggiunti oltre a quelli della SPEC: servono per vedere subito
-- chiusure anticipate, proroghe e nuovi slot senza ricaricare.
alter publication supabase_realtime add table
  public.votes,
  public.poll_options,
  public.contributions,
  public.participants,
  public.events,
  public.polls,
  public.contribution_slots;
