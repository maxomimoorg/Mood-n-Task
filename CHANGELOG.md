# Registro delle modifiche

Le voci più recenti sono in alto. Ogni modifica importante all'app va aggiunta qui.

## 2026-12-17 — Stati della bacheca medaglie e backup unico con collezione
- **Bacheca medaglie**: i membri delle squadre mostrano tre stati come nel Pokédex: posseduto a colori pieni, ottenibile ma mancante semitrasparente, bloccato in silhouette scura con primo fotogramma.
- **Portamedaglie**: usandolo, le squadre già complete ricevono subito medaglia, Sacchetto e notifica; l'apertura della bacheca resta come controllo di sicurezza senza doppi premi.
- **Backup CSV unico**: l'esportazione include la collezione Pokémon in una sezione finale `--- Pokemon Collection ---`; l'anteprima di import mostra Pokémon, sfere e medaglie del file.
- **Ripristino**: "Sovrascrivi" sostituisce la collezione, "Aggiungi" tiene il massimo posseduto e XP più alti e unisce preferiti, bacheche e medaglie; i vecchi backup senza sezione Pokémon non toccano la collezione.

## 2026-12-17 — Bacheche medaglie regionali, premi Sacchetto e filtro preferiti
- **Bacheche regionali**: 68 medaglie distribuite su 8 generazioni (Kanto, Johto, Hoenn, Sinnoh, Unima, Kalos, Galar, Paldea) con squadre canoniche da 6 Pokémon rigorosamente nativi della rispettiva generazione.
- **Sblocco con Portamedaglie**: consumo di 1 Portamedaglie per attivare la bacheca della regione corrispondente alla cartuccia attiva. Icona bistabile nell'intestazione della Collezione con stato acceso/spento.
- **Premi medaglia idempotenti**: completando i 6 Pokémon di una squadra si riceve 1 Sacchetto. Il premio viene assegnato retroattivamente all'apertura o contestualmente alla cattura del sesto Pokémon da attività, senza duplicazioni.
- **Bacheca a 7 colonne**: layout compatto con icona medaglia e 6 sprite; tap per aprire la scheda di dettaglio.
- **Filtro preferiti globale**: icona cuore pixel-art nell'header dei filtri, operante in AND e applicabile a tutte e quattro le schede (Pokémon, Sfere, Oggetti, Cartucce).

## 2026-12-12 — Fattore K, nuova notifica, Pikachu segreti ed evoluzioni con pietra
- Estrazione: peso singolo = quota tier / (N + K), con K common 0, uncommon 20, rare 12, ultra-rare 5, legendary 3, mythical 2; pool unico condiviso fra tutte le tipologie.
- Notifica di ottenimento: 5 s, centrata, bordo del colore di rarità, sprite grande centrato sopra su disco scuro sfocato senza bordo; righe Pokémon: nome + XP / tipi, gen, stadio, linea completata / sfere consumate.
- Le 8 forme di Pikachu col berretto sono segrete come Uovo e MissingNo.
- Nuove evoluzioni con pietra: Espeon (Pietra Solare), Umbreon (Pietra Lunare), Sylveon (Pietrabrillo), Gengar e Trevenant (Pietranotte), Solgaleo (Pietra Solare), Lunala (Pietra Lunare); i prezzi delle pietre si ricalcolano di conseguenza.

## 2026-12-11 — Rifiniture filtri, volo Pokédex e cartucce
- **Volo Pokédex**: l'animazione FLIP (320 ms) non viene più interrotta dal doppio montaggio di React; l'icona di arrivo riappare a fine volo insieme all'onda.
- **Filtri**: la pillola di un'opzione specifica prende sfondo e testo del badge; nessuna persistenza, i filtri ripartono vuoti a ogni apertura.
- **Conteggi regionali relativi**: con filtri o ricerca, ogni regione mostra posseduti/totale del sottoinsieme filtrato.
- **Toast cartuccia**: bordo nel colore della cartuccia inserita, neutro all'espulsione.
- **Filtri contestuali**: "Tipo" disattivato in Sfere/Oggetti, entrambi disattivati in Cartucce; la rarità e la ricerca filtrano anche sfere e oggetti.
- **Saldo XP** centrato nel riquadro.

