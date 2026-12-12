import { access, mkdir, readFile, readdir, rename, unlink, writeFile } from 'node:fs/promises';
import path from 'node:path';

const root = process.cwd();
const key = process.env.SPEECH_KEY || process.env.AZURE_SPEECH_KEY;
const region = process.env.SPEECH_REGION || process.env.AZURE_SPEECH_REGION;
if (!key || !region) {
  console.error('Set SPEECH_KEY and SPEECH_REGION in your local environment. Never commit these values.');
  process.exit(1);
}
if (!/^[a-z0-9-]+$/i.test(region)) {
  console.error('SPEECH_REGION must be a valid Azure region identifier.');
  process.exit(1);
}

const voiceCast = JSON.parse(await readFile(path.join(root, 'data/voice-cast.json'), 'utf8'));
const force = process.argv.includes('--force');
const requestedId = process.argv.slice(2).find(value => !value.startsWith('--'));
if (requestedId && !/^[a-z0-9][a-z0-9-]*$/i.test(requestedId)) throw new Error('Episode ID must contain only letters, numbers, and hyphens.');
const narrationDir = path.resolve(root, 'data/narration');
const files = requestedId ? [`${requestedId}.json`] : (await readdir(narrationDir)).filter(file => /^[a-z0-9][a-z0-9-]*\.json$/i.test(file));
const endpoint = `https://${region}.tts.speech.microsoft.com/cognitiveservices/v1`;
const outputFormat = 'audio-24khz-160kbitrate-mono-mp3';
async function readLimitedAudio(response, maxBytes) {
  const reader = response.body?.getReader?.();
  if (!reader) throw new Error('Streaming audio response is unavailable; refusing an unbounded download.');
  const chunks = [];
  let total = 0;
  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      total += value.byteLength;
      if (total > maxBytes) {
        await reader.cancel();
        throw new Error(`Speech response exceeds the ${maxBytes} byte safety limit.`);
      }
      chunks.push(Buffer.from(value));
    }
  } catch (error) {
    try { await reader.cancel(); } catch {}
    throw error;
  } finally {
    reader.releaseLock?.();
  }
  return Buffer.concat(chunks, total);
}

const escapeXml = value => String(value).replace(/[&<>"']/g, char => ({
  '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&apos;'
}[char]));

let generated = 0, skipped = 0;
for (const file of files) {
  const narration = JSON.parse(await readFile(path.join(narrationDir, file), 'utf8'));
  const episodeId = narration.episodeId;
  if (!episodeId || !/^[a-z0-9][a-z0-9-]*$/i.test(episodeId)) throw new Error(`Invalid episode ID in ${file}`);
  if (path.parse(file).name !== episodeId) throw new Error(`Narration filename must match episode ID: ${file}`);
  if (!Array.isArray(narration.segments) || narration.segments.length === 0) throw new Error(`Narration file has no segments: ${file}`);
  const episodeVoices = voiceCast.episodes?.[episodeId];
  if (!episodeVoices || !Array.isArray(episodeVoices.scenes)) throw new Error(`No voice-cast scene map for ${episodeId}`);
  const sceneMap = new Map(episodeVoices.scenes.map(scene => [scene.id, scene]));
  const episodeDir = path.resolve(root, 'shows', episodeId);
  await mkdir(episodeDir, { recursive: true });

  for (const segment of narration.segments || []) {
    if (!segment.id || !/^[a-z0-9][a-z0-9-]*$/i.test(segment.id) ||
        typeof segment.text !== 'string' || !segment.text.trim() || segment.text.length > 5000) {
      throw new Error(`Invalid narration segment or text length in ${file}`);
    }
    const scene = sceneMap.get(segment.id);
    if (!scene) throw new Error(`Narration scene is missing from voice-cast map: ${episodeId}/${segment.id}`);
    const voiceId = segment.voiceId || scene?.voice || episodeVoices.defaultVoice || voiceCast.voices?.male?.id;
    const voice = Object.values(voiceCast.voices || {}).find(item => item.id === voiceId);
    if (!voice?.providerVoice) throw new Error(`Voice "${voiceId}" is not configured for ${episodeId}/${segment.id}`);

    const audioRelative = scene?.audio || `./audio/${segment.id}.mp3`;
    if (typeof audioRelative !== 'string' || !/^\.\/audio\/[a-z0-9][a-z0-9-]*\.mp3$/i.test(audioRelative)) {
      throw new Error(`Audio output must be an MP3 file inside ./audio for ${episodeId}/${segment.id}`);
    }
    if (path.parse(audioRelative).name !== segment.id) throw new Error(`Audio filename must match scene ID for ${episodeId}/${segment.id}`);
    const outputPath = path.resolve(episodeDir, audioRelative);
    if (!outputPath.startsWith(episodeDir + path.sep)) throw new Error(`Audio path escapes episode directory for ${episodeId}/${segment.id}`);
    await mkdir(path.dirname(outputPath), { recursive: true });
    const displayPath = path.relative(root, outputPath).split(path.sep).join('/');
    if (!force) {
      try { await access(outputPath); skipped++; console.log(`↷ Exists: ${displayPath} (use --force to replace)`); continue; }
      catch {}
    }

    const ssml = `<speak version="1.0" xmlns="http://www.w3.org/2001/10/synthesis" xml:lang="${escapeXml(narration.locale || voiceCast.locale || 'ru-RU')}"><voice name="${escapeXml(voice.providerVoice)}">${escapeXml(segment.text)}</voice></speak>`;
    const response = await fetch(endpoint, {
      method: 'POST',
      headers: {
        'Ocp-Apim-Subscription-Key': key,
        'Content-Type': 'application/ssml+xml',
        'X-Microsoft-OutputFormat': outputFormat,
        'User-Agent': 'MonoTV-AudioGenerator'
      },
      body: ssml,
      signal: AbortSignal.timeout(60000)
    });
    if (!response.ok) {
      const detail = (response.headers.get('content-type') || 'no response detail').slice(0, 120);
      throw new Error(`Speech request failed for ${episodeId}/${segment.id}: HTTP ${response.status} ${detail}`);
    }
    const contentType = (response.headers.get('content-type') || '').toLowerCase();
    if (!contentType.includes('audio/mpeg')) throw new Error(`Speech provider returned an unexpected content type for ${episodeId}/${segment.id}: ${contentType || 'missing'}`);
    const declaredLength = Number(response.headers.get('content-length') || 0);
    if (declaredLength > 8 * 1024 * 1024) throw new Error(`Speech response is too large for ${episodeId}/${segment.id}`);
    const audio = await readLimitedAudio(response, 8 * 1024 * 1024);
    const hasId3 = audio.length >= 3 && audio.subarray(0, 3).toString('ascii') === 'ID3';
    const hasMpegFrame = audio.length >= 2 && audio[0] === 0xff && (audio[1] & 0xe0) === 0xe0;
    if (audio.length < 100 || (!hasId3 && !hasMpegFrame)) throw new Error(`Speech provider did not return a valid MP3 for ${episodeId}/${segment.id}`);
    const temporaryPath = `${outputPath}.${process.pid}.tmp`;
    try {
      await writeFile(temporaryPath, audio, { flag: 'wx' });
      await rename(temporaryPath, outputPath);
    } catch (error) {
      try { await unlink(temporaryPath); } catch {}
      throw error;
    }
    generated++;
    console.log(`✓ Generated ${displayPath} (${audio.length} bytes)`);
  }
}
console.log(`Finished. Generated: ${generated}; already present: ${skipped}.`);
