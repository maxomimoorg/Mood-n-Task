# Dati mancanti, grafici e barra menu del calendario

## 1. Perché mancano i record (causa confermata)

Nel database ci sono **2.768 righe attività-giorno** (1.626 completate) su 8 attività, dal 02/09/2025 a oggi: l'importazione CSV ha scritto tutto correttamente.

Il problema è in **lettura**: le richieste al backend restituiscono al massimo 1.000 righe per chiamata. Calendario e Grafici chiedono tutto in una sola richiesta, quindi ricevono solo le prime 1.000 righe e il resto sparisce dalla vista (anche dall'esportazione CSV, che userebbe dati incompleti).

Correzione: le letture di attività-giorno e umore vengono paginate a blocchi di 1.000 finché non arrivano tutte le righe. Nessun cambiamento all'importazione, che è già corretta.

## 2. Grafici

- Con i dati completi ricaricati, settimana e anno mostreranno l'intero storico.
- Barre della vista Anno in **verde più scuro** (meno acceso, migliore contrasto con la linea bianca).
- **Linea bianca dell'umore medio** resa piena e ben visibile sopra le barre, disegnata sopra le barre e continua anche quando in un periodo manca qualche misurazione (i punti mancanti vengono collegati invece di interrompere la linea).

## 3. Barra dei menu del calendario

La barra oggi fissata in basso viene spostata **in alto**, con lo stesso schema della pagina Grafici: titolo a sinistra, icone (grafici, chiudi, impostazioni) a destra. L'anno visibile durante lo scorrimento resta mostrato, accanto al titolo in alto.

## Note tecniche

- `src/lib/happitune/data.ts`: helper `fetchAll` con `.range(offset, offset+999)` in loop, usato in `historyQuery` e `allDataQuery` (day_activities, mood_entries; anche activities per sicurezza).
- `src/components/happitune/ChartsPage.tsx`: `fill` barre anno da `#00e676` a un verde più scuro, `<Line>` con `connectNulls`, stroke bianco pieno, dichiarata dopo le barre.
- `src/routes/_authenticated/calendario.tsx`: rimozione del `<footer className="fixed ...">`, header sticky in alto come in `grafici.tsx`, padding della lista aggiornato.
