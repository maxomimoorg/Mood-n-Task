# Grafici: umore come barre sotto lo zero e valori colorati

## 1. Asse Y esteso

- Sopra lo zero: le attività, con altezza massima pari al numero di attività visibili (8 oggi, si adatta se cambiano).
- Sotto lo zero: l'umore, fino a -7 (livello 7 = barra lunga 7 verso il basso).
- Le etichette dell'asse restano positive anche sotto lo zero (si legge "7", non "-7").
- Riga bianca di separazione lungo il piano dello zero.

## 2. Barre dell'umore

- L'umore non è più una linea: è una barra verso il basso, una per giorno (vista settimana) o per periodo di 14 giorni (vista anno).
- Il colore della barra segue il livello di umore, con la palette esistente rosso → giallo → verde → turchese.
- Il pulsante "Umore" nella legenda continua a mostrare/nascondere queste barre.

## 3. Vista anno

- Le barre superiori (media attività per giorno) passano da verde scuro a fucsia scuro.

## 4. Numeri colorati

Un'unica scala rosso → arancione → verde → turchese applicata a:

- la percentuale di completamento aggiunta all'etichetta "Attività svolte XX/XX — NN%";
- "Umore medio della settimana/anno: X/7";
- nelle info fluttuanti: "Attività: X.X al giorno" (rapportata al numero di attività visibili) e "Umore medio: X/7".

## Note tecniche

- `src/lib/happitune/mood.ts`: nuova `scaleColor(ratio)` che interpola la palette `MOOD_COLORS` su 0–1, riusata da percentuali e medie.
- `src/components/happitune/ChartsPage.tsx`:
  - riga `mood` salvata come valore negativo (`-livello`) e resa con `<Bar dataKey="mood">` + `<Cell fill={moodColor(...)}>`;
  - `YAxis` con `domain={[-7, max(attività visibili, 1)]}` e `tickFormatter={(v) => Math.abs(v)}`;
  - `<ReferenceLine y={0} stroke="#ffffff" />`;
  - barra annuale `count` in fucsia scuro (`#8e1a5e`);
  - tooltip e legenda usano `scaleColor` per colorare le cifre.
