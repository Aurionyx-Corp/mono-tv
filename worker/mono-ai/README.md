# Mono AI Cloudflare Worker

This directory contains the optional conversational API for Mono AI. The static site remains fully usable without it.

## Current rollout state

- Worker source and a Cloudflare configuration are committed.
- The public UI reads `data/ai-config.json`.
- The committed configuration intentionally has `enabled: false` and an empty endpoint.
- The Worker is not deployed, and the public UI does not send chat messages to an AI provider until the endpoint is deployed, healthy, configured, and the visitor explicitly enables conversational mode.
- Do not commit API keys or account tokens. This Worker uses the Cloudflare Workers AI binding, so no third-party model API key is needed.

## Free-only operating limits

The intended setup is Cloudflare Workers Free with Workers AI's published free allocation. The selected model is `@cf/zai-org/glm-4.7-flash`.

- Workers Free has a daily request limit and CPU-time limit.
- Workers AI documents a 10,000-Neuron daily free allocation. When the free allowance is exhausted, inference requests fail until the allowance resets. Do not upgrade to a paid plan to continue.
- Some models require a paid plan; do not substitute one of those models.
- The Worker also configures an approximate 12-request-per-minute rate limit per IP. Cloudflare notes that its Rate Limiting API is approximate and location-specific; it is an abuse-reduction layer, not a strict global quota.
- There is no paid fallback provider, no payment integration, and no automatic upgrade logic.

## Privacy

The UI requires an explicit opt-in checkbox before it sends the current message and up to eight short previous chat messages. The interface warns users not to send personal information. Requests omit browser credentials. The Worker does not write chat content to KV, R2, Durable Objects, logs, or another persistent store.

Cloudflare documents zero retention for standard Workers AI inference and says Workers AI customer content is not used to train models. Review the current Cloudflare terms and the selected model's license before enabling the service for public users. Do not use the service for private or sensitive conversations.

## Deployment checklist

Deployment is intentionally not automated by GitHub Actions. It requires an eligible Cloudflare account and an authorized operator.

1. Confirm the account can use Workers Free and Workers AI without enabling billing or adding a payment method. If the platform requires an adult account holder or guardian permission, have an authorized adult handle that step; never bypass eligibility or age requirements.
2. Review the current Workers AI free allowance, the GLM-4.7-Flash model availability, model license, and Cloudflare data-use terms.
3. From the repository root, use Wrangler with this config:
   
   ```sh
   npx wrangler deploy --config worker/mono-ai/wrangler.toml
   ```

4. Confirm the deployed `/health` endpoint reports `status: "ok"` and `modelConfigured: true`.
5. Only after that, set `enabled` to `true` and set `endpoint` in `data/ai-config.json` to the exact HTTPS `workers.dev` origin. Do not include a path, query string, or secret.
6. Review the diff and deploy the static site. The UI will check the health endpoint and keep the opt-in checkbox disabled if the Worker is not healthy.
7. Test greetings, capability questions, follow-ups, archive questions, unsupported questions, rate limiting, and quota exhaustion. Confirm the site falls back to local archive search when the Worker is unavailable.

If any step requires a paid plan, payment method, or paid model, stop. The project must remain at 0 UAH.

## API

- `GET /health` — non-sensitive service status.
- `POST /answer` — validates the question and bounded conversation, retrieves only published archive fragments, and calls the fixed Workers AI model.

The browser may only configure a HTTPS `workers.dev` origin. The Worker accepts requests only from the Mono TV GitHub Pages origin.
