import assert from 'node:assert/strict';
import { findInArchive } from '../assets/mono-ai-search.mjs';
const episode={id:'mono-news-001',title:'MonoNews: все игроки города Бон собрались',category:'Mono News',description:'Первый выпуск Mono News.',segments:[
{id:'title',title:'Заставка',text:'Всем привет! С вами MonoNews, и это главные новости города Бон!'},
{id:'anchor',title:'Главная новость',text:'Сегодня в нашем городе случилось важное событие: все игроки снова собрались вместе, как это было раньше!'},
{id:'photo-1',title:'Команда города Бон',text:'А вот и они. Вся команда города Бон в одном кадре!'},
{id:'photo-2',title:'Участники встречи',text:'Кролики, слайм и отличное настроение. Вот это команда!'},
{id:'photo-3',title:'Встреча игроков',text:'Давно мы вместе не играли, и вот снова все в сборе. Музыка, яркие цвета и хорошая компания!'},
{id:'photo-4',title:'Завершение истории',text:'Пусть такие встречи будут почаще. Спасибо каждому, кто пришёл!'}]};
const first=findInArchive([episode],'Кто собрался в городе Бон?');
assert.ok(first&&first.segments.some(s=>s.id==='photo-1'),'team scene must be included');
assert.ok(!first.segments.some(s=>s.id==='photo-4'),'unrelated ending must be excluded');
const follow=findInArchive([episode],'А кто именно?',episode);
assert.ok(follow&&follow.segments.some(s=>s.id==='photo-1'),'contextual follow-up must retain episode context');
const meeting=findInArchive([episode],'Что было на встрече игроков?');
assert.ok(meeting&&meeting.segments.some(s=>s.id==='photo-3'),'meeting scene must be included');
assert.equal(findInArchive([episode],'Какая погода завтра?'),null,'unknown question must not invent an answer');
console.log('✓ Mono AI search tests passed.');
