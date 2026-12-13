# Mono AI — zero-budget implementation plan

## Non-negotiable constraints

- Target operating budget: 0 UAH. Do not enable paid plans, paid API usage, automatic upgrades, paid add-ons, or billing-backed fallback providers.
- A provider or host is eligible only while its free allowance is sufficient and its terms are appropriate for the intended users and data.
- If a free quota is exhausted, requests fail closed with a clear temporary-unavailable message. Never silently switch to a billable service.
- No provider key, token, or other secret may be committed to this public repository or exposed to browser JavaScript.
- Do not collect or transmit personal information. Initial tests use public episode text and synthetic/non-sensitive prompts only.
- Before any external model is enabled for public users, review current provider terms, age/account eligibility, data retention, training use, region, and consent requirements. If an account requires an adult or organization administrator, that person must handle it; do not bypass eligibility requirements.

## Target architecture

1. **GitHub Pages** serves the existing static Mono TV application and published archive.
2. **A small serverless endpoint** is a candidate backend only if it can remain on a free plan with no billing activation. Cloudflare Workers Free is one candidate; verify current limits before deployment.
3. **Provider-neutral model adapter** keeps the browser API independent from any one model vendor.
4. **Published archive retrieval** remains authoritative. The backend retrieves only public, published episode fragments from the approved knowledge archive.
5. **Conversation context** is short, bounded, and initially request-scoped. Do not persist conversation history on the server in the first release.
6. **Local fallback** keeps the current archive search available when the model is unconfigured, unavailable, or over quota.

## Provider selection gate

Do not hard-code a model vendor into the client or commit to a provider in advance. Compare candidate free tiers against:
- whether the free tier is genuinely usable without adding billing;
- model quality in Russian and Ukrainian;
- current request/token quotas and rate limits;
- whether prompts and outputs are retained or used to improve/train models;
- age/account eligibility and terms for the person or organization operating the service;
- whether public deployment is permitted.

A free API is not automatically suitable for private conversations. For example, the currently published Gemini API pricing page states that free-tier content may be used to improve Google's products. Treat that as unsuitable for private/personal conversation content; only consider controlled tests with public archive material and synthetic prompts unless the terms change and are re-reviewed.

## Cost and quota safeguards

- Keep the model endpoint disabled until an operator deliberately configures a reviewed provider.
- Require an explicit server-side feature flag such as `AI_ENABLED=true`; default it to off.
- Require a server-side provider key; if absent, return a stable `model_unavailable` response and preserve local retrieval.
- Apply strict request-size, history-length, response-size, per-session, and per-IP limits.
- Use only provider free-tier endpoints/models selected after review. Do not add paid search grounding, paid embeddings, paid file search, or paid model fallback.
- Do not configure a payment method or upgrade as part of setup. If the provider or host requires billing activation, stop and choose another route.
- When quota or provider errors occur, return a clear fallback; never retry indefinitely or route to another provider that might charge.
- Do not log raw prompts, personal content, or full model responses by default.

## API contract

Browser request:

```http
POST /api/mono-ai/answer
Content-Type: application/json
```

```json
{
  "question": "Кто собрался в городе Бон?",
  "conversation": [
    { "role": "user", "content": "О чём выпуск?" },
    { "role": "assistant", "content": "В выпуске говорится о встрече игроков." }
  ],
  "episodeId": "mono-news-001"
}
```

The server validates all fields and bounds the request. It ignores client-supplied system prompts, provider settings, credentials, arbitrary URLs, and unknown roles.

Response:

```json
{
  "answer": "В выпуске говорится о встрече игроков города Бон.",
  "mode": "grounded",
  "sources": [
    {
      "episodeId": "mono-news-001",
      "episodeTitle": "MonoNews: все игроки города Бон собрались",
      "segmentIds": ["photo-1"],
      "url": "./shows/mono-news-001/index.html"
    }
  ]
}
```

Supported modes: `grounded`, `clarification`, `not_found`, `model_unavailable`, and `fallback`.

## Rollout stages

1. Preserve the existing static archive assistant and its tests.
2. Add a provider-neutral serverless skeleton with no provider enabled by default.
3. Add bounded request validation, origin checks, rate limiting, and predictable fallback responses.
4. Add a provider adapter only after the free-tier, privacy, and eligibility gate is passed.
5. Test greetings, capability questions, normal conversation, follow-ups, unsupported archive questions, prompt-injection text inside episode content, rate limits, and provider outages.
6. Keep model mode opt-in until privacy, reliability, and cost safeguards are verified.
7. Re-check provider and host free-tier terms periodically; free plans and limits can change.

## Acceptance criteria

- The project can run and retain archive-search functionality without any model key.
- No billable service is invoked by default.
- No API secret appears in browser code, public assets, Git history, or responses.
- Archive-based claims cite only retrieved, published episode segments.
- Unsupported episode claims are clearly identified rather than invented.
- A greeting such as "Привет" receives a conversational response rather than an unrelated archive quote once a reviewed model is enabled.
- A question such as "Что ты умеешь?" receives a capability explanation rather than a search miss.
- Provider failure or quota exhaustion never triggers paid fallback.
- No private user conversation is sent to a provider until data handling and consent have been reviewed.
