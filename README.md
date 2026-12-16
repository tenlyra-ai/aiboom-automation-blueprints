# aiboom-automation-blueprints

**10 Ready-to-Import `n8n` & `Make.com` AI Video, 2K Image, and Suno V6 Music Workflow Blueprints** powered directly by the live **`https://aiboom.ai/api/v1/*`** REST API v1 — MIT licensed, `$0`, zero hardcoded secrets, upfront signed credit quotes, hard clamped `maxCredits` spend caps, inbound webhook/HMAC auth, bounded polling loops, and automatic refund verification.

> Powered by aiboom.ai — 59 AI models via REST API v1 & MCP (credits billed via upfront signed quotes; 45 starter credits after verified sign-in), $9/mo Wholesale Club studio pricing (60–80% cheaper than Higgsfield & Runway), eternal USD wallet, 100% auto-refund on technical/timeout failures.

---

## Companion n8n Community Node (`n8n-nodes-aiboom@1.0.2`)

Every `n8n/*.json` blueprint below uses standard built-in **`n8n-nodes-base.httpRequest`** nodes targeting `https://aiboom.ai/api/v1/*` so you can import and run them immediately in **n8n Cloud or self-hosted n8n** with zero extra packages installed.

Prefer a dedicated visual node with built-in model dropdowns, constraint checks, and automatic polling? Install our official community node alongside these blueprints:

