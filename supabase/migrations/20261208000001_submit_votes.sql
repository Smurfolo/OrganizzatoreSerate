-- =====================================================================
-- Salvataggio esplicito delle scelte: l'ospite compone i voti in bozza
-- e li conferma tutti insieme con submit_votes(). Con visibilità 'after_vote'
-- i risultati compaiono solo dopo aver salvato.
-- =====================================================================

alter table public.participants add column submitted_at timestamptz;
-- submitted_at non è tra le colonne aggiornabili dagli ospiti (vedi grant in rls.sql):
-- la scrive solo submit_votes().

create or replace function public.submit_votes(p_event_id uuid, p_option_ids uuid[])
returns timestamptz
language plpgsql volatile security definer set search_path = public
as $$
declare
  v_pid uuid;
  v_ids uuid[] := coalesce(p_option_ids, '{}');
  v_poll record;
  v_now timestamptz := now();
begin
  v_pid := public.my_participant_id(p_event_id);
  if v_pid is null then
    raise exception 'NOT_PARTICIPANT';
  end if;
  if not exists (select 1 from public.events where id = p_event_id and status = 'open') then
    raise exception 'EVENT_CLOSED';
  end if;

  -- Ogni opzione deve appartenere a un sondaggio di questo evento
  if exists (
    select 1
    from unnest(v_ids) as t(id)
    left join public.poll_options o on o.id = t.id
    left join public.polls p on p.id = o.poll_id
    where p.event_id is distinct from p_event_id
  ) then
    raise exception 'INVALID_SELECTION';
  end if;

  perform pg_advisory_xact_lock(hashtextextended('submit:' || v_pid::text, 0));

  for v_poll in select id, mode from public.polls where event_id = p_event_id loop
    -- I sondaggi già chiusi restano come sono
    continue when not public.poll_is_open(v_poll.id);

    if v_poll.mode = 'single'
       and (select count(*) from public.poll_options where poll_id = v_poll.id and id = any(v_ids)) > 1 then
      raise exception 'INVALID_SELECTION';
    end if;

    delete from public.votes
     where poll_id = v_poll.id and participant_id = v_pid and option_id <> all(v_ids);

    insert into public.votes (poll_id, option_id, participant_id)
    select v_poll.id, o.id, v_pid
      from public.poll_options o
     where o.poll_id = v_poll.id and o.id = any(v_ids)
    on conflict (option_id, participant_id) do nothing;
  end loop;

  update public.participants set submitted_at = v_now where id = v_pid;
  return v_now;
end;
$$;

revoke execute on function public.submit_votes(uuid, uuid[]) from public, anon;
grant execute on function public.submit_votes(uuid, uuid[]) to authenticated;

-- 'after_vote' ora significa "dopo aver salvato le proprie scelte"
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
    return exists (select 1 from public.participants where id = v_pid and submitted_at is not null)
        or exists (select 1 from public.votes where poll_id = p_poll_id and participant_id = v_pid);
  end if;

  return false; -- after_close con poll ancora aperto
end;
$$;
