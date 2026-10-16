# Happitune — Seconda parte: Grafici e Import/Export CSV

Completo le due funzionalità rimaste fuori dalla prima iterazione, mantenendo il tema nero, l'italiano e lo stile già in uso.

## Grafici `/grafici`

Nuova schermata raggiungibile dall'icona grafici (oggi disattivata) in Home e in Calendario.

- Selettore vista: **Settimana**, **Anno**.
- Grafico a barre sovrapposte: ogni giorno (nella vista Settimana) mostra le attività completate impilate con il colore dell'attività.
- Grafico a barre monocromatiche: per ogni step (14 giorni, nella vista Anno) mostra la media del numero di attività svolte nel corso di due settimane alla volta, con un solo colore (verde).
- Linea di tendenza bianca in leggera trasparenza dell'umore medio sopra le barre, con l'emoji del livello medio del periodo. (vista settimana - umore medio giornaliero; vista anno - media degli umori medi dei 14 giorni)
- Range: nella vista settimana, il grafico mostra i 7 giorni precedenti quello attuale, mentre nella vista anno mostra i 364 giorni precedenti all'attuale, ma in 26 step sull'asse x (ogni step rappresenta la media del numero di attività svolte e la media degli umori nell'arco di 14 giorni).
- Riepilogo in alto: umore medio del periodo e la classifica delle 3 attività più costanti.
- Legenda con emoji + nome attività + percentuale di completamento nel periodo visualizzato; tap su una voce per isolarla/nasconderla dal grafico.
- Frecce per scorrere al periodo precedente/successivo (quindi nella vista Settimana, cambia la settimana visualizzata scorrendo a quelle passate, nella vista Anno, cambia l'anno visualizzato con quello precedente); niente dati futuri.
- Stato vuoto in italiano quando il periodo non ha dati.

## Import / Export CSV (dalle Impostazioni)

Sostituisco il segnaposto "in arrivo" con due azioni reali.

- **Export CSV:** Formato standardizzato strutturato come segue:
  * `Data`
  * Colonne Dinamiche: `<nome_attività> — valore` (Sì/No), `<nome_attività> — note`.
  * Colonne Umore: `umore — valore medio` (es. "😊 5/7"), `umore — valori`, `umore — note`.
  * *Footer CSV:* Blocco di righe contenente i metadati di configurazione dell'utente (lista attività, ordine, colori scelti).
  &nbsp;
  * **Import CSV:** Validazione del file, anteprima dei dati (es. *"Stai per importare 145 giorni e 8 attività. Confermi?"*), ricostruzione esatta dell'ambiente (colori, ordine, storico).
  ## Attività Predefinite (Nuovi Utenti)
  &nbsp;
  Se un nuovo utente non ha file da importare, o importa un CSV storico privo del blocco metadati/impostazioni, l'app si popola con il seguente set di default:
  &nbsp;
  | Attività | Icona | Colore Assunto |
  | --- | --- | --- |
  | Sonno | ⭐ | Viola |
  | Meditazione | 🧘 | Rosa |
  | Detox | 🛑 | Rosso |
  | Sbattimenti | ☑️ | Arancione |
  | Ginnastica | 🤸 | Giallo |
  | Lettura | 📖 | Verde chiaro |
  | Cardio | 🏃 | Verde brillante |
  | Scrittura | ✍️ | Ciano |

## Dettagli tecnici

- Nuova route `src/routes/_authenticated/grafici.tsx` con `head()` dedicato; icona grafici resa attiva in `DayView.tsx` e `calendario.tsx`.
- Grafici con Recharts (composed chart: `Bar` stacked + `Line`), colori presi dal campo `color` delle attività.
- Aggregazioni lato client su una query storica estesa (`day_activities` + `mood_entries` con range di date) in `src/lib/happitune/data.ts`; nessuna modifica allo schema del database.
- CSV: parsing/serializzazione in un nuovo `src/lib/happitune/csv.ts`; import in batch con `upsert` su `(activity_id, day)` come già fa la Home, quindi idempotente.
- Invalidazione delle query `activities`, `day`, `history` dopo un import.