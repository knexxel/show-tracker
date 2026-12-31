# show-tracker

A personal TV show tracker with a diary, running as a Cloudflare Worker with D1 and TMDB.

- `src/index.js`: routing and the scheduled job
- `src/pages/`: home, show, search and login pages
- `src/edit.js`, `src/diary.js`: changes to the list and the diary
- `src/progress.js`: status rules; `src/schedule.js`: new episode check
- `src/list.js`, `src/tmdb.js`: stored list and TMDB calls
- `src/auth.js`, `src/security.js`, `src/http.js`: login, headers and requests
- `src/layout.js`, `src/ui.js`, `src/styles.js`, `src/client.js`: page frame, HTML helpers, CSS and browser scripts
- `schema.sql`: database tables
- `wrangler.jsonc`: Cloudflare configuration

## Deploy

Pushing to `main` deploys automatically. To do it by hand:

    npx wrangler d1 execute show-tracker --remote --file schema.sql
    npx wrangler deploy

Secrets are set in Cloudflare and are not stored here: `TMDB_KEY` and `TOTP_SECRET`.
