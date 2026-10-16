# Import più rapido, statistiche più veloci, pallini a posizione fissa

## 1. Importazione CSV veloce

Oggi l'import scrive una riga alla volta: un `upsert` per ogni attività di ogni giorno e un `insert` per ogni misurazione dell'umore. Con qualche mese di storico sono migliaia di richieste in fila.

Nuovo comportamento:

- Raggruppare tutte le righe in due grandi array (attività-giorno e umore) e inviarle in blocchi da ~500 record con un solo `upsert`/`insert` per blocco.
- Eseguire i blocchi con una piccola concorrenza (3-4 in parallelo) invece che in serie.
- Mostrare l'avanzamento nel dialogo ("Importazione 1200/4300…") così l'attesa è leggibile.
- Una sola invalidazione delle query alla fine (come oggi) e chiusura del dialogo.

Risultato atteso: da migliaia di round-trip a poche decine.

## 2. Statistiche più veloci

La pagina Grafici ricalcola ogni vista scorrendo tutti i dati per ogni periodo (7 giorni o 26 periodi bisettimanali).

Nuovo comportamento:

- Costruire una sola volta (memoizzata sui dati) due indici per giorno: attività completate per giorno e livelli umore per giorno.
- Settimana e Anno leggono dagli indici per chiave-giorno, senza riscansionare l'intero storico a ogni cambio di periodo o di filtro nella legenda.
- Nessun cambiamento visivo o di numeri: solo stesso risultato calcolato una volta.

## 3. Pallini del calendario a posizione fissa

Oggi i pallini sono distribuiti con `justify-around`, quindi la loro posizione cambia da giorno a giorno in base a quante attività sono state completate.

Nuovo comportamento:

- La riga riserva uno slot per **ogni** attività esistente (larghezza slot = spazio disponibile / numero totale attività), quindi la spaziatura si adatta automaticamente quando si aggiungono o rimuovono attività.
- Ogni attività ha sempre lo stesso slot, ordinato per posizione/colore: se non è stata completata quel giorno lo slot resta vuoto.
- I pallini restano allineati in colonna tra i giorni.
- Resta invariato l'ordine dei giorni dall'alto verso il basso e il resto della riga (data, batteria, emoji).

## Note tecniche

- `src/components/happitune/SettingsDialog.tsx`: import in blocchi con concorrenza limitata + stato di avanzamento.
- `src/lib/happitune/data.ts`: nuove funzioni batch `upsertDayActivitiesBatch` e `addMoodEntriesBatch` (upsert su `activity_id,day`).
- `src/components/happitune/ChartsPage.tsx`: indici per giorno memoizzati, riuso in vista Settimana/Anno.
- `src/routes/_authenticated/calendario.tsx`: griglia a slot fissi (`grid-template-columns: repeat(N, 1fr)` con N = attività totali) e mappatura attività→slot.