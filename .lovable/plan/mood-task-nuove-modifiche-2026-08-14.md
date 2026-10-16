# Mood & Task — nuove modifiche

## 1. Icona app

Nuova icona vettoriale: sfondo giallo, cuore fucsia più piccolo, grande spunta arancione chiarissima (quasi bianca) sopra il cuore, con ombra proiettata sullo sfondo. Sostituisce `public/favicon.png` (e i riferimenti nel root).

## 2. Homepage — pulsanti attività

- Nuovo pallino colorato tra l'icona di trascinamento e l'emoji.
- Attività svolta: pallino pieno del colore dell'attività. Non svolta: pallino invisibile ma lo spazio resta riservato (nessuno spostamento del layout).
- L'animazione di completamento (pulsazione + coriandoli) si sposta sul pallino.
- Rimosso l'anello attorno all'emoji.
- Icona drag&drop nera come lo sfondo principale.

## 3. Riordinamento attività

Accanto al titolo "Umore e attività", un tasto (icona ordinamento) apre un popup con le modalità: Manuale, Colore, Nome, Stato (svolto/non svolto).

- Secondo tap sulla stessa modalità = inversione, con freccina su/giù accanto al nome.
- La modalità è solo di visualizzazione: l'ordine manuale salvato non viene alterato.
- Nei metadati del CSV esportato resta prioritario l'ordine manuale; si aggiunge una riga con l'ultima modalità e verso selezionati.

## 4. Nome file di esportazione

Formato: `Mood-Task-backup-GG-MM-AAAA.csv`.

## 5. Emoji attività (editor)

Elenco ridotto a 2 righe visibili + 3 righe nascoste. Il penultimo slot emoji diventa un'icona che apre un piccolo campo per inserire un'emoji personalizzata (accetta solo caratteri emoji).

## 6. Note umore

Nel popup "Come ti senti?", sopra il selettore a batteria, un'area per leggere e scrivere la nota dell'umore del giorno. Salvata per giornata nella tabella note già presente nel database. Nel backup finisce nella colonna "💗 umore — note" (già prevista dal parser in importazione).

## 7. Calendario — visualizzazione

Tasto con icona occhio accanto al titolo "Calendario":

- tap: alterna pallini colorati (predefinito) ed emoji delle attività;
- pressione prolungata (1s): avvia un lampeggio che alterna pallini/emoji ogni mezzo secondo; si interrompe tornando ai pallini con un nuovo tap o cambiando pagina.

## Note tecniche

- `ActivityRow`: nuovo elemento pallino (`Confetti` + keyframe `hap-pop` spostati lì), rimozione del bordo circolare, `text-foreground` sul grip.
- `DayView`: stato locale `sortMode` + `sortDir` persistito in `localStorage`; l'ordinamento manuale (dnd) resta attivo solo in modalità Manuale.
- `csv.ts`: `buildCsv` scrive la nota umore per giorno e una riga metadati `Ordine visualizzazione,<modalità>,<verso>`; `parseCsv` la legge senza rompere i file esistenti.
- `data.ts`: query/mutation su `day_notes` (upsert per `user_id + day`) e inclusione delle note nell'export; invalidazione della cache del giorno.
- `ActivityEditor`: `EMOJI_VISIBLE_COUNT` a 13 + slot input custom; validazione con regex `\p{Extended_Pictographic}`.
- `calendario.tsx`: stato `dotMode` ('dots' | 'emoji') + timer di lampeggio con cleanup allo smontaggio.