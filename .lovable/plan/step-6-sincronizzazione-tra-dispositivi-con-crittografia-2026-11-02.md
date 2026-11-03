# Step 6 — Sincronizzazione tra dispositivi con crittografia

## Cosa otterrai
Potrai usare Mood & Task su telefono e computer insieme: quello che segni su uno compare sull'altro. I dati restano sempre anche sul dispositivo (l'app continua a funzionare offline) e vengono inviati al server **già cifrati**: il server conserva solo dati illeggibili, nemmeno chi gestisce il servizio può leggerli.

## Come funzionerà per te
1. Nelle opzioni compare una nuova sezione **"Sincronizzazione"**.
2. Sul primo dispositivo premi **"Attiva sincronizzazione"**: l'app crea un **codice segreto** (es. `K7QF-2M9X-...`) e lo mostra anche come **QR code**.
3. Sul secondo dispositivo premi **"Collega a un dispositivo esistente"** e inserisci il codice (o inquadri il QR). I dati dei due dispositivi vengono **uniti**, non sovrascritti.
4. Da lì in poi la sincronizzazione è automatica: pochi secondi dopo ogni modifica, all'apertura dell'app e quando torna internet. Un'indicazione mostra "Sincronizzato alle 12:47" / "In attesa di connessione".
5. **"Disattiva"** sul dispositivo: smette di sincronizzare (i dati locali restano). **"Elimina dal server"**: cancella la copia cifrata.

Importante: **il codice è l'unica chiave**. Se lo perdi e perdi tutti i dispositivi, i dati sul server non sono recuperabili (è il prezzo della privacy totale). L'app ti inviterà a salvarlo e il backup CSV resta disponibile.

## Come gestisco i conflitti
Ogni elemento (attività, spunta di un giorno, umore, nota) ricorda **quando** è stato modificato l'ultima volta. Se lo stesso elemento cambia su due dispositivi, vince la modifica più recente; elementi diversi si uniscono sempre senza perdite. Le cancellazioni vengono ricordate, così un elemento eliminato non "resuscita" dall'altro dispositivo.

Scelta consapevole rispetto al documento: il documento cita Yjs/Automerge (CRDT). Per dati come i tuoi (spunte, umori, note brevi) l'unione "per elemento, vince il più recente" dà lo stesso risultato pratico, è molto più leggera e facile da capire e testare. L'unico caso diverso: se modifichi **la stessa nota** su due dispositivi offline nello stesso momento, resta la versione più recente invece di fondere il testo.

## Dettagli tecnici
- **Server:** nuova Cloudflare Pages Function `functions/api/sync.js` sullo stesso Workers KV della condivisione (nessun Lovable Cloud, coerente con la regola "app locale"). Conserva per ogni `syncId` un unico blob cifrato + numero di versione. `GET` legge; `PUT` scrive solo se la versione non è cambiata nel frattempo (altrimenti 409 → il client rilegge, unisce, riprova). Accesso autorizzato da un `authKey` derivato dal codice (il server ne salva solo l'hash). Limite dimensione 2 MiB, controllo origine come in `share.js`.
- **Crittografia (Web Crypto, nessuna libreria):** dal codice segreto (128 bit casuali) si derivano con HKDF tre valori: `syncId`, `authKey`, chiave AES-GCM 256. Payload cifrato con IV casuale a ogni scrittura.
- **Dati locali:** schema Dexie v2 con campo `updatedAt` su ogni riga e tabella `tombstones` per le cancellazioni; migrazione automatica delle righe esistenti.
- **Logica pura** in `src/lib/happitune/sync-merge.ts` (unione) e `sync-crypto.ts` (derivazione/cifratura), senza React; orchestrazione in `src/lib/happitune/sync.ts`, hook `useAutoSync` simile a quello della condivisione; UI in `SyncSection.tsx`.
- **Test Vitest:** unione con conflitti (vince il più recente), cancellazioni che non ritornano, unione idempotente, cifratura/decifratura e codice errato rifiutato.
- **Verifica:** test automatici + prova con wrangler in locale con due browser separati (dispositivo A e B), anche con uno offline che poi si riconnette. In anteprima Lovable la sincronizzazione non funziona (come la condivisione): serve l'app pubblicata su Cloudflare, con lo stesso binding `SHARES_KV`.
- Regola aggiunta ad `AGENTS.md` sulla sincronizzazione cifrata.
