# Drag & drop mobile, ordinamenti e calendario

## 1. Drag & drop su mobile (/oggi)

Oggi il trascinamento su telefono entra in conflitto con lo scorrimento della pagina: la maniglia usa un ritardo che a volte blocca lo scroll o non avvia il drag.

Interventi:

- La maniglia dei 6 puntini diventa l'unico punto che cattura il tocco (`touch-action: none` solo su di essa), così il resto della riga continua a scorrere normalmente.
- Sensore touch con attivazione immediata dalla maniglia (niente attesa di 150 ms) e blocco dello scorrimento durante il trascinamento.

## 2. Maniglia visibile solo con ordinamento Manuale

- Con Colore, Nome o Stato selezionati, l'icona dei 6 puntini sparisce e il riordino manuale è disabilitato.
- Con ordinamento Manuale la maniglia resta, con icona al 50% di opacità.

## 3. Calendario: emoji come vista predefinita

- All'apertura di /calendario i segni mostrano le emoji delle attività invece dei pallini colorati.
- Il tasto occhio continua a funzionare: tap alterna emoji/pallini, pressione lunga avvia il lampeggio; uscendo e rientrando si torna alle emoji.

## Dettagli tecnici

- `src/components/happitune/DayView.tsx`: passa `sortable={sort.mode === "manual"}` a `ActivityRow`, sensori dnd-kit rivisti.
- `src/components/happitune/ActivityRow.tsx`: maniglia condizionata, `opacity-50`, `style={{ touchAction: "none" }}`.
- `src/components/happitune/CalendarView.tsx`: stato iniziale `markMode = "emoji"` e reset del lampeggio verso emoji.