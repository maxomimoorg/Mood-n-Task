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
- User data is local-first in IndexedDB via Dexie (`src/lib/happitune/store.ts`), loaded into an in-memory cache by `initDb()` before reads; writes persist only changed rows in one transaction. Why: no 5 MB localStorage limit, no UI-blocking JSON writes.
- Pure domain logic (CSV parsing/import, calendar, charts math) lives in `src/lib/happitune/*.ts` without React; components only render. Why: testable with Vitest (`src/test/happitune.test.ts`).
- CSV parsing must stay RFC 4180 compliant (`parseCsvRecords`); notes may contain newlines. Why: backups must round-trip.
- No Supabase/Cloud: sharing uses the Cloudflare Pages Function `functions/api/share.js` (Workers KV). Why: the app is fully local by design.
- Long lists (calendar) are virtualized with `@tanstack/react-virtual`; never measure the DOM on scroll. Why: smooth scrolling with years of history.
- Multi-device sync (`functions/api/sync.js`, `src/lib/happitune/sync*.ts`) is end-to-end encrypted: keys are derived on-device from the user's sync code (HKDF → id, auth, AES-GCM); the server stores only ciphertext + version (optimistic concurrency). Conflicts resolve per row key, last-write-wins via `syncMeta` timestamps and tombstones stamped centrally in `writeDb`. Why: privacy and no lost/resurrected rows.
