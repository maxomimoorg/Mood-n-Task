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
- All mood presentation colors go through `moodColor`, backed by `scaleColor`; battery segment counts are rounded independently. Why: one shared interpolation path prevents decimal colors from diverging between views.
- User data is local-first in IndexedDB via Dexie (`src/lib/happitune/store.ts`), loaded into an in-memory cache by `initDb()` before reads; writes persist only changed rows in one transaction. Why: no 5 MB localStorage limit, no UI-blocking JSON writes.
- Pure domain logic (CSV parsing/import, calendar, charts math) lives in `src/lib/happitune/*.ts` without React; components only render. Why: testable with Vitest (`src/test/happitune.test.ts`).
- CSV parsing must stay RFC 4180 compliant (`parseCsvRecords`); notes may contain newlines. Why: backups must round-trip.
- No Supabase/Cloud: share/sync handlers live in `functions/api/*.js` (Workers KV) and are also served via `src/routes/api/*.ts`, because Cloudflare Pages ignores `functions/` when Nitro emits `_worker.js`; the PWA `outDir` follows CF_PAGES (`dist` on Pages, `dist/client` elsewhere). Why: the app is fully local by design and the deployed layout differs from the sandbox.
- Long lists (calendar) are virtualized with `@tanstack/react-virtual`; never measure the DOM on scroll. Why: smooth scrolling with years of history.
- Multi-device sync (`functions/api/sync.js`, `src/lib/happitune/sync*.ts`) is end-to-end encrypted: keys are derived on-device from the user's sync code (HKDF → id, auth, AES-GCM); the server stores only ciphertext + version (optimistic concurrency). Conflicts resolve per row key, last-write-wins via `syncMeta` timestamps and tombstones stamped centrally in `writeDb`. Why: privacy and no lost/resurrected rows.
- App icons (`public/icon-*.png`, `favicon.png`) are also embedded in `src/lib/happitune/icons.generated.ts` and served by `src/routes/*[.]png.ts`; regenerate both when the logo changes. Why: the published Cloudflare build was missing the PNG files and Chrome refuses to install a PWA without its icons.
- Unsynced local edits are kept in a persistent Dexie `syncQueue` (key → t, base); on sync, a queued row whose remote time differs from `base` is a conflict resolved in `sync-conflicts.ts` (notes merged, edit beats delete, discarded versions archived in `syncConflicts`). Why: offline edits survive restarts and concurrent edits are never silently lost.
