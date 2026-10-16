# Happitune — Home + Calendario (prima iterazione)

App per il tracciamento quotidiano di attività e umore, tema dark puro, tutto in italiano, con login e dati privati per utente.

## Cosa costruisco

### Backend (Lovable Cloud)
- Login con Google (One-Tap) ed email/password, pagina `/auth` in italiano.
- Dati isolati per utente: ogni tabella scoped all'utente autenticato, nessun accesso incrociato.
- Al primo accesso viene creato il set di attività predefinite (Sonno ⭐ viola, Meditazione 🧘 rosa, Detox 🛑 rosso, Sbattimenti ☑️ arancione, Ginnastica 🤸 giallo, Lettura 📖 verde chiaro, Cardio 🏃 verde brillante, Scrittura ✍️ ciano).

### Homepage `/` (giornata corrente)
- Header: "Umore e attività" + data estesa dinamica (es. *Mercoledì 12 Agosto 2026*); in alto a destra icone Calendario, Grafici (disabilitata in questa iterazione), Impostazioni.
- Modulo umore: emoji sintetica + batteria orizzontale a 7 tacche riempita fino alla media giornaliera (media aritmetica arrotondata per eccesso da .5).
- Riquadro "Andamento umore" a destra: fino a 7 emoji delle singole misurazioni; al tap si apre il popup batteria per aggiungere una nuova misurazione.
- Lista attività: riga [emoji] | [nome] | [bolla note]. Grigia se non svolta, colorata quando completata.
- Bolla note espandibile: max 300 caratteri, max 7 righe, contatore visibile, chiusura con ▲.
- Drag & drop per riordinare; tap lungo/menu per rinominare, cambiare emoji, cambiare colore, eliminare.
- Al completamento: animazione coriandoli 2s in dissolvenza dall'emoji.
- FAB `+` in fondo alla lista per creare un'attività, con selettore colore griglia 6x5 (28 colori ordine arcobaleno + bianco + "casuale").

### Calendario `/calendario`
- Lista verticale dei giorni, dal più recente in alto; oggi evidenziato con bordo.
- Riga: giorno/mese | pallini colorati delle attività svolte | mini-batteria monocromatica | emoji umore medio.
- Tap su un giorno passato: apre la stessa vista della Home in modalità modifica per quella data.
- Footer: anno corrente in grande (aggiornato dinamicamente in base ai giorni visibili), etichetta "Calendario", pulsanti [X] Home, Grafici (disabilitato), Impostazioni.

### Impostazioni (modal da qualsiasi schermata)
- Account e logout. Placeholder per Import/Export CSV con nota "in arrivo" (rimandato alla prossima iterazione insieme ai Grafici).

## Design
- Sfondo nero puro, colori attività pieni e ad alta saturazione, font base ~13pt, solo emoji di sistema, micro-animazioni fluide.

## Dettagli tecnici
- Lovable Cloud: tabelle `activities` (nome, emoji, colore, ordine, user_id), `day_activities` (data, activity_id, completata, note), `mood_entries` (data, livello 1-7), `profiles` opzionale. RLS su `auth.uid()` per ogni tabella + grant espliciti.
- Route protette sotto `_authenticated`; `/auth` pubblica; Google abilitato via configurazione social auth.
- Lettura/scrittura tramite server functions autenticate + TanStack Query; drag & drop con libreria dnd, riordino persistito sul campo `ordine`.
- Head metadata dedicati per ogni route.

## Fuori scope in questa iterazione
Grafici (settimanale/annuale, stacked bar + trend umore) e import/export CSV.
