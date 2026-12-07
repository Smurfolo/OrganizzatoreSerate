-- =====================================================================
-- Serata — dati di esempio (solo sviluppo locale: `supabase db reset`)
-- Admin locale: admin@serata.local / serata-admin
-- Evento demo: codice SERATA  →  http://localhost:5173/#/e/SERATA
-- =====================================================================

-- ---------- Admin locale ----------
insert into auth.users (
  instance_id, id, aud, role, email, encrypted_password, email_confirmed_at,
  raw_app_meta_data, raw_user_meta_data, created_at, updated_at,
  confirmation_token, email_change, email_change_token_new, recovery_token
) values (
  '00000000-0000-0000-0000-000000000000',
  'a0000000-0000-4000-8000-000000000001',
  'authenticated', 'authenticated', 'admin@serata.local',
  extensions.crypt('serata-admin', extensions.gen_salt('bf')), now(),
  '{"provider":"email","providers":["email"]}', '{}', now(), now(),
  '', '', '', ''
);

insert into auth.identities (id, user_id, provider_id, identity_data, provider, last_sign_in_at, created_at, updated_at)
values (
  gen_random_uuid(),
  'a0000000-0000-4000-8000-000000000001',
  'a0000000-0000-4000-8000-000000000001',
  jsonb_build_object('sub', 'a0000000-0000-4000-8000-000000000001', 'email', 'admin@serata.local', 'email_verified', true),
  'email', now(), now(), now()
);

insert into public.admins (user_id) values ('a0000000-0000-4000-8000-000000000001');

-- ---------- Catalogo ----------
insert into public.catalog_items (id, kind, name, notes, tags, metadata) values
  -- Giochi da tavolo
  ('c0000000-0000-4000-8000-000000000001', 'boardgame', 'Codenames', 'Perfetto per gruppi numerosi', '{party,squadre}',
    '{"min_players":4,"max_players":8,"duration_min":15,"difficulty":1}'),
  ('c0000000-0000-4000-8000-000000000002', 'boardgame', 'Terraforming Mars', 'Lungo, per chi ha voglia', '{strategia}',
    '{"min_players":1,"max_players":5,"duration_min":120,"difficulty":4}'),
  ('c0000000-0000-4000-8000-000000000003', 'boardgame', 'Dixit', null, '{party,creativo}',
    '{"min_players":3,"max_players":8,"duration_min":30,"difficulty":1}'),
  ('c0000000-0000-4000-8000-000000000004', 'boardgame', 'Catan', null, '{classico,strategia}',
    '{"min_players":3,"max_players":4,"duration_min":75,"difficulty":2}'),
  ('c0000000-0000-4000-8000-000000000005', 'boardgame', 'Wingspan', null, '{strategia}',
    '{"min_players":1,"max_players":5,"duration_min":70,"difficulty":3}'),
  -- Switch
  ('c0000000-0000-4000-8000-000000000011', 'switch_game', 'Mario Kart 8 Deluxe', null, '{corse,party}',
    '{"min_players":1,"max_players":4,"duration_min":30,"difficulty":1}'),
  ('c0000000-0000-4000-8000-000000000012', 'switch_game', 'Super Smash Bros. Ultimate', null, '{picchiaduro}',
    '{"min_players":1,"max_players":4,"difficulty":2}'),
  ('c0000000-0000-4000-8000-000000000013', 'switch_game', 'Overcooked! 2', 'Cooperativo caotico', '{coop,party}',
    '{"min_players":1,"max_players":4,"duration_min":45,"difficulty":2}'),
  -- Film e serie
  ('c0000000-0000-4000-8000-000000000021', 'movie', 'Ritorno al futuro', null, '{classico,commedia}',
    '{"year":1985,"duration_min":116,"platform":"Prime Video"}'),
  ('c0000000-0000-4000-8000-000000000022', 'movie', 'La città incantata', null, '{animazione}',
    '{"year":2001,"duration_min":125,"platform":"Netflix"}'),
  ('c0000000-0000-4000-8000-000000000023', 'movie', 'Knives Out', null, '{giallo}',
    '{"year":2019,"duration_min":130,"platform":"Blu-ray"}'),
  ('c0000000-0000-4000-8000-000000000031', 'series', 'Arcane', null, '{animazione}',
    '{"year":2021,"seasons":2,"platform":"Netflix"}'),
  -- Cena
  ('c0000000-0000-4000-8000-000000000041', 'dish', 'Cena messicana', 'Tacos, guacamole, nachos', '{tema}', '{"cuisine":"messicana"}'),
  ('c0000000-0000-4000-8000-000000000042', 'dish', 'Pizza fatta in casa', null, '{tema}', '{"cuisine":"italiana"}'),
  ('c0000000-0000-4000-8000-000000000043', 'dish', 'Sushi party', null, '{tema}', '{"cuisine":"giapponese"}'),
  ('c0000000-0000-4000-8000-000000000044', 'dish', 'Raclette', null, '{tema,inverno}', '{"cuisine":"svizzera"}');

