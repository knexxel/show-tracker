# show-tracker

A personal TV show tracker with a diary, running as a Cloudflare Worker with D1 and TMDB.

- `src/worker.js`: the whole app
- `schema.sql`: database tables
- `wrangler.jsonc`: Cloudflare configuration

## Deploy

    npx wrangler d1 execute show-tracker --remote --file schema.sql
    npx wrangler deploy

Secrets are set in Cloudflare and are not stored here: `TMDB_KEY` and `TOTP_SECRET`.