## 2026-12-11 — Filtri Pokédex, animazione di volo e sintesi interfaccia
- **Filtri persistenti**: due pillole bianche ("Rarità" e "Tipo") aprono menu a tendina a tema scuro per filtrare la griglia; la selezione si conserva tra le sessioni in `localStorage`.
- **Layout testata Pokédex**: saldo XP a sinistra (allargato per numeri a 4+ cifre) e selettore cartuccia a destra; switch "Mostra non ottenuti" allineato sulla stessa riga.
- **Animazione di volo Pokédex**: aprendo la collezione da "Umore e attività", l'icona compie uno spostamento lineare continuo fino all'header, seguito da uno sfarfallio di accensione di 1,5 secondi senza bloccare l'interazione.
- **Onboarding e tutorial sintetici**: mini-tutorial iniziale ridisegnato a tre schede compatte (Attività, Cartucce, Evoluzioni); starter di Kanto estesi a Pikachu ed Eevee.
- **Lightbox compatti**: rimosse istruzioni superflue, note di duplicati ed evoluzione ridotte a una riga e pannello del negozio compattato su riga orizzontale.
- **Test**: aggiunta suite `pokemon-filters.test.ts` per filtri, persistenza e griglie regionali (123 test complessivi superati).

## Modulo Pokémon — parità rarità, notifica in basso, avvio rapido
- Probabilità: ogni collezionabile ottenibile della stessa rarità ha lo stesso peso, a prescindere dalla tipologia.
- Shop: la Origin Ball è l'unica a 666 XP solo se presente nel catalogo; altrimenti il tetto è 666.
- Notifica di cattura: capsula in basso a sinistra, cerchio più grande in basso a destra; toast cartuccia scuro.
- Avvio di /oggi: fflate, Impostazioni, Diagnostica e notifica caricati a parte, con precaricamento in idle.
- Test aggiornati alla barra evolutiva (rimossi assignXp/refundXp/assignedXp).

## 2026-12-10 — Bilanciamento dicembre del modulo Pokémon
- Nuvola di cattura centrale per le ricompense da attività.
- Tre stati visivi nella griglia: ottenuti, ottenibili e bloccati; i bloccati sono desaturati e senza lucchetto.
- Bilanciamento dei drop con pool equilibrati per categoria e tier; probabilità mostrate fino a 4 decimali.
- Pokémon segreti mostrati come #000 e non estraibili normalmente.
- Uovo trattato come Pokémon Baby: sblocca i Baby e non è acquistabile né ha un prezzo.
- Collezionabili unici non cumulabili: un duplicato non si aggiunge e dà XP doppi.
- Lettera del Professore spostata negli Oggetti; cartucce su 3 colonne.
- Negozio XP: prezzi interpolati linearmente sul catalogo vendibile tra 9 e 666 XP, dal punteggio S = (base × moltiplicatore) / √(1 + target / 12).
- XP investiti vincolati alle evoluzioni sbloccate e consumati all'ottenimento.
- Ordine numerico naturale con preferiti in posizione originale; la ricerca nasconde le regioni senza risultati.

