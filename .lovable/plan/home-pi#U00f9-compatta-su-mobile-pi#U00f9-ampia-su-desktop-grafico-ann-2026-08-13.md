# Home più compatta su mobile, più ampia su desktop, grafico anno a 52 settimane

## Cosa cambia

### 1. Homepage mobile compatta (oltre 6 attività)
Quando le attività sono più di 6, le righe attività si riducono in altezza (pallino emoji più piccolo, padding ridotto, spazio tra le righe ridotto) così l'elenco completo resta visibile senza scorrere. Con 6 o meno attività resta la dimensione attuale.

### 2. Homepage desktop più grande
Da `md:` in su: contenitore più largo (da max-w-xl a max-w-3xl), righe attività più alte e più larghe, emoji e testo più grandi, aree di tocco dei pulsanti (note, opzioni, trascinamento) ingrandite, modulo umore e pulsante "Nuova attività" proporzionati.

### 3. Grafico vista Anno: 52 settimane
La vista anno passa da 26 periodi di 14 giorni a 52 periodi di 7 giorni (l'ultimo termina ieri). Le barre diventano larghe la metà. Tooltip e statistiche si adattano: media attività al giorno calcolata su 7 giorni e nota "Medie settimanali (7 giorni)".

## Dettagli tecnici

- `src/components/happitune/DayView.tsx`: passa una prop `compact` (true quando `activities.length > 6`) a `ActivityRow`; classi responsive sul contenitore (`max-w-xl md:max-w-3xl`), sullo `space-y` della lista e sul pulsante "Nuova attività".
- `src/components/happitune/ActivityRow.tsx`: altezze/padding/dimensioni icone condizionate da `compact` e dal breakpoint `md:` (es. pallino `h-8 w-8` compatto, `h-9 w-9` normale, `md:h-12 md:w-12`; testo `md:text-lg`; padding `py-1.5` compatto, `md:py-3` su desktop).
- `src/components/happitune/MoodModule.tsx`: testo, emoji e padding maggiori da `md:`.
- `src/components/happitune/ChartsPage.tsx`: in `getYearData` sostituire 26×14 con 52×7 (bucket start = end − 6, `count = doneCount / 7`, `totalSlots = visibili × 52 × 7`, offset di navigazione = 52×7 giorni); `maxBarSize` annuale da 40 a 20; testo tooltip aggiornato a "Medie settimanali (7 giorni)".

Nessuna modifica a dati, query o backend.