- **n8n UI:** `Settings → Community Nodes → Install → n8n-nodes-aiboom` (`v1.0.2`)
- **npm:** `npm install n8n-nodes-aiboom@1.0.2`
- **Source:** [tenlyra-ai/n8n-nodes-aiboom](https://github.com/tenlyra-ai/n8n-nodes-aiboom)

---

## All 10 Blueprints (n8n + Make.com)

Download all 20 templates at once from **[Releases → `v1.0.0`](https://github.com/tenlyra-ai/aiboom-automation-blueprints/releases/tag/v1.0.0)** (`aiboom-automation-blueprints-v1.0.0.zip`) or pick individual JSON files below:

| # | Blueprint | Models & Live Credit Cost | Default Cap | n8n Template | Make.com Template | Built-In Guards |
| --- | --- | --- | --- | --- | --- | --- |
| 01 | **YouTube Shorts Auto Factory** | `vivix_w12` 10s 720p (`50 cr`) + `suno-v6` (`20 cr`) | `60` / `25` cr | [`n8n/01-...json`](./n8n/01-youtube-shorts-auto-factory.json) | [`make/01-...json`](./make/01-youtube-shorts-auto-factory.json) | **Dual quote BEFORE either start** + back-to-back starts (no quote expiry) + fail-closed inbound auth + clamped caps |
| 02 | **Shopify Product Photo → 9:16 Video Ad** | `vivix_w12` 5s 720p `refCount: 1` (`25 cr`) | `30` cr | [`n8n/02-...json`](./n8n/02-shopify-product-photo-to-video-ad.json) | [`make/02-...json`](./make/02-shopify-product-photo-to-video-ad.json) | Native Shopify HMAC trigger + Public HTTPS product image URL guard (n8n & Make) |
| 03 | **Blog Post → 2K OpenGraph Cover** | `nano_banana_3` 16:9 (`20 cr`) | `25` cr | [`n8n/03-...json`](./n8n/03-blog-post-to-2k-og-cover.json) | [`make/03-...json`](./make/03-blog-post-to-2k-og-cover.json) | Inbound webhook auth + clamped `maxCredits` + 300s bounded poll |
| 04 | **Telegram Bot AI Video Studio** | `vivix_w12` 5s 720p (`25 cr`) | `30` cr | [`n8n/04-...json`](./n8n/04-telegram-bot-ai-video-studio.json) | [`make/04-...json`](./make/04-telegram-bot-ai-video-studio.json) | Native Bot credential + `/video ` gate + **fail-closed Telegram user ID allowlist** |
| 05 | **Slack Creative Team Bot** | `nano_banana_3` (`20 cr`) / `vivix_w12` 5s (`25 cr`) | `30` cr | [`n8n/05-...json`](./n8n/05-slack-creative-team-bot.json) | [`make/05-...json`](./make/05-slack-creative-team-bot.json) | Slack HMAC-SHA256 verification (self-hosted n8n `NODE_FUNCTION_ALLOW_BUILTIN=crypto`) + fail-closed user allowlist + `photo:`/`video:` router (both) |
| 06 | **RSS News → Daily Explainer** | `nano_banana_3` (`20 cr`) → `vivix_w12` 10s (`50 cr`) | `25` / `60` cr | [`n8n/06-...json`](./n8n/06-rss-news-to-daily-explainer.json) | [`make/06-...json`](./make/06-rss-news-to-daily-explainer.json) | **1 article/run cap** + full 300s keyframe poll loop + HTTPS URL verification + 450–540s video poll |
| 07 | **Real Estate Photo → 5s Cinematic Tour** | `kling45` 5s `1080p` (`315 cr`; optional `480p` draft `80 cr` in both) | `350` cr | [`n8n/07-...json`](./n8n/07-real-estate-photo-to-cinematic-tour.json) | [`make/07-...json`](./make/07-real-estate-photo-to-cinematic-tour.json) | Fail-closed inbound auth + Public HTTPS photo URL guard (both) + clamped `maxCredits` |
| 08 | **Podcast Episode → Suno V6 Intro & 2K Cover** | `suno-v6` (`20 cr`) + `nano_banana_3` 1:1 (`20 cr`) | `25` / `25` cr | [`n8n/08-...json`](./n8n/08-podcast-episode-to-suno-intro-and-cover.json) | [`make/08-...json`](./make/08-podcast-episode-to-suno-intro-and-cover.json) | **Dual quote BEFORE either start** + Suno ≤ 500-char prompt guard + 300s bounded poll |
| 09 | **Google Sheets Bulk Ad Generator** | `vivix_w12` / `kling45` / `nano_banana_3` / `suno-v6` | Per-row (`1–400`) | [`n8n/09-...json`](./n8n/09-google-sheets-bulk-ad-generator.json) | [`make/09-...json`](./make/09-google-sheets-bulk-ad-generator.json) | Validated batching (5/run n8n, 1/run Make) + **`processing` lock before spend** + `skipped_over_budget` + timeout write-back |
| 10 | **Production Webhook Pipeline + Refund Check** | Any of 59 models | Caller-clamped (`1–500`) | [`n8n/10-...json`](./n8n/10-webhook-media-pipeline-with-refund-check.json) | [`make/10-...json`](./make/10-webhook-media-pipeline-with-refund-check.json) | Detects `409 price_changed`/`quote_stale` (`0` spent) + exponential backoff (`5s→10s→20s→30s`, ~19m) + auto-refund alert handler |

---

## 3-Step Quick Start

### 1. Get your `AIBOOM_API_KEY`
1. Sign in at **[https://aiboom.ai](https://aiboom.ai)** with a verified account (Google, Apple ID, Telegram, or phone — **45 starter credits** included once after verified sign-in; raw email OTP grants `0` credits).
2. Open **Account → MCP / API** and create a personal `mcp_` Bearer token with **Read + Generate** scope. Automated REST API v1 and MCP calls bill strictly from your **credit balance** using upfront signed credit quotes.

### 2. Import into `n8n`
1. In n8n, open **Workflows → Import from File** and select any `n8n/*.json` file.
2. Create a **Header Auth** credential named **Aiboom API Bearer Auth**:
   - **Header Name:** `Authorization`
   - **Header Value:** `Bearer <YOUR_AIBOOM_API_KEY>`
3. Replace placeholder credential IDs (`REPLACE_WITH_*`), user allowlists (`ALLOWED_USER_IDS` / `ALLOWED_SLACK_USER_IDS`), and outbound callback URLs (`https://example.com/webhooks/REPLACE_WITH_YOUR_CALLBACK`), then test and activate.
4. **Blueprint #05 (Slack HMAC) note:** On self-hosted n8n, set `NODE_FUNCTION_ALLOW_BUILTIN=crypto` and `SLACK_SIGNING_SECRET` so the Code node can verify `X-Slack-Signature` using `crypto.timingSafeEqual` against the raw webhook binary body. On **n8n Cloud** (where `require('crypto')` is restricted), place a Slack HMAC verifier proxy in front of the webhook and switch the Webhook node to Header Auth.

### 3. Import into `Make.com`
1. In Make.com, create a new Scenario → click **More (`...`) → Import Blueprint** → choose any `make/*.json` file.
2. Attach your own Make Custom Webhook / app connections when prompted, and store your `mcp_` token in a **Make Team Variable** or **Data Store** (never export real keys in JSON) before replacing `{{REPLACE_WITH_AIBOOM_API_KEY}}`.
3. Replace `REPLACE_WITH_INBOUND_WEBHOOK_SECRET` (Make filters explicitly reject any `REPLACE_WITH_*` default so unconfigured scenarios fail closed!), user allowlist regexes (`REPLACE_WITH_ALLOWED_*`), and callback URLs (`https://example.com/webhooks/REPLACE_WITH_*`). For **Make #05 (Slack)**, append `?webhookSecret=<YOUR_SECRET>` to your Slack Slash Command Request URL (or forward it from a Slack HMAC proxy).

### Google Sheets Schema (Blueprint #09 — `AdsQueue` tab)
Columns `A..J` (row 1 headers): `prompt` (`A`), `modelId` (`B`), `aspect` (`C`), `seconds` (`D`), `resolution` (`E`), `maxCredits` (`F`), `status` (`G`: start rows as `pending`), `jobId` (`H`), `outputUrl` (`I`), `refunded` (`J`).

---

## Security & Spend-Safety Architecture

- **Zero hardcoded credentials:** Every blueprint ships strictly with explicit credential/connection placeholders (`REPLACE_WITH_*`).
- **Inbound auth & fail-closed allowlists:** Webhook blueprints enforce inbound authentication (`headerAuth` in n8n, native `shopifyTrigger` HMAC on #02, `X-Slack-Signature` HMAC-SHA256 with `timingSafeEqual` on `n8n/05`, and shared-secret filters in Make). Telegram (#04) and Slack (#05) enforce fail-closed user ID allowlists to prevent unauthorized credit drain.
- **Quote-before-spend & clamped caps:** Every generation calls `POST /api/v1/quotes` (`0` credits) first, verifies `credits <= maxCredits` against server-clamped numeric bounds (`parseNumber`), and forwards `maxCredits` to `POST /api/v1/generations`. Multi-asset pipelines (#01 and #08) quote **both** jobs before starting either so an over-budget second step never orphans a paid first job.
- **No Bearer redirect leakage:** All aiboom HTTP nodes disable automatic redirect following (`followRedirects: false` in n8n, `followRedirect: false` / `followAllRedirects: false` in Make) and target `https://aiboom.ai/api/v1/*` exclusively.
- **No SSRF via dynamic webhooks or private image hosts:** Outbound callbacks use static admin-configured HTTPS placeholders; reference image inputs (#02, #07, #10) are validated as public `https://` URLs (Note: hostname-level checks run inside workflows while full DNS-level SSRF enforcement runs on the aiboom.ai backend).
- **Bounded polling, row locking & non-silent timeouts:** Polling windows exceed live p95 render times (300s for images, 450–600s for videos, ~19 min exponential backoff on #10), n8n poll nodes enable transient `retryOnFail`, Blueprint #09 marks rows `processing` before spending and writes `timeout_check_aiboom` + `jobId` on timeout, and all Make scenarios alert explicitly on failure or timeout.
- **100% auto-refund visibility:** Failed upstream renders surface `refunded` and `refundPending` flags; Blueprint #10 routes failures directly into an **Auto-Refund Verification Handler** and alerts ops on HTTP `409 price_changed` / `quote_stale` (`0` credits spent).

---

## Automated Validation & Deterministic Release Bundle

```bash
# Validate all 20 blueprints (JSON schema, wiring, Make operators, SSRF/auth/secret hygiene, bundle)
npm test

# Build the cross-platform deterministic release ZIP bundle in dist/
npm run bundle
```

## License

[MIT](./LICENSE) — Copyright (c) 2026 [aiboom AI Studio](https://aiboom.ai).
