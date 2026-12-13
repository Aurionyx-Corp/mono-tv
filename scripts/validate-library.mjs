import { access, readFile, readdir } from 'node:fs/promises';
import path from 'node:path';
import { Script } from 'node:vm';

const root = process.cwd();
const readJson = async file => JSON.parse(await readFile(path.join(root, file), 'utf8'));
const fail = message => { console.error(`✖ ${message}`); process.exitCode = 1; };

let manifest, knowledge, voiceCast;
try {
  manifest = await readJson('data/manifest.json');
  knowledge = await readJson('data/knowledge.json');
  voiceCast = await readJson('data/voice-cast.json');
} catch (error) {
  console.error('Could not read catalog JSON:', error.message);
  process.exit(1);
}

const aiConfig = await readJson('data/ai-config.json');
if (aiConfig.version !== 1 || typeof aiConfig.enabled !== 'boolean' || typeof aiConfig.endpoint !== 'string') fail('Mono AI config must define version, enabled flag and endpoint');
if (aiConfig.enabled && (!/^https:\/\/[a-z0-9.-]+\.workers\.dev$/i.test(aiConfig.endpoint) || aiConfig.endpoint.includes('?') || aiConfig.endpoint.includes('#'))) fail('Enabled Mono AI endpoint must use a secure workers.dev origin');
const pwaManifest = await readJson('manifest.webmanifest');
if (!Array.isArray(pwaManifest.icons) || !pwaManifest.icons.some(icon => icon.src === './favicon.svg' && icon.sizes === 'any')) fail('PWA manifest must expose the app icon');
if (!Array.isArray(pwaManifest.shortcuts) || !pwaManifest.shortcuts.some(item => item.url === './mono-ai.html')) fail('PWA manifest must expose the Mono AI shortcut');
if (!Array.isArray(manifest.shows)) fail('manifest.shows must be an array');
const ids = new Set();
for (const show of manifest.shows || []) {
  if (!show?.id || !show?.title || !show?.src) { fail('Every show needs id, title and src'); continue; }
  if (ids.has(show.id)) fail(`Duplicate episode id: ${show.id}`);
  ids.add(show.id);
  if (!/^[a-z0-9][a-z0-9-]*$/i.test(show.id)) fail(`Unsafe episode id: ${show.id}`);
  if (show.status === 'СКРЫТ') continue;
  if (typeof show.src !== 'string' || !show.src.startsWith('./shows/') || show.src.includes('\\') || /[?#%]/.test(show.src)) {
    fail(`Episode source must be a clean relative path under ./shows/: ${show.src}`);
    continue;
  }
  const relative = show.src.slice(2);
  const segments = relative.split('/');
  if (segments.some(part => !/^[a-z0-9][a-z0-9._-]*$/i.test(part)) || segments[1] !== show.id) {
    fail(`Unsafe or mismatched source path for ${show.id}: ${show.src}`);
    continue;
  }
  try { await access(path.join(root, relative)); }
  catch { fail(`Episode file not found for ${show.id}: ${relative}`); }
}


// Catalog metadata and index consistency.
if (!Number.isInteger(manifest.version) || manifest.version < 1) fail('manifest.version must be a positive integer');
if (manifest.featured && !ids.has(manifest.featured)) fail(`Featured episode does not exist: ${manifest.featured}`);
const publishedShows = (manifest.shows || []).filter(show => show?.status !== 'СКРЫТ');
if (manifest.featured && !publishedShows.some(show => show.id === manifest.featured)) fail(`Featured episode is not published: ${manifest.featured}`);
for (const show of manifest.shows || []) {
  if (show?.category !== undefined && typeof show.category !== 'string') fail(`Invalid category for ${show.id}`);
  if (show?.date !== undefined && typeof show.date !== 'string') fail(`Invalid date for ${show.id}`);
  if (show?.description !== undefined && typeof show.description !== 'string') fail(`Invalid description for ${show.id}`);
  if (show?.poster && typeof show.poster !== 'string') fail(`Invalid poster path for ${show.id}`);
}
if (knowledge.policy?.scope !== 'published_catalog_materials') fail('Knowledge policy scope must be published_catalog_materials');
if (knowledge.policy?.answerOnlyFromSources !== true) fail('Mono AI must only answer from published sources');
if (knowledge.policy?.showSourceEpisode !== true) fail('Mono AI must show its source episode');
const knowledgeById = new Map((knowledge.episodes || []).map(episode => [episode.id, episode]));
for (const show of publishedShows) {
  const episode = knowledgeById.get(show.id);
  if (!episode) continue;
  const sourcePath = String(show.src || '');
  const expectedSource = sourcePath.startsWith('./') ? sourcePath.slice(2) : sourcePath;
  if (episode.title !== show.title) fail(`Knowledge title is out of sync for ${show.id}`);
  if ((episode.category || '') !== (show.category || '')) fail(`Knowledge category is out of sync for ${show.id}`);
  if ((episode.date || '') !== (show.date || '')) fail(`Knowledge date is out of sync for ${show.id}`);
  if ((episode.description || '') !== (show.description || '')) fail(`Knowledge description is out of sync for ${show.id}`);
  if (episode.source !== expectedSource) fail(`Knowledge source path is out of sync for ${show.id}`);
}

const voiceIds = new Set();
for (const episodeId of Object.keys(voiceCast.episodes || {})) {
  if (!ids.has(episodeId)) fail(`Voice map references an unknown episode: ${episodeId}`);
}
for (const [kind, voice] of Object.entries(voiceCast.voices || {})) {
  if (!voice?.id || !voice?.providerVoice) fail(`Voice "${kind}" must define id and providerVoice`);
  else if (voiceIds.has(voice.id)) fail(`Duplicate voice id: ${voice.id}`);
  else voiceIds.add(voice.id);
}
for (const [episodeId, episodeVoice] of Object.entries(voiceCast.episodes || {})) {
  if (!Array.isArray(episodeVoice.scenes)) { fail(`Voice map for ${episodeId} must contain scenes`); continue; }
  const sceneIds = new Set();
  for (const scene of episodeVoice.scenes) {
    if (!scene?.id || sceneIds.has(scene.id)) fail(`Invalid or duplicate voice scene in ${episodeId}`);
    sceneIds.add(scene?.id);
    if (scene?.voice && !voiceIds.has(scene.voice)) fail(`Unknown voice "${scene.voice}" in ${episodeId}/${scene.id}`);
    if (scene?.audio !== undefined) {
      if (typeof scene.audio !== 'string' || !/^\.\/audio\/[a-z0-9][a-z0-9-]*\.mp3$/i.test(scene.audio)) {
        fail(`Audio output must be an MP3 inside ./audio in ${episodeId}/${scene.id}`);
      } else if (path.parse(scene.audio).name !== scene.id) {
        fail(`Audio filename must match scene ID in ${episodeId}/${scene.id}`);
      }
    }
  }
  if (episodeVoice.defaultVoice && !voiceIds.has(episodeVoice.defaultVoice)) fail(`Unknown default voice for ${episodeId}`);
}

let narrationFiles = [];
try { narrationFiles = (await readdir(path.join(root, 'data/narration'))).filter(file => file.endsWith('.json')); }
catch (error) { fail(`Could not read data/narration: ${error.message}`); }
for (const file of narrationFiles) {
  try {
    const narration = await readJson(`data/narration/${file}`);
    if (!narration.episodeId || !ids.has(narration.episodeId)) fail(`Narration ${file} references an unknown episode`);
    if (path.parse(file).name !== narration.episodeId) fail(`Narration filename must match episode ID: ${file}`);
    if (!Array.isArray(narration.segments) || !narration.segments.length) fail(`Narration ${file} has no segments`);
    const sceneMap = new Map((voiceCast.episodes?.[narration.episodeId]?.scenes || []).map(scene => [scene.id, scene]));
    const segmentIds = new Set();
    for (const segment of narration.segments || []) {
      if (!segment?.id || !segment?.text || segmentIds.has(segment.id)) fail(`Invalid or duplicate narration segment in ${file}`);
      segmentIds.add(segment?.id);
      const selectedVoice = segment?.voiceId || sceneMap.get(segment?.id)?.voice || voiceCast.episodes?.[narration.episodeId]?.defaultVoice;
      if (selectedVoice && !voiceIds.has(selectedVoice)) fail(`Unknown narration voice "${selectedVoice}" in ${file}/${segment?.id}`);
      if (!sceneMap.has(segment?.id)) fail(`Narration scene "${segment?.id}" is missing from voice-cast map for ${narration.episodeId}`);
    }
  } catch (error) { fail(`Could not validate narration ${file}: ${error.message}`); }
}

const publishedIds = new Set((manifest.shows || []).filter(show => show?.status !== 'СКРЫТ').map(show => show.id));
const knowledgeIds = new Set((knowledge.episodes || []).map(episode => episode.id));
for (const id of publishedIds) if (!knowledgeIds.has(id)) fail(`Knowledge archive is missing published episode: ${id}`);
for (const id of knowledgeIds) if (!publishedIds.has(id)) fail(`Knowledge archive contains an unpublished or unknown episode: ${id}`);

for (const episode of knowledge.episodes || []) {
  if (!Array.isArray(episode.segments) || episode.segments.length === 0) fail(`Episode ${episode.id} has no searchable segments`);
  const segmentIds = new Set();
  for (const segment of episode.segments || []) {
    if (!segment.id || !segment.text) fail(`Episode ${episode.id} has a segment without id/text`);
    if (segmentIds.has(segment.id)) fail(`Episode ${episode.id} has duplicate segment id: ${segment.id}`);
    segmentIds.add(segment.id);
  }
}

// Offline shell installation must tolerate a missing optional asset.
try {
  const serviceWorker = await readFile(path.join(root, 'sw.js'), 'utf8');
  if (!serviceWorker.includes('Promise.allSettled(APP_SHELL.map(path => cache.add(path)))')) {
    fail('Service worker must cache shell assets independently so one optional failure cannot abort installation');
  }
  if (!serviceWorker.includes("if (url.origin !== self.location.origin || !url.pathname.startsWith(SCOPE_PATH)) return;")) {
    fail('Service worker must restrict requests to the same origin and application scope');
  }
  if (!serviceWorker.includes("if (isCatalogData && !url.search)")) {
    fail('Service worker must not cache query-varied catalog responses under a canonical cache key');
  }
  if (!serviceWorker.includes('Cache quota or storage failures must not discard a valid live response.')) fail('Service worker cache write failures must not break successful navigation responses');
  if (!serviceWorker.includes('Keep the network response usable even when persistent storage is unavailable.')) fail('Service worker cache write failures must not break successful catalog responses');
  if (!serviceWorker.includes("!url.search && shellPaths.has(url.pathname)")) {
    fail('Service worker must not cache query-varied navigation responses as canonical shell documents');
  }
} catch (error) { fail(`Could not validate sw.js: ${error.message}`); }

for (const htmlFile of ['index.html', 'mono-ai.html']) {
  try {
    const html = await readFile(path.join(root, htmlFile), 'utf8');
    if (htmlFile === 'index.html') {
      if (!html.includes('aria-labelledby="playerLabel"') || !html.includes('aria-labelledby="downloadsTitle"')) fail('Dialogs must have programmatic accessible labels');
      if (!html.includes("if(e.key==='Tab'&&dialog)")) fail('Dialogs must keep keyboard focus inside the active modal');
      if (!html.includes('dialogReturnFocus=null;if(target?.isConnected)target.focus()')) fail('Closing dialogs must restore keyboard focus to the invoking control');
      const playerTag = html.match(/<iframe\b[^>]*id=["']playerFrame["'][^>]*>/i)?.[0] || '';
      if (/\bsandbox=["'][^"']*allow-scripts/i.test(playerTag) === false) fail('Episode player iframe must be sandboxed');
      if (/\ballow-same-origin\b/i.test(playerTag)) fail('Episode player iframe must not grant same-origin access');
      if (!html.includes("function telegramSupports(version)")) fail('Telegram WebApp optional APIs must be version-gated');
      if (!html.includes("if(!telegramSupports('6.1'))return;")) fail('Telegram 6.1-only UI APIs must not run on older clients');
      if (!html.includes("typeof tg.BackButton.show==='function'")) fail('Telegram BackButton methods must be feature-checked');
      if (!html.includes('function safePosterUrl(')) fail('Catalog posters must use trusted HTTPS or local asset paths');
      if (!html.includes('const poster=safePosterUrl(s.poster)')) fail('Catalog rendering must validate poster URLs before insertion');
      if (!html.includes('poster-fallback-title') || !html.includes('AURIONYX ORIGINALS')) fail('Missing catalog posters must render the branded editorial fallback');
      if (!html.includes('aria-hidden="true"><div class="poster-fallback-top"')) fail('Decorative fallback poster artwork must be hidden from assistive technology');
      if (!html.includes('function safeEpisodeUrl(')) fail('Episode URLs must be restricted to the app origin');
      if (!html.includes('seenIds.has(s.id)') || !html.includes('!safeEpisodeUrl(s.src)')) fail('Runtime catalog validation must reject duplicate IDs and unsafe episode URLs');
      if (!html.includes('async function readLimitedBlob(response,maxBytes)')) fail('Offline downloads must enforce a streaming size limit before buffering the response');
      if (!html.includes('readLimitedBlob(response,5*1024*1024)')) fail('Offline episode downloads must use the bounded reader');
      if (!html.includes('readLimitedBlob(response,8*1024*1024)')) fail('Offline audio downloads must use the bounded reader');
      if (!html.includes("if(!reader)throw new Error('Браузер не поддерживает безопасную потоковую загрузку')")) fail('Offline downloads must fail closed when streaming limits cannot be enforced');
      if (!html.includes("const MAX_OFFLINE_LIBRARY_BYTES=80*1024*1024")) fail('Offline library storage must have a total size cap');
      if (!html.includes("usedBytes-previousBytes+nextBytes>MAX_OFFLINE_LIBRARY_BYTES")) fail('Offline library size cap must account for replacement records');
      if (!html.includes("contentType.includes('text/html')")) fail('Offline downloads must reject non-HTML episode responses');
      if (!html.includes("audioType.includes('audio/mpeg')")) fail('Offline audio downloads must accept only MP3 media responses');
      if (!html.includes("$('#playerFrame').src='about:blank'")) fail('Player must clear stale episode content before loading another episode');
      if (!html.includes("relative!=='./audio/'+scene.id+'.mp3'")) fail('Offline audio must use the exact episode scene audio path');
      if (!html.includes('audioUrl.pathname!==expectedAudioPath.pathname')) fail('Offline audio URLs must not escape their expected scene path');
      if (!html.includes('activeShowId!==id')) fail('Player must ignore stale asynchronous episode loads');
    }
    if (htmlFile === 'mono-ai.html') {
      if (!html.includes('async function readJsonLimited(response,maxBytes)')) fail('Mono AI must bound archive JSON downloads before parsing');
      if (!html.includes('readJsonLimited(m,1024*1024)') || !html.includes('readJsonLimited(k,4*1024*1024)')) fail('Mono AI manifest and knowledge downloads must use explicit byte limits');
      if (!html.includes('credentials:\'omit\',redirect:\'error\'')) fail('Mono AI archive fetches must omit credentials and reject redirects');
      if (!html.includes('raw.length>220000')) fail('Mono AI must bound locally restored chat history before parsing');
      if (!html.includes('role="log" aria-live="polite"')) fail('Mono AI chat must expose accessible live conversation updates');
      if (!html.includes('id="status" role="status" aria-live="polite"')) fail('Mono AI archive status must be announced accessibly');
      if (html.includes('const asksForNames=')) fail('Mono AI must not use a hard-coded episode-specific answer for follow-up questions');
      if (!html.includes('return u.origin===location.origin?u.href:null')) fail('Mono AI source links must stay on the app origin');
      if (!html.includes('const relative=ep.src.slice(2)')) fail('Mono AI must validate relative episode paths without rejecting the ./ prefix');
      if (!html.includes('indexed.size!==knowledge.episodes.length')) fail('Mono AI must reject duplicate knowledge episode IDs');
      if (!html.includes('item.text.slice(0,4000)')) fail('Mono AI history entries must be length-limited');
      if (!html.includes("if(aiReady&&$('#aiConsent').checked)")) fail('Cloud AI requests must require explicit user opt-in');
      if (!html.includes("credentials:'omit',redirect:'error'")) fail('Cloud AI requests must omit credentials and reject redirects');
      if (!html.includes('function isConversationStarter(value)')) fail('Mono AI must not mistake greetings and capability questions for archive queries');
      if (!html.includes("split(/[!?.,…]+/)") || !html.includes("phrases.includes(part)")) fail('Mono AI must normalize mixed greeting and capability messages');
      if (!html.includes("https://") || !html.includes("hostname.endsWith('.workers.dev')")) fail('Mono AI must restrict configured model endpoints to HTTPS Workers domains');
    }
    const scripts = [...html.matchAll(/<script\b[^>]*>([\s\S]*?)<\/script>/gi)];
    for (let index = 0; index < scripts.length; index++) {
      const source = scripts[index][1].trim().replace(/^import\s+.*?;\s*/gm, '');
      if (!source) continue;
      try { new Script(source, { filename: `${htmlFile}#inline-script-${index + 1}` }); }
      catch (error) { fail(`JavaScript syntax error in ${htmlFile} script ${index + 1}: ${error.message}`); }
    }
  } catch (error) { fail(`Could not validate ${htmlFile}: ${error.message}`); }
}


const knowledgeBuilder = await readFile(path.join(root, 'scripts/build-knowledge.mjs'), 'utf8');
if (!knowledgeBuilder.includes('const MAX_MANIFEST_BYTES = 1024 * 1024')) fail('Knowledge builder must cap manifest JSON size');
if (!knowledgeBuilder.includes('const MAX_NARRATION_BYTES = 4 * 1024 * 1024')) fail('Knowledge builder must cap narration JSON size');
if (!knowledgeBuilder.includes('const SAFE_ID = /^[a-z0-9][a-z0-9-]*$/')) fail('Knowledge builder must validate episode IDs before resolving narration paths');
if (!knowledgeBuilder.includes('if (seenIds.has(show.id))')) fail('Knowledge builder must reject duplicate published episode IDs');
if (!knowledgeBuilder.includes('MAX_SEGMENTS_PER_EPISODE')) fail('Knowledge builder must cap narration segment counts');
if (!knowledgeBuilder.includes('segment.text.length > MAX_SEGMENT_CHARS')) fail('Knowledge builder must cap narration segment text length');
if (!knowledgeBuilder.includes('await stat(absolute)')) fail('Knowledge builder must check JSON file size before reading it into memory');

const audioGenerator = await readFile(path.join(root, 'scripts/generate-audio.mjs'), 'utf8');
if (!audioGenerator.includes('async function readLimitedAudio(response, maxBytes)')) fail('TTS generator must bound streamed audio responses');
if (!audioGenerator.includes('readLimitedAudio(response, 8 * 1024 * 1024)')) fail('TTS generator must cap generated MP3 response size');
if (!audioGenerator.includes('if (!scene) throw')) fail('TTS generator must reject narration scenes missing from voice map');
if (!audioGenerator.includes('segment.text.length > 5000')) fail('TTS generator must cap narration segment length');
if (audioGenerator.includes('response.text()')) fail('TTS generator must not buffer an unbounded provider error response');
const readinessScript = await readFile(path.join(root, 'scripts/report-audio-readiness.mjs'), 'utf8');
if (!readinessScript.includes('relative !== expected')) fail('Audio readiness report must reject paths that do not match their scene ID');
if (!readinessScript.includes('file.startsWith(`${episodeRoot}${path.sep}`)')) fail('Audio readiness report must prevent paths escaping the episode directory');
if (!readinessScript.includes("/^[a-z0-9][a-z0-9-]*$/i.test(episodeId)")) fail('Audio readiness report must validate episode IDs before filesystem access');

if (process.exitCode) process.exit(process.exitCode);
console.log(`✓ Catalog valid: ${publishedIds.size} published episode(s), ${knowledgeIds.size} indexed episode(s).`);
