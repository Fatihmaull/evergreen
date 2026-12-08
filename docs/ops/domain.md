# Production domain: useevergreen.dev

On 2026-11-30 Fatih bought `useevergreen.dev` and made it the production domain.

## Hosts

| Host | Serves | Notes |
| --- | --- | --- |
| `useevergreen.dev` | Pages project `evergreen-stellar`, production branch `main` | `/api/*` goes to Worker `evergreen-api` through `functions/api/[[path]].ts`. There is no API subdomain (Fatih, 2026-11-30). |
| `preview.useevergreen.dev` | branch alias `preview` | `/api/*` goes to `evergreen-api-preview`. |
| `www.useevergreen.dev` | 301 to `useevergreen.dev` | Done by `functions/_middleware.ts`. |
| `evergreen-stellar.pages.dev` | 301 to `useevergreen.dev` (GET/HEAD pages only) | `/api/*` is not redirected, so old tabs, links and the CLI keep working. |
| `preview.evergreen-stellar.pages.dev` | 301 to `preview.useevergreen.dev` (GET/HEAD pages only) | Same rule as above. |
| `<branch>.evergreen-stellar.pages.dev` | unchanged | Branch previews, from [`pages-branch-preview.yml`](../../.github/workflows/pages-branch-preview.yml). |
| `mail.useevergreen.dev` | Resend sending domain, region `ap-northeast-1`, verified 2026-11-30 | `EMAIL_FROM` is `alerts@mail.useevergreen.dev` on both API environments; both carry the display name `Evergreen <alerts@mail.useevergreen.dev>` since 2026-12-02 (a preview sign-in email landed in a Gmail inbox with SPF, DKIM and DMARC pass). DMARC: `_dmarc.useevergreen.dev` TXT `v=DMARC1; p=none` (2026-12-02, domain-setup run 46921967070), reports via Cloudflare DMARC Management. The old domain `mail.evergreenstellar.biz.id` stays verified in Resend as a fallback. |

## Configuration

- **Zone:** `useevergreen.dev` is on the Cloudflare **Free** plan, in the same account as the Workers. Workers Paid is account-wide, so it covers this domain with no extra setup.
- **API token:** `CLOUDFLARE_API_TOKEN` has these permissions on the zone:
  - Zone Read
  - DNS Edit
  - Workers Routes Edit
- **API origins:** `DASHBOARD_ORIGIN` is `https://useevergreen.dev` on production, `https://staging.useevergreen.dev` on staging (`preview.useevergreen.dev` until 2026-12-08, now a 301 and an extra origin) and `https://dev.useevergreen.dev` on development ([`environments.md`](environments.md)). Production does not list `evergreen-stellar.pages.dev` as an extra origin: page loads 301 to the new host before a document origin exists there. Preview still lists `https://preview.evergreen-stellar.pages.dev` for a document already open on that host. The revamp branch previews (revamp-dashboard, webr-preview, revamp-all) were dropped on 2026-12-08, when those branches were retired (see below). Session cookies are host-only, so after the move every user signed in again once.
- **DNS and Pages domains:** both are managed with the manual workflow [`domain-setup.yml`](../../.github/workflows/domain-setup.yml). It has five actions:
  - `status` lists the Pages custom domains and the zone's DNS records.
  - `attach` creates a proxied CNAME and adds the Pages custom domain.
  - `dns-upsert` adds a DNS-only TXT, MX or CNAME record.
  - `detach` removes a Pages custom domain and its CNAME. It refuses the apex, `www` and `preview`.
  - `prune-branch` deletes every Pages preview deployment of one git branch, so its `<branch>.evergreen-stellar.pages.dev` alias stops answering. It refuses `main` and `preview`.

## Applied 2026-11-30

1. Fatih added the zone, moved the nameservers and edited the token.
2. `attach` ran for `useevergreen.dev`, `www.useevergreen.dev` and `preview.useevergreen.dev`. Each certificate was issued by Google and became active within about 10 minutes.
3. The Resend domain `mail.useevergreen.dev` was created through the Resend connector. Its 4 records were added with `dns-upsert`:
   - DKIM TXT `resend._domainkey.mail`
   - MX `send.mail`
   - SPF TXT `send.mail`
   - CNAME `rsend.mail`
   Resend reported the domain verified a few minutes later.
4. The preview API was deployed from #707. Fatih signed in by email on `preview.useevergreen.dev`: the code came from `alerts@mail.useevergreen.dev` and the session worked.
5. #707 was merged (`991c88b`). `GET /api/v1/health` returned that commit on `useevergreen.dev`, `preview.useevergreen.dev` and `evergreen-stellar.pages.dev`.

## Keep Bot Fight Mode off (2026-12-02)

From about 16:36 UTC on 2026-12-02, the production deploy's smoke step (`api-deploy.yml`, a GitHub runner calling `https://useevergreen.dev/api/v1/health`) got a Cloudflare `403 text/html`. Requests from elsewhere got `200`. The cause was Bot Fight Mode on the `useevergreen.dev` zone, which blocks datacenter traffic such as GitHub Actions runners. Users in browsers were not affected. On the Free plan a WAF skip rule cannot exempt a path from it. Fatih turned it off on 2026-12-03, and the re-run smoke passed (`200`, commit `349b2db`). Keep it off: it would also block CLI users who call the API from CI or servers.

## Retired 2026-12-08

#750 shipped `revamp-all` and `revamp-dashboard` to `main`, so the review previews were retired (Fatih, 2026-12-08):

| Branch | Last commit | State on `main` |
|---|---|---|
| `revamp-all` | `9f57094` | fully in `main` (#750) |
| `revamp-dashboard` | `83fa8f3` | fully in `main` (#750) |
| `webr-preview` | `f4637eb` | the parts Fatih chose on 2026-11-29 are in `main`; the other 7 commits were not taken |
| `domain-useevergreen` | `460eaab` | squash-merged as #707 |

Steps: `revamp-all.useevergreen.dev` detached (`detach`), each branch's Pages previews deleted (`prune-branch`), their origins dropped from the preview API's `DASHBOARD_EXTRA_ORIGINS`, then the git branches deleted.
