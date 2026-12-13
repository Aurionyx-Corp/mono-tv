import { readFile, stat, writeFile } from 'node:fs/promises';
import path from 'node:path';

const root = process.cwd();
const MAX_MANIFEST_BYTES = 1024 * 1024;
const MAX_NARRATION_BYTES = 4 * 1024 * 1024;
const MAX_PUBLISHED_EPISODES = 200;
const MAX_SEGMENTS_PER_EPISODE = 200;
const MAX_SEGMENT_CHARS = 5000;
const SAFE_ID = /^[a-z0-9][a-z0-9-]*$/;

async function readJsonLimited(file, maxBytes) {
  const absolute = path.resolve(root, file);
  const info = await stat(absolute);
  if (!info.isFile() || info.size > maxBytes) {
    throw new Error(`${file} must be a regular file no larger than ${maxBytes} bytes`);
  }
  return JSON.parse(await readFile(absolute, 'utf8'));
}

const manifest = await readJsonLimited('data/manifest.json', MAX_MANIFEST_BYTES);
if (!manifest || !Array.isArray(manifest.shows)) {
  throw new Error('data/manifest.json must contain a shows array');
}

const published = manifest.shows.filter(show => show && show.id && show.status !== 'СКРЫТ');
if (published.length > MAX_PUBLISHED_EPISODES) {
  throw new Error(`Published catalog exceeds ${MAX_PUBLISHED_EPISODES} episodes`);
}

const episodes = [];
const seenIds = new Set();
const sourceFiles = ['data/manifest.json'];

for (const show of published) {
  if (typeof show.id !== 'string' || !SAFE_ID.test(show.id)) {
    throw new Error(`Invalid published episode ID: ${String(show.id)}`);
  }
  if (seenIds.has(show.id)) {
    throw new Error(`Duplicate published episode ID: ${show.id}`);
  }
  seenIds.add(show.id);

  const narrationPath = `data/narration/${show.id}.json`;
  let narration = null;
  try {
    narration = await readJsonLimited(narrationPath, MAX_NARRATION_BYTES);
    sourceFiles.push(narrationPath);
  } catch (error) {
    if (error.code !== 'ENOENT') throw error;
  }

  if (narration !== null && !Array.isArray(narration.segments)) {
    throw new Error(`${narrationPath} must contain a segments array`);
  }
  if ((narration?.segments?.length || 0) > MAX_SEGMENTS_PER_EPISODE) {
    throw new Error(`${narrationPath} exceeds ${MAX_SEGMENTS_PER_EPISODE} segments`);
  }

  const segmentTitles = {
    title: 'Заставка',
    anchor: 'Главная новость',
    'photo-1': 'Команда города Бон',
    'photo-2': 'Участники встречи',
    'photo-3': 'Встреча игроков',
    'photo-4': 'Завершение истории',
    outro: 'Финал'
  };
  const segments = Array.isArray(narration?.segments)
    ? narration.segments.map((segment, index) => {
        if (!segment || typeof segment.id !== 'string' || !SAFE_ID.test(segment.id)) {
          throw new Error(`${narrationPath} segment ${index + 1} has an invalid ID`);
        }
        if (typeof segment.text !== 'string' || !segment.text.trim() || segment.text.length > MAX_SEGMENT_CHARS) {
          throw new Error(`${narrationPath} segment ${segment.id} must contain 1-${MAX_SEGMENT_CHARS} characters of text`);
        }
        return {
          id: segment.id,
          title: typeof segment.title === 'string' && segment.title.trim()
            ? segment.title.slice(0, 160)
            : segmentTitles[segment.id] || segment.id,
          text: segment.text
        };
      })
    : [{
        id: 'overview',
        title: 'Описание выпуска',
        text: show.description || show.title
      }];

  episodes.push({
    id: show.id,
    title: String(show.title || show.id).slice(0, 240),
    category: String(show.category || '').slice(0, 100),
    date: String(show.date || '').slice(0, 40),
    description: String(show.description || '').slice(0, 1200),
    source: String(show.src || '').replace(/^\.\//, ''),
    segments
  });
}

const knowledge = {
  version: 1,
  generatedFrom: sourceFiles,
  policy: {
    scope: 'published_catalog_materials',
    answerOnlyFromSources: true,
    showSourceEpisode: true,
    unknownAnswer: 'В опубликованных материалах Mono TV я пока не нашёл подтверждения. Попробуй переформулировать вопрос или выбрать другой выпуск.'
  },
  episodes
};

await writeFile(path.join(root, 'data/knowledge.json'), JSON.stringify(knowledge, null, 2) + '\n');
console.log(`Generated knowledge for ${episodes.length} published episode(s).`);
