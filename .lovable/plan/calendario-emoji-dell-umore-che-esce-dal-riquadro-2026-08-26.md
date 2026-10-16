# Calendario: emoji dell'umore che esce dal riquadro

## Cosa succede

Nella riga di ogni giorno la fascia centrale con i segni delle attività non può restringersi sotto la larghezza dei suoi contenuti: quando lo spazio è poco (schermo stretto, emoji larghe, badge Lovable), la fascia "spinge" fuori gli elementi a destra e la batteria + emoji dell'umore finiscono oltre il bordo del riquadro.

Lo screenshot con il calendario pieno appare corretto solo perché lì lo spazio basta.

## Opzioni

**A. Correzione strutturale (consigliata)**

- La fascia centrale può restringersi davvero (nessuna larghezza minima implicita) e il riquadro non lascia mai uscire nulla.
- Batteria ed emoji dell'umore restano sempre ancorate dentro il bordo destro.
- Le emoji delle attività si stringono tra loro; se lo spazio è pochissimo si riducono leggermente di dimensione.

**B. emoji sempre proporzionate**

- Come A, ma la dimensione delle emoji/pallini viene calcolata anche in base alla larghezza disponibile, non solo al numero di attività: su schermi stretti tutto rimpicciolisce in modo uniforme invece di comprimersi.

## Note tecniche

In `src/components/happitune/CalendarView.tsx`:

- aggiungere `min-w-0` (e `overflow-hidden` sulla griglia) allo `<span>` con `flex-1` che contiene gli slot attività, così il grid può scendere sotto la larghezza dei contenuti;
- aggiungere `overflow-hidden` a `rowClass` come rete di sicurezza;
- mantenere `shrink-0` su data, batteria ed emoji umore (già presenti);
- opzione B: sostituire `dotSize` fisso con una misura calcolata su `slots.length` e larghezza contenitore (ResizeObserver o `clamp()` in CSS);
- opzione C: `overflow-x-auto` + `grid-flow-col` con colonne a larghezza minima fissa.