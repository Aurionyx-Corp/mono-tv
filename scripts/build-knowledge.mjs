import { readFile, writeFile } from 'node:fs/promises';
import path from 'node:path';

const root = process.cwd();
const readJson = async file => JSON.parse(await readFile(path.join(root, file), 'utf8'));
const manifest = await readJson('data/manifest.json');
if (!Array.isArray(manifest.shows)) throw new Error('data/manifest.json must contain a shows array');

const published = manifest.shows.filter(show => show && show.id && show.status !== 'СКРЫТ');
const episodes = [];

for (const show of published) {
  const narrationPath = `data/narration/${show.id}.json`;
  let narration = null;
  try {
    narration = await readJson(narrationPath);
  } catch (error) {
    if (error.code !== 'ENOENT') throw error;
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
    ? narration.segments
        .filter(segment => segment && segment.id && segment.text)
        .map(segment => ({
          id: segment.id,
          title: segment.title || segmentTitles[segment.id] || segment.id,
          text: segment.text
        }))
    : [{
        id: 'overview',
        title: 'Описание выпуска',
        text: show.description || show.title
      }];

  episodes.push({
    id: show.id,
    title: show.title,
    category: show.category || '',
    date: show.date || '',
    description: show.description || '',
    source: String(show.src || '').replace(/^\.\//, ''),
    segments
  });
}

const knowledge = {
  version: 1,
  generatedAt: new Date().toISOString(),
  generatedFrom: ['data/manifest.json', ...published.map(show => `data/narration/${show.id}.json`)],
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
