# Apertura offline garantita

Sì, si può. I dati sono già salvati solo sul dispositivo (memoria locale del browser), quindi ogni modifica fatta offline resta salvata anche senza connessione. Quello che manca è la garanzia di **aprire** l'app da zero senza rete: oggi il service worker prova prima la rete e, se non trova nulla in cache, la pagina può non caricarsi al primo avvio offline.

## Cosa cambia

1. **Guscio dell'app sempre disponibile**
   L'app (pagina di partenza, script, stili, icone, font) viene salvata in cache al primo avvio online, così l'apertura offline funziona anche riavviando il telefono o l'app installata.

2. **Ripiego automatico quando manca la rete**
   Se una schermata (Oggi, Calendario, Grafici, Giorno) viene aperta senza connessione, viene servita la versione in cache invece di un errore. Le pagine restano navigabili tra loro.

3. **Pagina condivisa esclusa**
   Il link ospite `/v/<token>` continua a richiedere internet: se aperto offline mostra un messaggio chiaro invece di una pagina bianca.

4. **Nessuna perdita di dati**
   Le modifiche offline (attività, spunte, umore, note) restano nella memoria locale e sono già lì al rientro online. Nessuna sincronizzazione richiesta.

5. **Indicatore stato offline (piccolo)**
   Una scritta discreta segnala quando si è senza rete, così è chiaro che condivisione ed esportazione online non sono disponibili in quel momento.

## Dettagli tecnici

- `vite.config.ts`: aggiungere al blocco `workbox` il precache del guscio (`globPatterns` per JS/CSS/HTML/icone/manifest) e `navigateFallback: "/oggi"` con `navigateFallbackDenylist` esteso a `/v/`, mantenendo `NetworkFirst` per le navigazioni e `CacheFirst` per gli asset con hash.
- Le rotte `_app` sono già `ssr: false`, quindi l'HTML in cache è sufficiente per il boot offline; nessun dato lato server è richiesto.
- `src/lib/happitune/pwa.ts` resta invariato nelle protezioni (nessuna registrazione in anteprima/dev).
- Nuovo piccolo hook `useOnline` per l'indicatore e per il messaggio nella rotta `v.$token.tsx`.
- Nota: l'uso offline è verificabile solo nell'app pubblicata/installata, non nell'anteprima dell'editor.
