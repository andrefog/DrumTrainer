# DrumMaster catalog setup

Shared D1 and R2 for Preview and Production of the Pages project `drumtrainer`. Automated tests and local dev use Wrangler’s local D1 and R2, never production data.

Cloudflare Free/Pro caps a Pages Function request body at **100 MB**. A single multipart upload is limited to 32 MB in the app. Larger `.zip` / `.sng` files use the admin chunked upload (`/api/admin/uploads`) so stem packs can pass that edge limit.

## Current state

- D1 `drumtrainer-catalog` is created, migrated, and bound as `DRUM_DB` on Preview and Production.
- Private bucket `drumtrainer-custom-charts` exists and is bound as `CUSTOM_CHARTS_BUCKET` on Preview and Production.
- `wrangler.toml` binds both `DRUM_DB` and `CUSTOM_CHARTS_BUCKET`.
- `DRUMMASTER_ADMIN_TOKEN` is set as a Pages secret on Preview and Production.
- Catalog search, song lookup, chart requests, fulfilled-request status, chart upload, and chart download use those shared bindings.
- Song lookup tries the iTunes Search API first. Apple currently rate-limits that API, and the Apple Music catalog API, on Cloudflare Worker egress (`HTTP 429`), so the Pages Function falls back to the public Apple Music search page and still returns `itunes:<trackId>` hits. The browser iTunes fallback stays in place if every Worker lookup fails.

Do **not** enable a paid R2 plan from this repo, and do not add a card from automation.

## 1. D1

```bash
npx wrangler d1 create drumtrainer-catalog
npx wrangler d1 migrations apply drumtrainer-catalog --remote
npx wrangler d1 migrations apply DRUM_DB --local
```

`wrangler.toml` binds `DRUM_DB` to database `drumtrainer-catalog`.

## 2. Private R2 bucket

The shared bucket is `drumtrainer-custom-charts`. Do **not** attach a public `r2.dev` URL or a custom public domain. Downloads go through `GET /api/catalog/:id/file`.

```bash
npx wrangler r2 bucket create drumtrainer-custom-charts
```

`wrangler.toml` binding:

```toml
[[r2_buckets]]
binding = "CUSTOM_CHARTS_BUCKET"
bucket_name = "drumtrainer-custom-charts"
```

## 3. Pages bindings (Preview and Production)

Dashboard: Workers & Pages → drumtrainer → Settings → Bindings.

- D1: variable `DRUM_DB` → `drumtrainer-catalog`
- R2: variable `CUSTOM_CHARTS_BUCKET` → `drumtrainer-custom-charts`

Apply the same pair on **Preview** and **Production**. `wrangler.toml` is the source of truth for Pages; keep the file and the dashboard in sync.

## 4. Secrets

Set these as encrypted Pages secrets on Preview and Production. Never commit the values.

```bash
npx wrangler pages secret put DRUMMASTER_ADMIN_TOKEN --project-name drumtrainer
```

Optional email (skip if unused; missing values are ignored):

```bash
npx wrangler pages secret put RESEND_API_KEY --project-name drumtrainer
npx wrangler pages secret put DRUMMASTER_EMAIL --project-name drumtrainer
```

Local secrets go in `.dev.vars` (gitignored):

```
DRUMMASTER_ADMIN_TOKEN=replace-locally
```

## 5. Local Functions

```bash
npx wrangler d1 migrations apply DRUM_DB --local
npm run build
npx wrangler pages dev dist --d1 DRUM_DB --r2 CUSTOM_CHARTS_BUCKET
```

Admin panel: `?admin=drummaster`. The token stays in `sessionStorage` only.
