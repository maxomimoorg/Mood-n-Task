# Desktop più grande, pulsanti attività a contorno, rebranding "Mood & Task"

## 1. Desktop: ingrandimento globale

Da `md:` in su tutti gli elementi dell'app (non solo la home) diventano nettamente più grandi: titoli, testi, icone di navigazione, pulsanti, moduli umore, calendario e controlli dei grafici. L'aumento è più marcato di quello attuale (icone da 5 a 6-7 unità, padding maggiorati, testo base più grande).

Nella home resta valida la logica di compressione: con più di 6 attività le righe si accorciano — ora anche su desktop, dove la versione compatta è comunque più grande della mobile normale.

## 2. Nuovo stile dei pulsanti attività

- Il cerchio dell'emoji diventa un anello (bordo) vuoto, senza riempimento.
- L'emoji è ancora più grande ma senza impattare sulla misura del pulsante.
- Attività svolta: anello, nome, icone nota/opzioni e bordo dell'intera riga assumono il colore dell'attività.
- Attività non svolta: anello e nome restano in grigio ma con un leggero accenno del colore dell'attività (tinta desaturata/traslucida), così ogni attività resta riconoscibile anche da non svolta.

## 3. SEO e branding

- Nome app: "Mood & Task" per il titolo della scheda del browser ma assente nelle schermate dell'app, ma presente nel popup delle opzioni.
- Descrizioni brevi e generiche (poche parole), non dettagliate.
- Nuova icona app: cuore rosso su sfondo arancio con spunta fucsia/viola all'interno, usata come favicon e icona.

## 4. Info app nelle opzioni

- Aggiunta di testo piccolo e grigio nella parte bassa del popup delle opzioni con scritto "Mood & Task è un'opera di Max Omimo" e "Quest’opera è distribuita con licenza Creative Commons Attribuzione-NonCommercial-CondividiAlloStessoModo 4.0 Internazionale. Per vedere una copia di questa licenza, visita ***[https://creativecommons.org/licenses/by-nc-sa/4.0/deed.it](https://creativecommons.org/licenses/by-nc-sa/4.0/deed.it)***. L’utilizzo di quest’opera deve essere in conformità con i termini della licenza, che includono l’obbligo di fornire attribuzione al titolare del copyright originale, di non utilizzare l’opera a scopo commerciale e di distribuire le eventuali modifiche all’opera originale sotto la stessa licenza." con l'icona di CC-by-nc-sa.
- Un link color fucsia sotto questa scritta a maxomimo.org.

## Dettagli tecnici

- `ActivityRow.tsx`: anello via `border-2` + `borderColor`, riempimento trasparente; colore applicato a nome, icone e `border` del `<li>`; da non svolta usa `color-mix(in oklab, colore 35%, var(--color-muted-foreground))` per il testo e una versione al 40% per l'anello. Scale `md:` più grandi (es. anello `md:h-14 md:w-14`, testo `md:text-xl`, icone `md:h-6 md:w-6`), con variante `compact` anche su desktop.
- `DayView.tsx`, `MoodModule.tsx`, `ChartsPage.tsx`, `calendario.tsx`, `auth.tsx`, `index.tsx`: classi responsive `md:` maggiorate per testo, icone e padding; contenitore home `md:max-w-4xl`.
- Head metadata: aggiornare `__root.tsx` e ogni route con titoli tipo "Oggi — Mood & Task" e descrizioni brevi.
- Icona: generare `public/favicon.ico`/PNG (cuore rosso, sfondo arancio, spunta fucsia) e collegarla nel `links` di `__root.tsx`.

Nessuna modifica a dati, query o backend.