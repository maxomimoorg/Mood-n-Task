# Happitune — terza iterazione

## 1. CSV standard (formato Loop Habits)

Il CSV caricato diventa il formato ufficiale di import/export:
`Data, <emoji> <nome> — valore, <emoji> <nome> — note, …, umore — valore medio, 💗 umore — valori, 💗 umore — note`

- Import: riconosce le colonne con prefisso emoji (l'emoji diventa l'emoji dell'attività, il resto il nome), valori `Sì/No`, note libere, e le colonne umore.
- Export: genera esattamente lo stesso schema di intestazioni (invece che specificarlo nel blocco "Metadata": emoji e nome stanno nell'intestazione; il colore viene invece specificato nel blocco "Metadata").
- Retro-compatibilità: continua a leggere anche il vecchio formato `Attività: nome — valore`.

## 2. Navigazione della pagina Grafici

La pagina Grafici riceve la stessa barra di navigazione delle altre: icona Calendario, X (torna alla home) e Impostazioni.

## 3. Vista Anno dei grafici

- 26 periodi da 14 giorni sull'asse x; il periodo più recente (le due settimane che terminano ieri) è fissato all'estrema destra.
- I 25 periodi precedenti scorrono indietro continuando verso sinistra liberamente, anche a cavallo di due anni.
- Il selettore mostra la doppia numerazione quando l'intervallo attraversa due anni (es. `2025/2026`).
- Nella vista Anno, spostando il cursore del mouse lungo i periodi o facendo tap su di essi, il riquadro fluttuante delle informazioni mostra il periodo di riferimento con la formattazione "Giorno GG Mese Anno - Giorno GG Mese Anno" specificando quindi il giorno di inizio e il giorno di fine dei 14 giorni sintetizzati nel periodo. Oltre a questo, specifica che i dati visualizzati delle attività e dell'umore sono una media bisettimanale.
  &nbsp;

## 4. Date del calendario

- Da `12/08` a `Mer 12 Agosto` (giorno abbreviato, numero, mese in italiano).
- L'anno nel footer cambia a seconda del periodo visualizzato in quel momento, diventando a doppia numerazione quando necessario.

## 5. Limite umore

Massimo 7 misurazioni per giorno: raggiunto il limite il selettore si disabilita con messaggio breve.

## 6. Nuova scala emoji

😭 ☹️ 😐 🙂 😊 😄 😍 (livelli 1→7), usata in tutta l'app.

## 7. Selettore umore a batteria

Il popup usa la batteria verticale dello screenshot: 7 celle sovrapposte con gradiente rosso→giallo→verde→turchese chiaro, celle non selezionate grigie, l'emoji del livello scelto mostrata nella cella più alta attiva. Tocco su una cella = registrazione di quel livello.

## 8. Homepage

La pagina di inserimento della giornata diventa la home dell'app (destinazione dopo il login e target della X), il Calendario diventa una pagina secondaria raggiungibile dall'icona calendario.

## 9. Riepilogo umore in home

Nuovo stile secondo lo screenshot: a sinistra faccina grande + mini batteria orizzontale colorata con etichetta "livello medio", con gradazione con gradiente rosso→giallo→verde→turchese chiaro; a destra pannello con la sequenza delle faccine della giornata ed etichetta "andamento dell'umore della giornata".

## 10. Righe del calendario

- Data con font piccolo su due righe ("Mer 12" / "Agosto"), giorno corrente in evidenza.
- Pallini delle attività distribuiti su tutta la larghezza disponibile, più grandi e ordinati in base all'ordine delle attività.
- A destra mini batteria (monocromatica a seconda del livello di umore medio, seguendo la stessa gradiazione a 7 livelli) + faccina.
- L'ordine verticale dei giorni resta dal più recente verso il basso come ora.

## Note tecniche

- `src/lib/happitune/mood.ts`: nuova scala emoji, `formatCalendarDate`, helper per l'ordinamento cromatico.
- `src/lib/happitune/csv.ts`: nuovo parser/serializer con intestazioni emoji + fallback legacy.
- `src/components/happitune/MoodBattery.tsx`: variante verticale a gradiente + variante mini orizzontale.
- `src/components/happitune/MoodModule.tsx`: nuovo layout riepilogo, limite 7 registrazioni.
- `src/components/happitune/ChartsPage.tsx`: finestre mobili da 14 giorni ancorate a ieri, etichetta anno doppia.
- Rotte: home come pagina di inserimento, `/calendario` e `/grafici` secondarie con navigazione uniforme.