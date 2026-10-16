# Grafici: umore visibile, tooltip più chiari, legenda con interruttori

## 1. Linea dell'umore sempre visibile

- Rimossa la scala a destra: umore e barre condividono lo stesso asse Y (0–8), quindi la linea bianca si sovrappone alle barre in entrambe le viste.
- L'asse sinistro parte da 0 e arriva almeno a 8, così la linea dell'umore è sempre nel grafico anche nella vista settimana.

## 2. Informazioni fluttuanti (tooltip)

Vista settimana:

- Intestazione con la data completa: "Giovedì 13 Agosto 2026" al posto di "13/08".
- Ogni attività mostra un simbolo di spunta (fatta) o una x (non fatta) invece di 1/0.

Entrambe le viste:

- Riga "Umore medio: x/7" con l'emoji corrispondente al livello.

## 3. Legenda

- Nuovo pulsante "Umore" (pallino bianco) per mostrare/nascondere la linea.
- Interruttore "Mostra tutto" per attivare/disattivare in un colpo solo tutte le attività e l'umore.
- Etichette con statistiche relative alla schermata visibile con le voci:
  - Attività svolte XX/XX
  - Umore medio della settimana/anno: X/X + emoji

## Note tecniche

- `src/components/happitune/ChartsPage.tsx`: eliminare lo `<YAxis yAxisId="right">`, portare la `<Line>` su `yAxisId="left"` con `domain={[0, (max) => Math.max(7, max)]}`; stato `showMood`; tooltip custom `WeekTooltip` (usa `formatLongDate` e `moodEmoji`) e aggiornamento di `YearTooltip`; legenda con chip umore + switch globale (`@/components/ui/switch`).
- `src/lib/happitune/mood.ts`: nessuna modifica, si riusano `formatLongDate` e `moodEmoji`.