# Serata — Specifica di progetto (v1)

> Documento di riferimento per l'implementazione con Claude Code.
> Lingua dell'interfaccia: **italiano**. Identificatori nel codice, nomi di tabelle e colonne: **inglese**.
> "Serata" è un nome provvisorio.

---

## 0. Obiettivo

Una web app **mobile-first** con cui l'organizzatore (admin) prepara una serata tra amici e manda agli invitati un **codice** su canali esterni (WhatsApp, ecc.). Con il codice l'invitato entra nella serata e può:

- votare le proposte (tipo di cena, giochi da tavolo, giochi Switch, film/serie);
- proporre nuove opzioni, se l'admin lo consente;
- indicare **cosa porta** (cibo, bevande, giochi), visibile subito a tutti.

L'admin gestisce più serate in parallelo, mantiene un **catalogo riutilizzabile** (giochi, film, serie, piatti), genera una **locandina "versus"** da condividere e consulta lo **storico** delle serate passate.

**Scelta esplicita:** non ci sono controlli anti-voto multiplo. Se qualcuno vota da più dispositivi va bene: l'admin vede comunque il numero di partecipanti e di voti.

---

## 1. Glossario

| Termine | Significato |
|---|---|
| **Evento / Serata** | Una singola serata, con codice proprio e stato proprio |
| **Codice** | Stringa di 6 caratteri che dà accesso a un evento |
| **Partecipante** | Un invitato entrato in un evento (identità leggera: nome + eventuali +1) |
| **Sondaggio (poll)** | Una sezione votabile dell'evento (menu, giochi da tavolo, Switch, cinema, libero) |
| **Opzione** | Una voce votabile dentro un sondaggio (dal catalogo o testo libero) |
| **Catalogo** | Archivio permanente dell'admin: giochi da tavolo, giochi Switch, film, serie, piatti/temi cena |
| **Slot "chi porta cosa"** | Voce definita dall'admin (es. "Dolce", "Vino ×2") che gli invitati prenotano |
| **Contributo** | Prenotazione di uno slot o voce libera "porto io…" |

---

## 2. Stack e vincoli

- **Frontend:** Vite + React + TypeScript
- **Routing:** `react-router` con **HashRouter**, compatibile con hosting statico (GitHub Pages)
- **Stile:** Tailwind CSS, mobile-first (target ~360–430 px, comunque usabile su desktop)
- **Backend:** **Supabase** (Postgres, Auth, Realtime, Storage), piano gratuito
- **Librerie consigliate:**
  - `@supabase/supabase-js`
  - `@tanstack/react-query` per cache e refetch
  - `zod` per la validazione dei form
  - `qrcode` per generare il QR della locandina
  - `html-to-image` per esportare la locandina in PNG
- **Tipi DB:** generati con `supabase gen types typescript`
- **Hosting:** statico (GitHub Pages; Vercel o Netlify vanno bene uguale)
- **Costi:** zero. Nessun servizio a pagamento e nessuna IA integrata nell'app.
- **Config:** `VITE_SUPABASE_URL` e `VITE_SUPABASE_ANON_KEY` in `.env` (mai la service key nel frontend)

---

## 3. Ruoli e accesso

### 3.1 Admin
- Login con **Supabase Auth email + password**. Un solo admin per ora, ma il modello ne supporta più di uno.
- È admin chi ha `auth.uid()` presente nella tabella `admins`, verificato dalla funzione SQL `is_admin()`.
- Area admin su `#/admin/...`, protetta lato client e soprattutto via RLS.

### 3.2 Ospite (identità leggera, senza registrazione)
- All'apertura dell'app il client fa **`signInAnonymously()`** (Supabase Anonymous Sign-Ins, da attivare nella dashboard). La sessione resta nel browser: lo stesso dispositivo viene riconosciuto alle visite successive.
- L'ospite inserisce il **codice**, poi il **nome** (obbligatorio) e il **numero di +1** (0–5, con nomi facoltativi).
- L'ingresso avviene tramite la RPC `join_event(code, display_name, plus_ones, plus_one_names)`, che crea o aggiorna la riga in `participants`.
- Uno stesso utente anonimo può partecipare a più eventi, con un nome diverso per ciascuno.
- L'ospite può modificare nome e +1 finché l'evento è aperto.