## 2026-12-09 — Notifiche coordinate, regioni e preferiti Pokémon
- Importato il sorgente autorevole di Mood-n-Task/beta, inclusi configurazioni, lockfile, `.lovable/`, `functions/` e `wrangler.toml`; main non modificato.
- Ricompense da attività: sprite in un cerchio centrale con animazione splash/pop e banner superiore con nome, rarità, duplicato e XP; chiusura coordinata dopo 3,5 secondi o tap, con coda per ricompense ravvicinate.
- Impostazioni Pokémon tra Condivisione e Zona pericolosa; disinstallazione solo dopo conferma, con progressi e preferiti conservati. Conferme visualizzate sopra il dialogo Impostazioni.
- Pulsante Pokédex senza bordo: altezza verificata identica a Nuova attività, 46 px mobile e 78 px desktop.
- Mostra non ottenuti: accordion Kanto–Paldea, regione attiva aperta, generazioni romane, ottenuti/totale e percentuale; densità calcolata sul catalogo regionale. Vista compatta unificata quando disattivo.
- Preferiti persistenti in CollectionState, cuore pixel-art nel solo lightbox e ordinamento per primi nella rispettiva griglia.
- Ombra Pokémon bloccati al 70%, lucchetto e fotogramma statico mantenuti; badge rarità e tipi ufficiali anche nelle statistiche.
- Affinità sfere adattate dal repository pkmn: contribuiscono al peso di estrazione e si consuma una unità di ciascuna sfera contribuente alla cattura, anche duplicata; sfere estranee e ricompense oggetto non consumano unità.
- Mappa canonica precalcolata per locksFor e stillCache condivisa per i frame statici.
- Suite Vitest aggiornata: preferiti (salvataggio, migrazione, ordinamento), consumo sfere, regioni e forme canoniche. Verificati nell’anteprima installazione reale, starter, preferiti dopo ricaricamento, statistiche, ricompensa e disinstallazione senza perdita di progressi; pubblicazione Cloudflare lasciata al flusso di esportazione dell’utente.

## 2026-12-09 — XP investibili, onboarding e nuova /collezione
- Saldo di XP liberi investibili (+1, +10, +100, con rimborso) sui Pokémon non posseduti; soglia per il 100% pari a (indice rarità + 1) × 100 XP; al 100% l'estrazione lo garantisce, altrimenti il peso cresce in proporzione.
- Alla cattura si consumano gli XP investiti, 1 Sfera (Poké Ball o la più numerosa), lo strumento evolutivo e, per gli starter, la Lettera del Professore.
- Benvenuto del Professore automatico con collezione vuota; slot Cartuccia attiva e saldo XP in cima a /collezione.
- Pokémon non ottenibili oscurati con lucchetto e sprite statico; pulsante Statistiche accanto alla ricerca; schede compatte su mobile.
- Nuovi test in `pokemon-xp.test.ts`, test delle ricompense aggiornati.

## 2026-12-09 — Segnale del Pokédex e schede informative
- L'icona del Pokédex sfarfalla come un'onda quadra: si accende al primo ingresso in Umore e attività dopo l'installazione e all'apertura del Pokédex, si spegne al ritorno su Umore e attività.
- Dopo una ricompensa l'icona si accende e continua a lampeggiare (1 s spenta, 0,3 s accesa) finché non si apre il Pokédex.
- Le info delle Sfere mostrano i Pokémon di cui favoriscono la cattura; gli strumenti evolutivi elencano le evoluzioni interessate; Lettera del Professore e Cartucce mostrano effetto, regione e Pokémon iniziali.
- Rimossi i pulsanti Collezione/Inventario: restano le quattro schede Pokémon, Sfere, Oggetti e Cartucce.
- Test allineati alla nomenclatura "Poké Sfera" e ai nuovi campi del catalogo strumenti.

## 2026-12-09 — Inventario completo e ricompense 50/50
- Collezionabili non ottenuti nascosti per impostazione iniziale; switch per mostrarli e colonne calcolate sul catalogo totale quando attivo.
- Inventario diviso in Pokémon, Sfere, Oggetti evolutivi e Cartucce, con la Lettera del Professore nelle Cartucce.
- Terminologia Sfere/Sfera anche nei nomi e nelle ricompense.
- Estrazione divisa al 50% tra Pokémon e tutti gli altri collezionabili, mantenendo i pesi del catalogo nei due gruppi; conservati i conteggi esistenti.

