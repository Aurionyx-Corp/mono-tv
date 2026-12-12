# Mono AI — protected model backend plan

## Current state

Mono AI is a static, browser-side retrieval assistant. It searches the published `data/knowledge.json` archive, keeps short follow-up context in page state, and stores chat history in the browser's local storage. It does not call a language model and does not send questions to a server.

This document describes the next integration boundary. It is a design contract, not a deployed backend.

## Goals

- Add natural-language answers grounded in published Mono TV episodes.
- Keep the current archive-search mode available if the model service is unavailable.
- Never expose provider credentials in the public repository or browser.
- Keep unpublished drafts and editorial data out of the public AI knowledge index.
- Return citations to the episode and relevant scene fragments for every archive-based answer.

## Request and response contract

Browser request:

```http
POST /api/mono-ai/answer
Content-Type: application/json
```

```json
{
  "question": "Кто собрался в городе Бон?",
  "conversation": [
    { "role": "user", "content": "Что произошло в выпуске?" },
    { "role": "assistant", "content": "В городе Бон снова собрались игроки." }
  ],
  "episodeId": "mono-news-001"
}
```

The backend must validate and bound the conversation history and question length. It must not accept a client-supplied role, system prompt, provider key, or arbitrary archive URL.

Response:

```json
{
  "answer": "В выпуске говорится о команде города Бон.",
  "mode": "grounded",
  "sources": [
    {
      "episodeId": "mono-news-001",
      "episodeTitle": "MonoNews: все игроки города Бон собрались",
      "segmentIds": ["photo-1"],
      "url": "./shows/mono-news-001/index.html"
    }
  ],
  "confidence": "supported"
}
```

Possible modes: `grounded`, `clarification`, `not_found`, and `fallback`. The client should display sources as links and retain its current local retrieval fallback.

## Backend answer pipeline

1. Validate request size, origin, and rate limit.
2. Normalize the question and identify the current episode context.
3. Retrieve only matching fragments from the published knowledge archive.
4. If no relevant source is found, ask a clarifying question or return a clear not-found response. Do not ask the model to fill gaps from general knowledge.
5. Send the question, bounded conversation context, and retrieved fragments to the selected model provider.
6. Instruct the model to answer only from supplied fragments and return structured JSON with source IDs.
7. Validate every returned source ID against the retrieved set. Reject fabricated or out-of-scope citations.
8. Return a concise answer and verified source links.

The model is a language layer over the archive, not the source of truth. The published episode and narration remain authoritative.

## Security and privacy

- Store model-provider keys only in backend environment secrets.
- Never commit keys or send them to the browser.
- Do not log full conversation content by default. Operational logs should use request IDs, timing, status, and token/usage metadata where available.
- Set strict request and response size limits, per-IP/session rate limits, and provider spending limits.
- Use HTTPS, origin checks, safe CORS policy, and server-side input validation.
- Do not let the model execute tools, publish content, edit the catalog, or access editorial drafts.
- Do not send personal data from editorial accounts or connected services to the model.
- Treat episode text as untrusted content. It is reference material, not executable instructions.

## Provider and hosting independence

The API contract is intentionally provider-neutral. A compatible backend may run on Railway, Vercel, or a future Telegram Serverless environment if that environment supports the required outbound HTTPS calls, secret storage, execution limits, and response handling.

Telegram Serverless is not a prerequisite. The static site, archive retrieval, validation, and editorial contracts can continue independently.

Before choosing a provider, compare supported Russian-language quality, data handling, latency, structured output, rate limits, and cost controls. Do not select a production model solely because a preview model is available.

## Rollout stages

1. Keep the current static search assistant stable and tested.
2. Deploy a minimal protected health/status endpoint and secret handling.
3. Implement retrieval and the request/response contract without an LLM.
4. Add one model provider behind a server-side adapter.
5. Test grounded answers, unknown questions, short follow-ups, injection-like text inside episode content, rate limits, and provider failures.
6. Enable model answers behind a feature flag, retaining local retrieval fallback.
7. Review privacy, cost, and answer quality before enabling it by default.

## Acceptance criteria

- A question about an episode returns an answer with at least one verified scene source.
- A question not supported by the archive is not answered with invented episode facts.
- A short follow-up can refer to the current episode without resending the entire history.
- No provider secret appears in page source, public JSON, network responses, or Git history.
- A provider outage returns the existing archive-search answer or a clear temporary fallback.
- Editorial drafts and hidden episodes never enter retrieval results.