-- ---------- Evento demo ----------
insert into public.events (id, code, title, date_label, description, status, voting_deadline, expected_guests, created_by)
values (
  'e0000000-0000-4000-8000-000000000001', 'SERATA', 'Serata giochi d''inverno', 'Sabato 19, ore 20',
  'Cena, giochi e magari un film. Vota e dicci cosa porti!', 'open', now() + interval '7 days', 8,
  'a0000000-0000-4000-8000-000000000001'
);

insert into public.polls (id, event_id, kind, title, mode, visibility, allow_guest_proposals, info_note, position) values
  ('b0000000-0000-4000-8000-000000000001', 'e0000000-0000-4000-8000-000000000001', 'menu', 'Che cena facciamo?', 'single', 'after_vote', true, null, 0),
  ('b0000000-0000-4000-8000-000000000002', 'e0000000-0000-4000-8000-000000000001', 'boardgame', 'Giochi da tavolo', 'multi', 'after_vote', true, null, 2),
  ('b0000000-0000-4000-8000-000000000003', 'e0000000-0000-4000-8000-000000000001', 'switch', 'Switch', 'multi', 'always', true, '4 controller già disponibili 🎮', 3),
  ('b0000000-0000-4000-8000-000000000004', 'e0000000-0000-4000-8000-000000000001', 'cinema', 'Film o serie', 'single', 'after_close', false, null, 4);

update public.events
   set section_order = array[
     'b0000000-0000-4000-8000-000000000001',
     'contributions',
     'b0000000-0000-4000-8000-000000000002',
     'b0000000-0000-4000-8000-000000000003',
     'b0000000-0000-4000-8000-000000000004'
   ]
 where id = 'e0000000-0000-4000-8000-000000000001';

-- Opzioni: snapshot dal catalogo
insert into public.poll_options (poll_id, catalog_item_id, label, image_url, metadata)
select case c.kind
         when 'dish' then 'b0000000-0000-4000-8000-000000000001'
         when 'boardgame' then 'b0000000-0000-4000-8000-000000000002'
         when 'switch_game' then 'b0000000-0000-4000-8000-000000000003'
         else 'b0000000-0000-4000-8000-000000000004'
       end::uuid,
       c.id, c.name, c.image_url, c.metadata || jsonb_build_object('kind', c.kind)
from public.catalog_items c
where c.id in (
  'c0000000-0000-4000-8000-000000000041', 'c0000000-0000-4000-8000-000000000042', 'c0000000-0000-4000-8000-000000000043',
  'c0000000-0000-4000-8000-000000000001', 'c0000000-0000-4000-8000-000000000003', 'c0000000-0000-4000-8000-000000000004',
  'c0000000-0000-4000-8000-000000000011', 'c0000000-0000-4000-8000-000000000013',
  'c0000000-0000-4000-8000-000000000021', 'c0000000-0000-4000-8000-000000000022', 'c0000000-0000-4000-8000-000000000031'
);

insert into public.contribution_slots (event_id, category, label, quantity_needed, position) values
  ('e0000000-0000-4000-8000-000000000001', 'antipasto', 'Stuzzichini', 1, 0),
  ('e0000000-0000-4000-8000-000000000001', 'dolce', 'Dolce', 1, 1),
  ('e0000000-0000-4000-8000-000000000001', 'vino', 'Vino rosso', 2, 2),
  ('e0000000-0000-4000-8000-000000000001', 'bevande', 'Bibite analcoliche', 1, 3);