## 2026-12-09 — Pagina Collezione Pokémon, rarità e tipi
- Il Pokédex è ora una pagina a sé ("Collezione Pokémon") invece di un popup; si apre con l'icona Pokédex accanto a "+ Nuova attività" (circa 1/4 della riga, schermo spento) e si chiude con la stessa icona nell'intestazione (schermo acceso).
- La rarità è mostrata in italiano (Comune, Non comune, Rara, Ultra rara, Leggendaria, Mitica) in un'etichetta colorata e arrotondata.
- La lightbox mostra i tipi elementali con i nomi italiani ufficiali e i colori dei giochi Pokémon.
- Aggiunti i test in `pokemon-labels.test.ts`.

## 2026-12-09 — Linea evolutiva e sprite nitidi
- Gli sprite ingranditi di Pokémon e strumenti usano `image-rendering: pixelated` per restare nitidi in griglia e nella lightbox.
- La lightbox del Pokédex mostra la linea evolutiva con gli strumenti necessari; toccando uno stadio se ne aprono i dettagli.
- Le forme alternative (Mega, Gigamax e altre) sono raggruppate in una sezione a parte.
- Aggiunti i test in `pokemon-evolution.test.ts`.

## 2026-12-09 — Griglia Pokédex e lightbox
- Collezione e Inventario mostrano solo gli sprite, senza riquadri né etichette, in una griglia compatta che passa da 3 a 9 colonne in base a quanti elementi della scheda sono posseduti (`getGridColumns`).
- Toccando uno sprite si apre una lightbox scura con lo sprite grande e i dettagli (numero, nome, rarità, probabilità, quantità); si chiude al tocco successivo.
- Aggiunti i test su `getGridColumns`.

## 2026-12-09 — Modalità Collezione Pokémon
- Nuovo modulo opzionale scaricato on-demand dalla release GitHub v1.0.0 tramite endpoint locale anti-CORS, con verifica sha256, avanzamento e circa 2,7 MB di icone e cataloghi.
- Completando un'attività di oggi o di ieri si riceve un Pokémon o una Ball; ogni attività concede al massimo una ricompensa al giorno, anche se viene annullata e completata di nuovo.
- Nuovo pulsante Pokédex nella pagina del giorno: collezione ricercabile con 1.410 specie e forme, inventario con 38 Ball e icone disponibili anche nell'anteprima senza service worker.
- Corretto il listener incompleto del service worker; le icone del modulo vengono servite prioritariamente dalla cache `pkmn-assets-v1`.
- Aggiunti 6 test sulle regole delle ricompense; verificati installazione, ricompensa, assenza di duplicati, Pokédex e inventario nel browser.

## 2026-12-02
- Grafici: un solo asse a sinistra con interi (attività) e percentuali (umore); corretto il taglio dei giorni a sinistra quando l'umore è da solo.

## 2026-12-02 — Versione, grafici e note
- Numero di versione dell'app (`src/lib/version.ts`) mostrato nella Diagnostica e incluso nel report.
- Se nei grafici è visibile solo l'umore, le barre crescono verso l'alto (0–100%).
- Aprendo una nota il cursore si posiziona alla fine del testo.
- Grafico annuale: barre delle attività sfumate da azzurro/blu (minimo) a viola/rosa (massimo).

## 2026-12-02 — Avvio protetto dei dati e diagnostica
- Se i dati salvati non si possono leggere, l'app non riparte più "vuota": le modifiche e la sincronizzazione vengono sospese e compare un avviso con "Ricarica".
- Diagnostica nascosta: 5 tocchi rapidi sul titolo "Umore e attività" aprono i controlli dell'archivio e il download di un report senza dati personali.
- Regole per gli agenti aggiornate con motivazioni ("Why:").

## 2026-11-05 — Calendario più compatto
- Mese abbreviato a 3 lettere nell'intestazione dei giorni (es. «Nov»).
- Mini-batteria del calendario accorciata del 30%.
- Griglia delle attività allineata a colonne uguali; solo se le attività svolte quel giorno rischiano di sbordare le emoji si riducono di un punto.

## 2026-11-05 — Calendario: emoji complete e più respiro
- Le emoji delle attività non vengono più tagliate: niente più ritaglio della riga, rendering verticale completo e centrato.
- Più margine tra l'intestazione del giorno, la serie di segni e la batteria dell'umore.
- La dimensione delle emoji si calcola sullo spazio reale, con più spazio riservato a data, batteria ed emoji dell'umore.