### 3.3 Codici evento
- 6 caratteri presi dall'alfabeto `ABCDEFGHJKMNPQRSTUVWXYZ23456789` (senza 0/O/1/I/L).
- Generati lato DB, univoci.
- Link diretto: `https://<host>/#/e/<CODE>`. Il codice si può anche digitare nella home.
- Codice inesistente: messaggio "Codice non valido". Evento in bozza o archiviato: "Serata non disponibile".

---

## 4. Funzionalità lato ospite

### 4.1 Home
- Campo codice grande, adatto all'uso col pollice, e pulsante "Entra".
- Se il dispositivo è già entrato in altri eventi aperti, li mostra come scorciatoie.

### 4.2 Pagina evento
Intestazione con titolo, eventuale data in testo libero, descrizione breve, **countdown** alla chiusura delle votazioni e il chip "Sei: Marco (+1)" modificabile.

Sotto, le sezioni presenti nell'evento, come **tab o accordion** nell'ordine scelto dall'admin:

1. 🍽️ **Menu / tema della serata**
2. 🧺 **Chi porta cosa**
3. 🎲 **Giochi da tavolo**
4. 🎮 **Switch**
5. 🎬 **Cinema** (film o serie)
6. ✳️ Sondaggi liberi (opzionali)

L'admin decide quali sezioni includere in ogni evento.

### 4.3 Votazione (comune a tutti i sondaggi)
- **Modalità per sondaggio:**
  - `single`: un'opzione; un nuovo voto sostituisce il precedente.
  - `multi` (compromesso): "scegli tutto ciò che ti va bene", con toggle per ogni opzione.
- Il voto si può cambiare **fino alla scadenza**.
- **Visibilità dei risultati per sondaggio:**
  - `after_vote` (**default**): i conteggi compaiono solo dopo aver votato.
  - `after_close`: visibili solo a votazione chiusa.
  - `always`: sempre visibili.
- I risultati mostrano i **conteggi** con barre. Non mostrano chi ha votato cosa. L'admin vede tutto.
- **Countdown:** a scadenza la UI passa in sola lettura senza ricaricare la pagina. La chiusura è comunque garantita lato server da RLS e RPC.
- Dopo la chiusura le opzioni vincenti vengono evidenziate.

### 4.4 Proposte degli ospiti
- Se `allow_guest_proposals = true`, l'ospite vede il pulsante "+ Proponi".
- La proposta diventa un'opzione votabile da tutti, con l'etichetta "proposta da Marco".
- L'autore può eliminare la propria proposta finché nessun altro l'ha votata. L'admin può sempre eliminarla.

### 4.5 Chi porta cosa (cibo, bevande, altro)
- **Sempre visibile a tutti**, anche prima di votare: non è soggetto alle regole di visibilità dei risultati.
- **Slot definiti dall'admin** per categoria (`antipasto`, `primo`, `secondo`, `contorno`, `dolce`, `bevande`, `vino`, `altro`), con etichetta e **quantità richiesta**. Esempio: "Vino rosso" ×2.
  - Lo slot mostra lo stato "1/2 coperto · Luca".
  - Quando è completo appare come ✔ e non si può più prenotare.
- **Voce libera "Porto io…"**: categoria più descrizione ("Tiramisù fatto in casa").
- Il partecipante può annullare i propri contributi.
- Aggiornamenti in **tempo reale**: chi apre dopo vede subito cosa è già coperto.

### 4.6 Giochi da tavolo e Switch
- Le opzioni vengono dal catalogo, scelte dall'admin per la serata.
- Ogni scheda mostra immagine, nome, **giocatori min–max**, **durata**, **difficoltà** (1–5) e note.
- Il voto ("voglio giocarci") segue le regole del §4.3.
- **"Porto io un gioco"**: l'ospite aggiunge un gioco in testo libero (nome, più giocatori e durata facoltativi). Diventa un'opzione votabile con l'etichetta "🎒 lo porta Marco". Vale per i giochi da tavolo e per la Switch.
- Switch: l'host ha già 4 controller, quindi non serve gestire i controller. Si può mostrare una nota fissa nella sezione, configurabile dall'admin.

