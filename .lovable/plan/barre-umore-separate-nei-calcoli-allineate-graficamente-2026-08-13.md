# Barre umore: separate nei calcoli, allineate graficamente

## Problema

Per allineare le barre dell'umore sotto quelle delle attività ho usato lo stesso "stack", ma così il grafico le tratta come un'unica barra: l'umore viene sommato al totale delle attività invece di essere una grandezza indipendente.

## Soluzione

Mantenere due serie completamente separate (attività sopra lo zero, umore sotto lo zero) e allinearle sullo stesso punto dell'asse X senza affiancamento, così da apparire consecutive ma restare indipendenti nei calcoli e nell'asse Y.

- Le barre attività restano nel loro stack, calcolate solo tra loro.
- La barra umore torna a essere una serie a sé, con il proprio valore negativo, che parte esattamente dal piano dello zero verso il basso.
- Nessuno slittamento orizzontale: umore e attività condividono la stessa colonna.

## Note tecniche

In `src/components/happitune/ChartsPage.tsx`:
- rimuovere `stackId="activities"` dalla `<Bar dataKey="moodBar">` e dalla barra annuale `count`;
- aggiungere un secondo `<XAxis xAxisId="mood" dataKey="label" hide />` che condivide le stesse categorie;
- assegnare `xAxisId="mood"` alla barra dell'umore (le altre restano sull'asse X di default): serie su assi X distinti vengono disegnate entrambe centrate sulla categoria, quindi allineate ma indipendenti;
- lasciare invariati asse Y `[-7, maxAttività]`, `ReferenceLine y={0}` e i colori per livello di umore.
