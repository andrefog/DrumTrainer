# DrumMaster catalog setup

Shared D1 for Preview and Production of the Pages project `drumtrainer`. Automated tests and local dev use Wrangler’s local D1, never production data.

Cloudflare Free/Pro caps a Pages Function request body at **100 MB**. A single multipart upload is limited to 32 MB in the app. Larger `.zip` / `.sng` files use the admin chunked upload (`/api/admin/uploads`) so stem packs can pass that edge limit.

## Current state

- D1 `drumtrainer-catalog` is created, migrated, and bound as `DRUM_DB`.
- Catalog search, iTunes lookup, chart requests, and fulfilled-request status work with D1 only.
- R2 is still disabled on the Cloudflare account, so private bucket `drumtrainer-custom-charts` does not exist.
- `wrangler.toml` currently binds D1 only. A missing R2 bucket would block the whole Pages deploy, including search.
- Chart upload and download return `storage_unavailable` until R2 is enabled and the binding is restored.

Do **not** enable a paid R2 plan from this repo, and do not add a card from automation.

## 1. D1

```bash
npx wrangler d1 create drumtrainer-catalog
npx wrangler d1 migrations apply drumtrainer-catalog --remote
npx wrangler d1 migrations apply DRUM_DB --local
```

`wrangler.toml` binds `DRUM_DB` to database `drumtrainer-catalog`.

## 2. Private R2 bucket (André)

R2 must be enabled on the Cloudflare account first. If the dashboard asks for a payment method, stop and enable R2 there.

```bash
npx wrangler r2 bucket create drumtrainer-custom-charts
```

Do **not** attach a public `r2.dev` URL or a custom public domain. Downloads go through `GET /api/catalog/:id/file`.

Then restore the binding in `wrangler.toml`:

```toml
[[r2_buckets]]
binding = "CUSTOM_CHARTS_BUCKET"
bucket_name = "drumtrainer-custom-charts"
```

Binding name: `CUSTOM_CHARTS_BUCKET`. After that commit lands, Pages can publish Functions with chart upload and download.

## 3. Pages bindings (Preview and Production)

Dashboard: Workers & Pages → drumtrainer → Settings → Bindings.

- D1: variable `DRUM_DB` → `drumtrainer-catalog`
- R2, only after the bucket exists: variable `CUSTOM_CHARTS_BUCKET` → `drumtrainer-custom-charts`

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
npx wrangler pages dev dist --d1 DRUM_DB
```

After the R2 binding is restored:

```bash
npx wrangler pages dev dist --d1 DRUM_DB --r2 CUSTOM_CHARTS_BUCKET
```

Admin panel: `?admin=drummaster`. The token stays in `sessionStorage` only.
