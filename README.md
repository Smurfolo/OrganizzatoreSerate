# Serata — Organizzatore di serate

**🎲 Sito: https://smurfolo.github.io/OrganizzatoreSerate/**

- Ospiti: aprite il link ricevuto (`…/#/e/CODICE`) oppure inserite il codice di 6 caratteri in home.
- Organizzatore: area admin su https://smurfolo.github.io/OrganizzatoreSerate/#/admin

Web app mobile-first per organizzare serate tra amici: votazioni (cena, giochi, Switch, cinema),
"chi porta cosa" e locandina da condividere. Specifica completa in [SPEC-serata.md](SPEC-serata.md).

Stack: Vite + React + TypeScript, Tailwind CSS v4, React Router (HashRouter), TanStack Query, Supabase.

## Sviluppo in locale (solo per chi modifica il codice)

Requisiti: Node 20+, [Supabase CLI](https://supabase.com/docs/guides/cli) e Docker (per Supabase locale).

```bash
npm install
supabase start            # avvia Postgres/Auth/Realtime/Storage locali, applica migrazioni e seed
cp .env.example .env      # inserisci API URL e anon key stampati da `supabase start`
npm run dev               # http://localhost:5173
```

Dati di esempio (`supabase/seed.sql`):

- admin locale: `admin@serata.local` / `serata-admin` → `http://localhost:5173/#/admin`
- evento demo aperto: codice **SERATA** → `http://localhost:5173/#/e/SERATA`

`supabase db reset` riapplica migrazioni e seed da zero.

## Progetto Supabase remoto

1. Crea un progetto (piano gratuito) e collegalo: `supabase link --project-ref <ref>`.
2. Applica lo schema: `supabase db push`. Il seed **non** va usato in produzione (contiene un admin di prova).
3. Authentication → Providers: abilita **Anonymous Sign-Ins** (necessario per gli ospiti) ed Email.
4. Crea l'utente admin da Authentication → Users, poi in SQL editor:
   ```sql
   insert into public.admins (user_id)
   select id from auth.users where email = 'tua@email.it';
   ```
5. Metti URL e anon key del progetto in `.env` (mai la service_role key).
6. Rigenera i tipi: `supabase gen types typescript --linked > src/lib/database.types.ts`.

## Messa online (GitHub Pages, gratis)

Il sito è statico (`base: './'` + HashRouter), quindi non serve alcun server: lo builda e pubblica il workflow [.github/workflows/deploy.yml](.github/workflows/deploy.yml) a ogni push su `main`.

1. Crea un repository **pubblico** su GitHub (Pages gratuito richiede il repo pubblico) e fai push di `main`.
2. Settings → Pages → Source: **GitHub Actions**.
3. Settings → Secrets and variables → Actions → **Variables**: aggiungi `VITE_SUPABASE_URL` e `VITE_SUPABASE_ANON_KEY` (sono valori pubblici, finiscono nel bundle; la sicurezza è garantita dalla RLS). **Mai** la service_role key né la password del database.
4. Supabase → Authentication → URL Configuration: imposta **Site URL** a `https://<utente>.github.io/<repo>/` e aggiungila anche ai Redirect URLs.
5. Rilancia il workflow (Actions → Deploy su GitHub Pages → Run workflow) o fai un push.

Il link da condividere con gli ospiti sarà `https://<utente>.github.io/<repo>/#/e/CODICE`.

## Struttura

```
src/app            routing, provider, auth, guard
src/features       event · polls · contributions · admin · catalog · poster
src/lib            client Supabase, tipi DB, date, codici, errori, etichette
src/components     UI condivisa
supabase/migrations schema, funzioni/RPC, RLS, storage + realtime
```

## Stato (milestone SPEC §11)

- [x] 1. Setup: scaffold, schema, RPC, RLS, storage, realtime, seed, login admin
- [x] 2. Catalogo: CRUD, filtri (tipo, tag, giocatori, durata, difficoltà), upload immagini
- [x] 3. Editor serate: info, sezioni e ordine, impostazioni sondaggi, opzioni da catalogo/testo libero, slot, pubblicazione con codice, link e QR
- [x] 4. Ingresso ospite: sessione anonima, codice, nome e +1, pagina evento
- [x] 5. Votazioni: single/multi, visibilità risultati, countdown e chiusura, proposte ospiti
- [x] 6. Chi porta cosa + "porto io un gioco", aggiornamenti ottimistici e Realtime
- [x] 7. Cinema (film/serie nel catalogo e nel sondaggio)
- [x] Extra: bozza voti con "Salva" e riepilogo; risultati visibili dopo il salvataggio
- [ ] 8. Locandina · 9. Monitor e storico · 10. Rifinitura
- [x] Deploy: workflow GitHub Pages pronto

## Script

| Comando | Cosa fa |
|---|---|
| `npm run dev` | server di sviluppo |
| `npm run dev:lan` | come sopra, raggiungibile dal telefono sulla stessa rete |
| `npm run build` | typecheck + build statica in `dist/` |
| `npm run preview` | serve la build |
| `npm run db:types` | rigenera i tipi dal DB locale (sovrascrive `database.types.ts`, oggi scritto a mano) |
