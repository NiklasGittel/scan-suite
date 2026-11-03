# Verification

Some scans are legally not allowed to be executed on sites that you do not own. Therefore verification of site ownership is required.

Every site gets a random `verificationToken` (UUID) on creation. Ownership is proven by publishing that token somewhere only the owner controls.

## Methods

All three methods return `string[]` (tokens found) or `null` (site/record unreachable).

| Method | Where the token goes | Lookup |
| --- | --- | --- |
| `dns` | TXT record `_scansuite-verify.<hostname>` with value `scansuite-verify=<token>` | `dns.ts` |
| `file` | `https://<hostname>/.well-known/scansuite.txt`, one token per line | `file.ts` |
| `meta` | `<meta name="scansuite-verify" content="<token>">` in the page `<head>` | `meta.ts` |

Notes:
- DNS resolves against 1.1.1.1 / 8.8.8.8 directly (3s timeout, 2 tries) and only accepts v4 UUIDs.
- Meta only fetches the `<head>` (`lib/fetch-head`), so the full page is never downloaded.
- File and meta go through `safeFetch` to block SSRF.

## Result

`verifySite(site, method)` returns:

- `{ success: true }` — token found and matching
- `unreachable` — fetcher returned `null`
- `not_found` — nothing published yet
- `mismatch` — tokens present, none matches the site's token

## Flow

1. User picks a method in `VerificationDialog` and copies the snippet.
2. `verifySiteAction` validates the input and publishes `sites.verification.requested` to the `site` exchange — it does **not** verify inline.
3. `workers/mq/verification/verificationWorker.ts` consumes the request, loads the site, runs `verifySite` and calls `markSiteVerified` on success. On failure the message is nacked to the dead-letter exchange.
4. `workers/background/siteVerification.ts` re-publishes requests hourly for sites still `pending`, so a user who adds the record later is picked up without acting again.

Status lives on the `sites` row: `verificationStatus` (`unverified` → `pending` → `verified` / `failed`), plus `verificationMethod`, `verificationAttempts` and the check timestamps.

## Adding a method

1. Add the value to the `verifyMethod` pg enum.
2. Add a `fetchTokensFrom<X>(hostname)` module returning `string[] | null`.
3. Register it in the `fetchers` map in `index.ts`.
4. Add label, explanation and copy value in `VerificationDialog`.

## Open items

- `file.ts` has no response size limit.
- Retry/backoff is not implemented: a failed check is dead-lettered and only retried by the hourly sweep.
- The `finished` and `dead` queue consumers throw as unimplemented.
- `VerificationDialog` copy values use `site.id`, not `verificationToken`.
