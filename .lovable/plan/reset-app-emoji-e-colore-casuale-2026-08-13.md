# Reset app, emoji e colore casuale

## 1. Reset completo dell'app

Nuovo pulsante "Azzera tutti i dati" in Impostazioni, in una sezione a rischio (testo rosso) con conferma in due passaggi (click → "Confermi?").
Cancella per l'utente corrente: misurazioni umore, attività del giorno, note del giorno e le attività stesse. Dopo il reset l'app resta vuota (nessuna attività ricreata) e si torna alla home.

## 2. Nessuna attività preimpostata

Rimozione del seeding automatico: i nuovi account partono con la lista attività vuota e un invito a creare la prima attività col pulsante +.  
La funzione di seeding sul database viene rimossa (migrazione da approvare).  
All'importazione possibilità di scegliere se sovrascrivere le attività oppure di aggiungerle all'elenco (se hanno un nome/emoji diverso).

## 3. Più emoji nella creazione/modifica attività

- Griglia a 7 colonne: 2 righe sempre visibili (14 emoji più appropriate per attività creative e salutari).
- Ulteriori 6 righe (42 emoji) in uno spazio a scomparsa con freccina su o giù.
- Elenco emoji ampliato a 56 voci, ordinato per pertinenza (abitudini, salute, sport, studio, casa, tempo libero, socialità).

## 4. Colore casuale davvero casuale

L'icona shuffle genera una tinta (hue) qualsiasi tra 0 e 360, mantenendo la stessa saturazione e luminosità della palette esistente (ricavate dai colori attuali), convertita in HEX. Il colore generato resta compatibile con la selezione e viene mostrato come selezionato nel picker.

## Dettagli tecnici

- `src/lib/happitune/colors.ts`: `EMOJI_CHOICES` ampliato + `EMOJI_VISIBLE_COUNT = 14`; `randomColor()` riscritto con conversione HSL→HEX (S/L fissi, H casuale).
- `src/components/happitune/ActivityEditor.tsx`: sezione emoji con stato `showAllEmoji` e griglia collassabile.
- `src/components/happitune/ColorPicker.tsx`: mostra il colore corrente anche se fuori palette (anello di selezione su swatch dedicato).
- `src/lib/happitune/data.ts`: `deleteAllUserData()` estesa a `day_notes` e `activities` (nuova `resetAllUserData()` usata dal reset; l'import CSV continua a cancellare solo i dati giornalieri prima di ricostruire); rimozione della chiamata `rpc("seed_default_activities")` da `activitiesQuery`.
- `src/components/happitune/SettingsDialog.tsx`: sezione "Zona pericolosa" con conferma e invalidazione delle query.
- `src/components/happitune/DayView.tsx`: stato vuoto quando non ci sono attività.
- Migrazione: `DROP FUNCTION public.seed_default_activities();`