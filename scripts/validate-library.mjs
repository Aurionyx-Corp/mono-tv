import { access, readFile } from 'node:fs/promises';
import path from 'node:path';
import { Script } from 'node:vm';

const root = process.cwd();
const readJson = async file => JSON.parse(await readFile(path.join(root, file), 'utf8'));
const fail = message => { console.error(`✖ ${message}`); process.exitCode = 1; };

let manifest, knowledge;
try {
  manifest = await readJson('data/manifest.json');
  knowledge = await readJson('data/knowledge.json');
} catch (error) {
  console.error('Could not read catalog JSON:', error.message);
  process.exit(1);
}

if (!Array.isArray(manifest.shows)) fail('manifest.shows must be an array');
const ids = new Set();
for (const show of manifest.shows || []) {
  if (!show?.id || !show?.title || !show?.src) { fail('Every show needs id, title and src'); continue; }
  if (ids.has(show.id)) fail(`Duplicate episode id: ${show.id}`);
  ids.add(show.id);
  if (!/^[a-z0-9][a-z0-9-]*$/i.test(show.id)) fail(`Unsafe episode id: ${show.id}`);
  if (show.status === 'СКРЫТ') continue;
  if (/^https?:\/\//i.test(show.src)) continue;
  const relative = show.src.replace(/^\.\//, '');
  if (relative.startsWith('/') || relative.split('/').includes('..')) { fail(`Unsafe source path for ${show.id}: ${show.src}`); continue; }
  try { await access(path.join(root, relative)); }
  catch { fail(`Episode file not found for ${show.id}: ${relative}`); }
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

for (const htmlFile of ['index.html', 'mono-ai.html']) {
  try {
    const html = await readFile(path.join(root, htmlFile), 'utf8');
    const scripts = [...html.matchAll(/<script\\b[^>]*>([\\s\\S]*?)<\\/script>/gi)];
    for (let index = 0; index < scripts.length; index++) {
      const source = scripts[index][1].trim();
      if (!source) continue;
      try { new Script(source, { filename: `${htmlFile}#inline-script-${index + 1}` }); }
      catch (error) { fail(`JavaScript syntax error in ${htmlFile} script ${index + 1}: ${error.message}`); }
    }
  } catch (error) { fail(`Could not validate ${htmlFile}: ${error.message}`); }
}

if (process.exitCode) process.exit(process.exitCode);
console.log(`✓ Catalog valid: ${publishedIds.size} published episode(s), ${knowledgeIds.size} indexed episode(s).`);
