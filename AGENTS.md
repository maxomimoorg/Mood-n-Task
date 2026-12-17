<!-- LOVABLE:BEGIN -->
> [!IMPORTANT]
> This project is connected to [Lovable](https://lovable.dev). Avoid rewriting
> published git history — force pushing, or rebasing/amending/squashing commits
> that are already pushed — as it rewrites history on Lovable's side and the
> user will likely lose their project history.
>
> Commits you push to the connected branch sync back to Lovable and show up in
> the editor, so keep the branch in a working state.
<!-- LOVABLE:END -->

## Architecture rules
- Mood is stored as a 0–100 percentage; all mood colors go through `moodColor`/`scaleColor` (stops in `MOOD_STOPS`), emoji via `moodEmoji`, battery cells via `batteryCells`; old 1–7 levels are converted once per device in `migrateMoodScale` (flag `MOOD_SCALE_KEY`) and on CSV import of `X/7` files. Why: one shared path keeps every view consistent and removes old/new scale ambiguity.
- Every meaningful change is logged in `CHANGELOG.md` (newest first). Why: the user wants a lasting history of what was done.
- User data is local-first in IndexedDB via Dexie (`src/lib/happitune/store.ts`), loaded into an in-memory cache by `initDb()` before reads; writes persist only changed rows in one transaction. Why: no 5 MB localStorage limit, no UI-blocking JSON writes.
- Pure domain logic (CSV parsing/import, calendar, charts math) lives in `src/lib/happitune/*.ts` without React; components only render. Why: testable with Vitest (`src/test/happitune.test.ts`).
- CSV parsing must stay RFC 4180 compliant (`parseCsvRecords`); notes may contain newlines. Why: backups must round-trip.
- No Supabase/Cloud: share/sync handlers live in `functions/api/*.js` (Workers KV) and are also served via `src/routes/api/*.ts`, because Cloudflare Pages ignores `functions/` when Nitro emits `_worker.js`; the PWA `outDir` follows CF_PAGES (`dist` on Pages, `dist/client` elsewhere). Why: the app is fully local by design and the deployed layout differs from the sandbox.
- Long lists (calendar) are virtualized with `@tanstack/react-virtual`; never measure the DOM on scroll. Why: smooth scrolling with years of history.
- Multi-device sync (`functions/api/sync.js`, `src/lib/happitune/sync*.ts`) is end-to-end encrypted: keys are derived on-device from the user's sync code (HKDF → id, auth, AES-GCM); the server stores only ciphertext + version (optimistic concurrency). Conflicts resolve per row key, last-write-wins via `syncMeta` timestamps and tombstones stamped centrally in `writeDb`. Why: privacy and no lost/resurrected rows.
- App icons (`public/icon-*.png`, `favicon.png`) are also embedded in `src/lib/happitune/icons.generated.ts` and served by `src/routes/*[.]png.ts`; regenerate both when the logo changes. Why: the published Cloudflare build was missing the PNG files and Chrome refuses to install a PWA without its icons.
- Unsynced local edits are kept in a persistent Dexie `syncQueue` (key → t, base); on sync, a queued row whose remote time differs from `base` is a conflict resolved in `sync-conflicts.ts` (notes merged, edit beats delete, discarded versions archived in `syncConflicts`). Why: offline edits survive restarts and concurrent edits are never silently lost.
- `initDb()` never treats a failed read as a first launch: reads retry (300 ms, 1 s, 8 s open timeout), then `storageStatus` becomes `failed`/`unavailable`/`closed` and `writeDb`, `applySyncedState`, `ackSyncQueue`, `archiveConflicts` and `runSync` refuse to write. Why: an empty in-memory cache must never overwrite real rows locally or on the sync server (pattern from QuestionAR `loadState`).
- The UI goes read-only (`SessionProvider readOnly`) with `StorageBanner` whenever storage is not `ready`. Why: users must see that edits are paused instead of losing them silently.
- Dexie `versionchange` closes the connection and sets status `closed`. Why: another tab upgrading the schema must not stay blocked, and this tab's cache may be stale.
- Diagnostics (`src/lib/diagnostics/`) open with 5 quick taps on the Today title; write probes use the throw-away `moodtask-diagnostics` DB and the report holds only normalized codes and counts (`redact.ts`). Why: offline support without ever exporting user data.
- The optional Pokémon collection lives under `src/features/pokemon/`: release files are installed on demand into Cache API/localStorage, reward logic stays pure and tested, and images use `CachedAssetImage` because preview does not register the service worker. Why: the core local-first app must remain independent from the module while rewards and offline icons behave consistently.
- Pokédex filters: component state only; region headers count the filtered subset. Why: clean reopen, honest counts.
- The Pokédex is a page (`/collezione`), opened from the bistable icon next to "Nuova attività" (`pokedex-frame-off.png`) and closed from the header icon (`pokedex-frame-on.png`); rarity/type labels and colors live in `src/features/pokemon/labels.ts`. Why: the user wants a dedicated tab, not a popup, with one source for Italian names and official type colors.
- Pokémon inventory classification and sphere naming are centralized in catalog.ts; collectionGrid selects visible entries and density, while reward selection uses two weighted pools and stores all non-sphere items together. Why: collection, inventory and activity rewards must share classification without discarding legacy counts.
- XP shop prices are linearly interpolated over the sellable catalog (`shopQuote` in shop.ts, 9–666 XP); the Egg and cartridges are never sold (`isShopEntry`). Why: stable, bounded prices and the Egg is a Pokémon.
- Every rule in this file states a "Why:". Why: agents must understand a constraint before changing it.

- Pokémon favorites persist with collection state; regional grouping and favorite-first ordering stay in grid.ts, and canonical-form maps are built once per catalog. Why: all collection views share ordering and avoid repeated linear lookups.
- Ball affinity math follows the pkmn source in ballAffinity.ts; the same contributor map weights activity draws and decrements one of each contributing ball, including duplicates. Why: the consumed balls must be exactly those contributing to the catch.
- CaptureNotification queues activity rewards in DayView and coordinates both notices with one dismissal timer; CachedAssetImage deduplicates static frames and clears its memory cache on module removal. Why: rapid rewards remain visible without repeated image decoding or residual downloaded graphics.
- Confirmation overlays render above ordinary dialogs. Why: confirmations opened inside Settings must remain visible and clickable.
- Tier share / (N + K) via `DROP_TIER_SATURATION`. Why: few uncommons must not outweigh commons.