## 2026-11-05 — Contrasto batterie e limite a nove
- Corpo neutro delle batterie scurito del 20%; celle vuote schiarite del 10%, senza cambiare i colori delle misurazioni e dei contorni estremi.
- Limite delle nuove registrazioni giornaliere ridotto da 10 a 9, con blocco dello slider e controllo anche al salvataggio.
- Le misurazioni storiche già presenti restano visibili e cancellabili, incluse eventuali decime registrazioni.

## 2026-11-05 — Rifiniture diario e batterie
- Pulsante umore con soltanto batteria ed emoji: etichetta rimossa su richiesta, per una visualizzazione più compatta su smartphone.
- Popup: misurazioni a sinistra e slider a destra; intestazioni sotto gli elementi, «MOOD DI OGGI» e «COME STO ADESSO». Percentuale mantenuta a sinistra del cursore.
- Diario esteso da 300 a 999 caratteri, con contatore aggiornato.
- Batterie con contorni neutri più chiari e celle spente uguali allo sfondo dell'app; ripristinati contorno e terminale colorati a 0% e 100% tramite la scala continua.

## 2026-11-05 — Correzioni UI umore
- Tolti bordi dai pulsanti e contorno colorato della batteria; tolto cerchio tratteggiato attorno alle emoji.
- Slider vuoto senza riempimento (non-valore), percentuale a sinistra, pillole senza "NX", testo a contrasto automatico.
- Batteria più morbida a celle a pillola; pulsante umore 2/5 e diario 3/5.

## 2026-11-05 — Umore in percentuale (0–100%)

- **Nuova scala**: l'umore si misura in percentuale (0–100%) invece che con 7 livelli.
- **10 emoji** a scaglioni del 10%: 💀 😭 ☹️ 😞 😐 🙂 😊 😄 🥰 😍 (😍 copre 90, 95 e 100%).
- **Colori continui** con punti fissi: 0% prugna `#4a0e24`, 10% rosso, 30% arancione, 50% giallo, 80% verde, 100% turchese. Anche le percentuali delle attività usano questa scala.
- **Pagina del giorno**: due pulsanti affiancati — umore (batteria a 5 tacche + badge tratteggiato con emoji) e diario (anteprima delle note + quaderno).
- **Popup "Diario di oggi"** dedicato solo alle note.
- **Popup misurazioni**: grande batteria verticale con cursore a scatti del 5%; la misurazione si registra al rilascio del dito/mouse. A riposo il cursore sta sulla media del giorno (o al 50% grigio con "-" se vuoto); con 10 misurazioni compare il lucchetto e il cursore si blocca.
- **Pila N1–N10**: fino a 10 misurazioni al giorno, colorate al valore esatto, ognuna con la X per eliminarla.
- **Batteria a 5 tacche** (20% ciascuna) nella pagina del giorno e nel calendario: a 0% tacche spente e contorno prugna, a 100% tutte accese e contorno turchese.
- **Grafici**: le barre dell'umore scendono sotto lo zero su un asse dedicato 0–100% (etichette positive), le attività restano sopra. Medie intere arrotondate (67,5% → 68%).
- **Migrazione dati una tantum**: all'avvio i vecchi livelli 1–7 diventano percentuali con `round((livello − 1) / 6 × 100)` (1→0%, 4→50%, 7→100%); il dispositivo lo ricorda e non la ripete. Le righe convertite vengono sincronizzate agli altri dispositivi.
- **Backup CSV**: l'export scrive la media come `😊 68%`; l'import accetta sia i nuovi file sia i vecchi con `X/7` (convertiti automaticamente).
- Limite noto: un dispositivo non ancora aggiornato mostra in modo errato i valori nuovi ricevuti con la sincronizzazione finché non viene aggiornato.

## Prima del 2026-11-05

- Media dell'umore con un decimale e colori interpolati in modo continuo.
- Nuovo logo dell'app (icone e favicon rigenerate).