### 4.7 Cinema
- Il sondaggio è di tipo `cinema`. Le opzioni sono **film o serie** dal catalogo o proposte dagli ospiti.
- Ogni scheda mostra locandina (URL o upload), titolo, anno, tipo (film/serie), durata o numero di stagioni, piattaforma (testo libero: Netflix, Prime, Blu-ray…) e note.
- Il voto segue le regole del §4.3.

---

## 5. Funzionalità lato admin

### 5.1 Dashboard
- Elenco eventi divisi per stato: **Bozze · Aperti · Chiusi · Archivio (storico)**.
- Per ogni evento: titolo, codice, countdown, numero di partecipanti (+1 inclusi) e numero di voti totali.
- Pulsante "Nuova serata".

### 5.2 Creazione e modifica evento (wizard o form a sezioni)
1. **Info:** titolo, data in testo libero, descrizione, scadenza votazioni (`voting_deadline`), ospiti previsti.
2. **Sezioni:** attivare o disattivare menu, giochi da tavolo, Switch, cinema e sondaggi liberi, e scegliere l'ordine. Per ogni sondaggio: titolo, modalità `single`/`multi`, visibilità dei risultati, proposte ospiti sì/no, scadenza propria facoltativa (altrimenti vale quella dell'evento).
3. **Opzioni:**
   - Aggiunta dal catalogo con ricerca e **filtri**: per i giochi numero di giocatori (precompilato con ospiti previsti, oppure partecipanti reali più +1), durata massima e difficoltà; per il cinema tipo e durata.
   - Aggiunta di opzioni in testo libero (es. "Cena messicana"), con la possibilità di salvarle nel catalogo.
4. **Chi porta cosa:** definizione degli slot (categoria, etichetta, quantità).
5. **Pubblica:** lo stato passa da `draft` a `open` e compaiono codice, link copiabile, QR e accesso alla locandina.

Si possono modificare le opzioni anche a evento aperto: aggiungerle sempre; rimuoverle con conferma se hanno già voti.

