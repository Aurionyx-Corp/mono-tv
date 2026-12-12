import { readFile } from 'node:fs/promises';
import path from 'node:path';

const root = process.cwd();
const voiceCast = JSON.parse(await readFile(path.join(root, 'data/voice-cast.json'), 'utf8'));
let total = 0, ready = 0, pending = 0, invalid = 0;
for (const [episodeId, episode] of Object.entries(voiceCast.episodes || {})) {
  for (const scene of episode.scenes || []) {
    total++;
    const relative = scene.audio || `./audio/${scene.id}.mp3`;
    const file = path.resolve(root, 'shows', episodeId, relative);
    try {
      const audio = await readFile(file);
      const hasId3Header = audio.length >= 3 && audio.subarray(0, 3).toString('ascii') === 'ID3';
      const hasMpegFrame = audio.length >= 2 && audio[0] === 0xff && (audio[1] & 0xe0) === 0xe0;
      if (audio.length < 100 || (!hasId3Header && !hasMpegFrame)) {
        invalid++;
        console.log(`✗ Invalid MP3: shows/${episodeId}/${relative.replace(/^\.\//, '')} (${audio.length} bytes)`);
      } else {
        ready++;
        console.log(`✓ Ready: shows/${episodeId}/${relative.replace(/^\.\//, '')} (${audio.length} bytes)`);
      }
    } catch {
      pending++;
      console.log(`○ Pending: shows/${episodeId}/${relative.replace(/^\.\//, '')}`);
    }
  }
}
console.log(`Audio readiness: ${ready}/${total} valid MP3 files; ${pending} pending; ${invalid} invalid.`);
if (invalid > 0) process.exitCode = 1;
