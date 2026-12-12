import { access, readFile } from 'node:fs/promises';
import path from 'node:path';

const root = process.cwd();
const voiceCast = JSON.parse(await readFile(path.join(root, 'data/voice-cast.json'), 'utf8'));
let total = 0, ready = 0;
for (const [episodeId, episode] of Object.entries(voiceCast.episodes || {})) {
  for (const scene of episode.scenes || []) {
    total++;
    const relative = scene.audio || `./audio/${scene.id}.mp3`;
    const file = path.resolve(root, 'shows', episodeId, relative);
    try {
      await access(file);
      ready++;
      console.log(`✓ Ready: shows/${episodeId}/${relative.replace(/^\.\//, '')}`);
    } catch {
      console.log(`○ Pending: shows/${episodeId}/${relative.replace(/^\.\//, '')}`);
    }
  }
}
console.log(`Audio readiness: ${ready}/${total} scene files present.`);
