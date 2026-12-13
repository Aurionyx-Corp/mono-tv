import assert from "node:assert/strict";
import worker from "../worker/mono-ai/src/index.js";

const origin = "https://aurionyx-corp.github.io";
const archive = {
  policy: { scope: "published_catalog_materials", answerOnlyFromSources: true },
  episodes: [{
    id: "mono-news-001",
    title: "MonoNews: все игроки города Бон собрались",
    source: "shows/mono-news-001/index.html",
    segments: [
      { id: "team", title: "Команда города Бон", text: "Вся команда города Бон снова собралась вместе." },
      { id: "meeting", title: "Встреча игроков", text: "Давно мы вместе не играли, и вот снова все в сборе." }
    ]
  }]
};

function context(ai = { async run() { return { response: "Привет! Я Mono AI и могу поговорить с тобой или помочь разобраться в выпусках Mono TV." }; } }) {
  return {
    AI: ai,
    IP_LIMITER: { async limit() { return { success: true }; } }
  };
}
function request(path, payload, headers = {}) {
  return new Request("https://mono-ai-api.test" + path, {
    method: "POST",
    headers: { origin, "content-type": "application/json", ...headers },
    body: JSON.stringify(payload)
  });
}

const originalFetch = globalThis.fetch;
globalThis.fetch = async (url) => {
  assert.equal(url, "https://aurionyx-corp.github.io/mono-tv/data/knowledge.json");
  return new Response(JSON.stringify(archive), { status: 200, headers: { "content-type": "application/json" } });
};
try {
  const greeting = await worker.fetch(request("/answer", { question: "Привет! Что ты умеешь?" }), context());
  assert.equal(greeting.status, 200);
  const greetingBody = await greeting.json();
  assert.equal(greetingBody.mode, "conversation");
  assert.match(greetingBody.answer, /Mono AI/);

  const episodeQuestion = await worker.fetch(request("/answer", { question: "Кто собрался в городе Бон?" }), context());
  const episodeBody = await episodeQuestion.json();
  assert.equal(episodeBody.mode, "grounded");
  assert.ok(episodeBody.sources.length > 0);
  assert.equal(episodeBody.sources[0].episodeId, "mono-news-001");

  const inflectedQuestion = await worker.fetch(request("/answer", { question: "Что происходило на встрече игроков?" }), context());
  const inflectedBody = await inflectedQuestion.json();
  assert.equal(inflectedBody.mode, "grounded");
  assert.ok(inflectedBody.sources.some(source => source.segmentIds.includes("meeting")), "inflected Russian forms must retrieve the matching archive scene");

  const invalidOrigin = await worker.fetch(request("/answer", { question: "Привет" }, { origin: "https://evil.example" }), context());
  assert.equal(invalidOrigin.status, 403);

  const invalidQuestion = await worker.fetch(request("/answer", { question: " " }), context());
  assert.equal(invalidQuestion.status, 400);

  const oversized = new Request("https://mono-ai-api.test/answer", {
    method: "POST",
    headers: { origin, "content-type": "application/json", "content-length": "20000" },
    body: JSON.stringify({ question: "x" })
  });
  const tooLarge = await worker.fetch(oversized, context());
  assert.equal(tooLarge.status, 400);

  const limitedContext = context();
  limitedContext.IP_LIMITER.limit = async () => ({ success: false });
  const limited = await worker.fetch(request("/answer", { question: "Привет" }), limitedContext);
  assert.equal(limited.status, 429);

  const unavailable = await worker.fetch(request("/answer", { question: "Привет" }), {
    IP_LIMITER: { async limit() { return { success: true }; } }
  });
  assert.equal(unavailable.status, 503);

  console.log("✓ Mono AI Worker tests passed.");
} finally {
  globalThis.fetch = originalFetch;
}
