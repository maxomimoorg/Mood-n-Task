# Mood & Task — passaggio a locale + nuove funzioni

## 1. Nome file export
I CSV esportati si chiameranno `Mood-Task-backup-GG-MM-AAAA.csv` (data del giorno di esportazione).

## 2. Emoji attività
Nell'editor attività la griglia diventa 2 righe visibili + 3 righe nascoste (apribili con la freccia già presente).
Il penultimo posto della griglia visibile diventa una casella "emoji personalizzata": un campo di testo minuscolo che accetta un solo carattere emoji (qualsiasi altro carattere viene rifiutato). L'emoji digitata viene selezionata subito e mostrata come scelta attiva.

## 3. Calendario: pallini o emoji
Accanto al titolo "Calendario" compare un pulsante con icona occhio:
- tap singolo: alterna tra pallini colorati (predefinito) ed emoji delle attività;
- pressione prolungata (1 secondo): avvia il lampeggio, che alterna pallini ed emoji ogni mezzo secondo;
- il lampeggio si ferma e si torna ai pallini con un nuovo tap o uscendo dalla schermata.
La preferenza non viene memorizzata: ogni ingresso nel calendario riparte dai pallini.

## 4. Nuova icona app
Nuova icona vettoriale: sfondo giallo, spunta grande arancio chiaro quasi bianco, cuore fucsia più piccolo, con ombra proiettata. Usata come favicon, icona PWA (192/512) e icona home screen iOS.

## 5. Grafici: modalità mese
Tra "Settimana" e "Anno" si aggiunge "Mese": stesso grafico a barre della settimana, barre più strette, 30 step giornalieri sull'asse X, con la stessa logica di navigazione avanti/indietro e gli stessi contenuti (attività + umore).

## 6. Salvataggio in locale
Tutti i dati (attività, giorni, note, umore) passano nella memoria del dispositivo (IndexedDB, con localStorage come riserva). Spariscono login email/Google, la pagina di accesso e la landing: l'app apre direttamente su "Oggi".

Migrazione: al primo avvio, se esiste ancora una sessione online con dati, appare un avviso che spiega l'operazione e chiede conferma; alla conferma i dati vengono copiati in locale e **cancellati definitivamente dal cloud** (account incluso). In assenza di sessione, l'app parte con i dati locali/vuota.

## 7. Uso offline (PWA)
L'app diventa installabile e funzionante senza connessione: manifest, icone e service worker con cache dell'app. L'offline vale nell'app pubblicata/installata, non nell'anteprima dell'editor.

## 8. Condivisione in sola lettura
Nelle opzioni compare la sezione "Condivisione":
- pulsante per generare un link di sola visualizzazione (token casuale) più un interruttore ON/OFF;
- ad ogni attivazione, i dati locali vengono caricati come istantanea sul backend e il link mostra quei dati;
- parte un timer 48:00:00 in conto alla rovescia; a 0 l'interruttore torna su OFF e l'istantanea viene cancellata;
- interruttore su OFF (revoca manuale): istantanea cancellata subito, il link smette di funzionare;
- se si tenta di attivare senza connessione, l'interruttore torna indietro e appare un popup che spiega che serve internet; se si va offline dopo l'attivazione, il timer prosegue e l'interruttore resta inattivo finché non torna la connessione.

La sessione condivisa apre l'app in sola lettura su un indirizzo dedicato (`/v/<token>`), senza conflitti con la sessione locale sullo stesso dispositivo: sono disattivate tutte le modifiche, import/export e reset. Richiede internet. Se il link è scaduto o revocato, mostra un messaggio dedicato.

## Dettagli tecnici
- Nuovo livello dati locale (`src/lib/happitune/local-store.ts`) che sostituisce le query Supabase in `data.ts`, mantenendo le stesse firme così che pagine e componenti restino invariati.
- Rimozione di `src/routes/auth.tsx`, della landing `/` (redirect a `/oggi`) e dello spostamento delle pagine fuori da `_authenticated`.
- Backend usato solo per la condivisione: nuova tabella `shared_snapshots` (token, payload JSON, `expires_at`, `revoked`) con RLS chiusa; lettura e scrittura solo tramite server function (`createServerFn`) che validano il token; il segreto di gestione resta nel dispositivo di chi condivide. Le tabelle attuali (`activities`, `day_activities`, `mood_entries`, `day_notes`) vengono eliminate dopo la migrazione.
- PWA con `vite-plugin-pwa` (`generateSW`, registrazione solo in produzione, `NetworkFirst` sulle pagine).
- Route condivisa `/v/$token` in sola lettura, con contesto "read-only" che disabilita mutazioni e pulsanti.
