# Clicks by country

Counts clicks by country in the Epic, Steam and GOG newsletters, as totals per email. See the top of `index.mjs`.

The dashboard is at `/admin`, with the user name `admin` and the `ADMIN_PASSWORD` in `.env`. Open it with
`npm run clicks`. It's updated every hour. `/admin/epic`, `/admin/steam` and `/admin/gog` show one newsletter.
Each website's own `/admin` page only forwards there: GitHub Pages can't ask for a password.

## Setup (once, from this folder)

1. `npx wrangler d1 create efgm-clicks`, then put the ID it prints in `wrangler.toml`.
2. `npx wrangler d1 execute efgm-clicks --remote --file schema.sql`
3. `npx wrangler deploy`
4. Make a key with `openssl rand -hex 32`, and give it to the Worker: `npx wrangler secret put CLICKS_KEY`
   Do the same for `ADMIN_PASSWORD` (another random key), `MJ_APIKEY_PUBLIC` and `MJ_APIKEY_PRIVATE` (from `.env`).
5. Add to the `.env` in the folder above (never commit it):
   ```
   CLICKS_URL=https://efgm-clicks.YOUR-SUBDOMAIN.workers.dev
   CLICKS_KEY=the key
   ADMIN_PASSWORD=the password
   ```
6. Publish the privacy policy change.
7. In Mailjet > Account settings > Event notifications (webhooks), set only the **click** event to
   `https://efgm-clicks.YOUR-SUBDOMAIN.workers.dev/mailjet/THE-KEY`.

Then click an Epic link in a sent newsletter and run `node email-v2/click-countries.js` from the repo root.

To stop counting, remove the address in Mailjet. The emails and their links are not affected.