### 5.3 Monitor evento
- Risultati live per sondaggio, con **chi ha votato cosa** (solo per l'admin).
- Elenco partecipanti con i +1, e conteggio voti per partecipante, utile per vedere a colpo d'occhio i voti "sospetti".
- Stato di "chi porta cosa".
- Azioni: chiudere subito le votazioni, riaprirle, prolungare la scadenza, eliminare opzioni o contributi, rigenerare il codice.

### 5.4 Catalogo
- CRUD per `kind`: `boardgame`, `switch_game`, `movie`, `series`, `dish` (temi o piatti di cena).
- Campi comuni: nome, immagine (upload su Storage o URL), note, tag, attivo/archiviato.
- Campi specifici in `metadata` jsonb, validati con zod lato client:
  - `boardgame`: `min_players`, `max_players`, `duration_min`, `difficulty` (1–5)
  - `switch_game`: `min_players`, `max_players`, `duration_min` (facoltativo), `difficulty` (facoltativo)
  - `movie`: `year`, `duration_min`, `platform`
  - `series`: `year`, `seasons`, `platform`
  - `dish`: `cuisine` (facoltativo)
- Ricerca, filtri per tipo e tag, ordinamento.
- Azione "**Promuovi in catalogo**" su un'opzione proposta da un ospite.

### 5.5 Locandina "versus"
Editor nell'area admin. **Nessuna IA**: solo template e asset caricati dall'admin.

- **Template:**
  - **Versus**: 2–4 opzioni separate da "VS".
  - **Lista**: titolo più elenco delle opzioni.
- **Formati:** 1080×1350 (4:5, feed o chat) e 1080×1920 (9:16, storie).
- **Contenuti precompilati dall'evento:** titolo, data in testo, opzioni del sondaggio scelto (di solito il menu), **QR code** verso il link dell'evento e **codice** ben leggibile.
- **Personalizzazione:**
  - palette predefinite (4–6) più colore custom;
  - emoji per opzione;
  - **upload PNG esterni**: un'immagine per opzione e un'immagine di sfondo, con overlay scuro regolabile per la leggibilità;
  - testi modificabili.
- Anteprima live in scala sul telefono, poi **"Scarica PNG"** a risoluzione piena con `html-to-image`, `pixelRatio` calibrato.
- La configurazione viene salvata in `events.poster_config` (jsonb) e gli asset nel bucket Storage `poster-assets`.

### 5.6 Storico
- **Archiviare** un evento lo rende `archived`: non è più accessibile agli ospiti ma resta consultabile dall'admin.
- Vista storico: elenco delle serate passate con data, partecipanti, vincitori di ogni sondaggio e chi ha portato cosa.
- Campo **note dell'admin** per evento (es. "Ha vinto Giulia a Terraforming Mars").
- Statistiche semplici, facoltative: giochi più votati o più giocati e temi cena più scelti.

---

## 6. Modello dati (bozza SQL)

> Bozza da rifinire in fase di implementazione. Va messa in `supabase/migrations/`.

```sql
-- ===== Utility =====
create table admins (
  user_id uuid primary key references auth.users on delete cascade,
  created_at timestamptz default now()
);

create or replace function is_admin() returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from admins where user_id = auth.uid());
$$;

-- ===== Catalogo =====
create type catalog_kind as enum ('boardgame','switch_game','movie','series','dish');

create table catalog_items (
  id uuid primary key default gen_random_uuid(),
  kind catalog_kind not null,
  name text not null,
  image_url text,
  notes text,
  tags text[] default '{}',
  metadata jsonb not null default '{}',   -- campi specifici per kind (§5.4)
  is_active boolean not null default true,
  created_at timestamptz default now()
);

-- ===== Eventi =====
create type event_status as enum ('draft','open','closed','archived');

create table events (
  id uuid primary key default gen_random_uuid(),
  code text unique not null,               -- generato da generate_event_code()
  title text not null,
  date_label text,                          -- testo libero, es. "Sabato 14, ore 20"
  description text,
  status event_status not null default 'draft',
  voting_deadline timestamptz,
  expected_guests int,
  section_order text[] default '{}',        -- ordine delle sezioni/poll
  poster_config jsonb default '{}',
  admin_notes text,
  created_by uuid references auth.users,
  created_at timestamptz default now()
);

create table participants (
  id uuid primary key default gen_random_uuid(),
  event_id uuid not null references events on delete cascade,
  user_id uuid not null references auth.users on delete cascade,  -- utente anonimo
  display_name text not null check (char_length(display_name) between 1 and 40),
  plus_ones int not null default 0 check (plus_ones between 0 and 5),
  plus_one_names text[] default '{}',
  created_at timestamptz default now(),
  unique (event_id, user_id)
);

-- ===== Sondaggi =====
create type poll_kind as enum ('menu','boardgame','switch','cinema','custom');
create type poll_mode as enum ('single','multi');
create type results_visibility as enum ('after_vote','after_close','always');

create table polls (
  id uuid primary key default gen_random_uuid(),
  event_id uuid not null references events on delete cascade,
  kind poll_kind not null,
  title text not null,
  mode poll_mode not null default 'single',
  visibility results_visibility not null default 'after_vote',
  allow_guest_proposals boolean not null default true,
  deadline timestamptz,                    -- override della scadenza evento
  info_note text,                          -- es. "4 controller disponibili"
  position int not null default 0
);

create table poll_options (
  id uuid primary key default gen_random_uuid(),
  poll_id uuid not null references polls on delete cascade,
  catalog_item_id uuid references catalog_items on delete set null,
  label text not null,                      -- denormalizzato (anche per opzioni libere)
  image_url text,
  metadata jsonb default '{}',              -- snapshot dei campi utili (giocatori, durata...)
  proposed_by uuid references participants on delete cascade,  -- null = admin
  brought_by uuid references participants on delete set null,  -- "porto io" (giochi)
  created_at timestamptz default now()
);

create table votes (
  id uuid primary key default gen_random_uuid(),
  poll_id uuid not null references polls on delete cascade,
  option_id uuid not null references poll_options on delete cascade,
  participant_id uuid not null references participants on delete cascade,
  created_at timestamptz default now(),
  unique (option_id, participant_id)
);
-- modalità single: la RPC cast_vote() cancella gli altri voti del partecipante nello stesso poll

-- ===== Chi porta cosa =====
create type contribution_category as enum
  ('antipasto','primo','secondo','contorno','dolce','bevande','vino','altro');

create table contribution_slots (
  id uuid primary key default gen_random_uuid(),
  event_id uuid not null references events on delete cascade,
  category contribution_category not null,
  label text not null,
  quantity_needed int not null default 1 check (quantity_needed >= 1),
  position int not null default 0
);

create table contributions (
  id uuid primary key default gen_random_uuid(),
  event_id uuid not null references events on delete cascade,
  participant_id uuid not null references participants on delete cascade,
  slot_id uuid references contribution_slots on delete cascade,   -- null = voce libera
  category contribution_category not null,
  description text,
  created_at timestamptz default now()
);
```

### 6.1 Funzioni / RPC

| Funzione | Scopo |
|---|---|
| `generate_event_code()` | Genera un codice univoco di 6 caratteri (§3.3); usata come default o trigger su `events.code` |
| `join_event(p_code, p_name, p_plus_ones, p_plus_one_names)` | `security definer`. Verifica `auth.uid()` non nullo e evento `open` o `closed`; fa upsert su `participants`; restituisce `event_id` e `participant_id`. Errori espliciti per codice non valido o evento non disponibile |
| `is_participant(p_event_id)` | `exists participants where event_id = p_event_id and user_id = auth.uid()` |
| `my_participant_id(p_event_id)` | Restituisce l'id del partecipante corrente |
| `poll_is_open(p_poll_id)` | `event.status = 'open' and now() < coalesce(poll.deadline, event.voting_deadline, 'infinity')` |
| `cast_vote(p_option_id)` | Verifica `poll_is_open`; in modalità `single` sostituisce, in `multi` fa toggle |
| `claim_slot(p_slot_id, p_description)` | Inserisce un contributo solo se lo slot non è già pieno (controllo atomico) |

---

## 7. Sicurezza (RLS)

RLS **attiva su tutte le tabelle**. Regole principali:

| Tabella | SELECT | INSERT / UPDATE / DELETE |
|---|---|---|
| `admins` | solo admin | nessuno da client (gestita da dashboard o SQL) |
| `catalog_items` | qualsiasi utente autenticato, anonimi compresi | solo admin |
| `events` | admin, oppure `is_participant(id)` e status ≠ `draft`/`archived` | solo admin |
| `participants` | admin, o co-partecipanti dello stesso evento | insert solo via `join_event`; update della propria riga (`user_id = auth.uid()`) se l'evento è aperto |
| `polls` | admin o partecipanti dell'evento | solo admin |
| `poll_options` | admin o partecipanti dell'evento | insert del partecipante se `allow_guest_proposals` e `poll_is_open`, con `proposed_by` = sé stesso; delete delle proprie se senza voti altrui; admin sempre |
| `votes` | admin; voti propri; voti del poll se `visibility = 'always'`, oppure `after_vote` e il partecipante ha già votato in quel poll, oppure `after_close` e il poll è chiuso | solo tramite `cast_vote` (o insert/delete propri con check `poll_is_open`) |
| `contribution_slots` | admin o partecipanti | solo admin |
| `contributions` | admin o partecipanti (**sempre visibili**) | insert/delete propri se l'evento è aperto (slot tramite `claim_slot`); admin sempre |

**Storage:**
- bucket `catalog-images`: lettura pubblica, scrittura admin;
- bucket `poster-assets`: lettura pubblica, scrittura admin.

**Nota UI:** gli ospiti, pur potendo leggere i `participant_id` dei voti quando la visibilità lo consente, vedono in interfaccia **solo i conteggi**.

---

## 8. Realtime

Attivare Realtime (postgres_changes, che rispetta RLS) su `votes`, `poll_options`, `contributions`, `participants`.

- La pagina evento si iscrive ai cambiamenti filtrati per `event_id` o per l'id dei poll dell'evento, e invalida le query di React Query.
- Fallback: refetch quando la finestra torna in focus.
- Il countdown è calcolato lato client da `deadline`. Alla scadenza fa refetch e blocca la UI.

---

## 9. UI / UX

- **Mobile-first:** una colonna, tab o sezioni sticky in alto, pulsanti principali di almeno 44 px, nessuna interazione che richieda hover.
- **Tono:** giocoso ma pulito, tema scuro di default.
- Schede opzione con immagine, titolo, metadati sotto forma di chip (👥 2–4 · ⏱ 60′ · ★★☆) e pulsante voto a tutta larghezza.
- Feedback immediato con aggiornamenti ottimistici sui voti e sui "porto io".
- Stati vuoti chiari ("Nessuno porta ancora il dolce 👀").
- Testi interamente in italiano. Date e ore con `Intl` in `it-IT`, fuso `Europe/Rome`.
- Accessibilità di base: contrasto, label sui controlli, focus visibile.

---

## 10. Struttura del progetto (suggerita)

```
/src
  /app            routes, layout, providers (QueryClient, Supabase, Auth)
  /features
    /event        pagina evento ospite, join, header, countdown
    /polls        lista opzioni, voto, risultati, proposte
    /contributions chi porta cosa
    /admin        dashboard, editor evento, monitor, storico
    /catalog      CRUD catalogo, filtri
    /poster       editor locandina, template, export
  /lib            supabase client, tipi generati, utils (codici, date)
  /components     UI condivisa
/supabase
  /migrations     schema, RLS, funzioni
  seed.sql        dati di esempio (catalogo + 1 evento demo)
```

---

## 11. Milestone

1. **Setup:** Vite + TS + Tailwind + router, client Supabase, migrazioni schema e RLS, login admin, seed.
2. **Catalogo:** CRUD completo con filtri e upload immagini.
3. **Eventi (admin):** creazione e modifica, sezioni e poll, opzioni da catalogo con filtri, slot, pubblicazione e codice.
4. **Ingresso ospite:** login anonimo, inserimento codice, nome e +1, pagina evento.
5. **Votazioni:** `cast_vote`, modalità single/multi, visibilità risultati, countdown e chiusura, proposte ospiti.
6. **Chi porta cosa e "porto io" giochi**, con Realtime.
7. **Cinema:** tipi `movie`/`series` nel catalogo e sondaggio cinema (si appoggia sul motore generico).
8. **Locandina:** template, upload PNG, QR, export.
9. **Monitor e storico:** risultati dettagliati admin, archiviazione, note, statistiche base.
10. **Rifinitura e deploy:** test su telefono, gestione errori, deploy statico, README.

---

## 12. Criteri di accettazione (principali)

- [ ] Un ospite con il link `#/e/CODE` entra, inserisce nome e +1 e vede l'evento senza registrarsi.
- [ ] Ricaricando la pagina sullo stesso dispositivo l'ospite viene riconosciuto.
- [ ] Un codice sbagliato mostra un errore chiaro; un evento in bozza o archiviato non è accessibile.
- [ ] In modalità `single` cambiare voto sostituisce il precedente; in `multi` si fa toggle.
- [ ] Con `after_vote` i risultati non si vedono prima di votare, ma "chi porta cosa" si vede sempre.
- [ ] Dopo la scadenza nessuno può votare, proporre o prenotare: la UI si blocca e il server rifiuta.
- [ ] Due dispositivi aperti: quando uno prenota "Dolce", l'altro lo vede entro pochi secondi senza ricaricare.
- [ ] Uno slot con quantità 2 non accetta una terza prenotazione, nemmeno con click simultanei.
- [ ] L'admin filtra i giochi del catalogo per numero di giocatori e li aggiunge alla serata.
- [ ] Un gioco "portato" da un ospite appare come opzione votabile con l'etichetta di chi lo porta.
- [ ] La locandina si esporta in PNG 1080×1350 e 1080×1920 con un QR funzionante e il codice leggibile.
- [ ] Più eventi aperti contemporaneamente restano isolati: dati e voti non si mescolano.
- [ ] Un evento archiviato compare nello storico admin con vincitori e contributi.

---

## 13. Fuori ambito (v1)

- Registrazione o login degli ospiti; controlli anti-voto multiplo
- Conferma presenza / RSVP (la presenza è data per scontata)
- Sondaggio sulla data (la data viene concordata prima)
- Allergie e preferenze alimentari
- Info logistiche (indirizzo, parcheggio)
- Divisione spese, playlist
- Notifiche push o email
- IA integrata nell'app

## 14. Possibili estensioni future

- Completamento automatico di film e serie tramite API TMDB (chiave gratuita)
- Import dei giochi da BoardGameGeek
- Installazione come PWA sulla home del telefono
- Preferenze alimentari attivabili per evento

## 15. Decisioni ancora aperte

- Hosting definitivo: GitHub Pages o Vercel/Netlify
- Nome definitivo dell'app
- Modalità di default per i sondaggi: `single` o `multi`
