const STOP = new Set(['это','как','что','где','когда','для','или','его','ее','они','она','оно','был','была','были','есть','про','при','над','под','вот','так','все','всех','этот','эта','эти','мне','тебе','мой','моя','мое','мы','вы','ты','я','и','а','в','во','на','по','из','к','ко','с','со','у','о','об','от','до','за','не','но','же','ли','кто','именно']);
const normalize = value => String(value || '').toLocaleLowerCase('ru-RU').replace(/ё/g,'е').replace(/[^а-яa-z0-9\s-]/gi,' ').split(/\s+/).filter(word => word.length > 1 && !STOP.has(word));
function matches(word, tokens) {
 return tokens.some(token => { if(token===word)return true; let same=0; while(same<word.length&&same<token.length&&word[same]===token[same])same++; return same>=Math.min(4,Math.max(3,Math.min(word.length,token.length)-1)); });
}
function scoreEpisode(ep,words,question) {
 const q=normalize(question);
 const rawQuestion=String(question).toLocaleLowerCase('ru-RU');
 const peopleQuestion=(q.includes('кто')||/кто/.test(rawQuestion))&&(q.some(w=>/собрал|встреч|вместе|сбор/.test(w))||/(кто именно|кто там|кто был|кто были)/.test(rawQuestion));
 const gatheringQuestion=q.some(w=>/встреч|собрал|сбор|команд/.test(w));
 return (ep.segments||[]).map((segment,index)=>{
  const title=normalize(segment.title),body=normalize(segment.text),meta=normalize([ep.title,ep.category,ep.description].join(' '));
  let score=0,matched=0;
  for(const word of words){let weight=matches(word,title)?8:matches(word,body)?4:matches(word,meta)?1:0;if(weight){score+=weight;matched++;}}
  if(peopleQuestion&&matched>0){if(title.some(w=>/команд/.test(w))&&words.some(word=>matches(word,title)))score+=10;if(title.some(w=>/участник/.test(w))&&words.some(word=>matches(word,title)))score+=8;if(title.some(w=>/встреч/.test(w))&&words.some(word=>matches(word,title)))score+=6;if(body.some(w=>/команд|игрок/.test(w)))score+=3;if(body.some(w=>/собрал|сбор/.test(w)))score+=2;}
  else if(gatheringQuestion&&title.some(w=>/встреч|команд/.test(w)))score+=4;
  return {ep,segment,score,matched,index};
 }).filter(hit=>hit.matched>0||(peopleQuestion&&hit.score>0));
}
export function findInArchive(episodes,question,lastEpisode=null){
 const words=normalize(question),raw=String(question||'').toLocaleLowerCase('ru-RU');
 const contextualWho=/кто\s+(именно|там|был|были)|имена\s+(участник|игрок)|как\s+зовут/.test(raw);
 const contextualGathering=/встреч|собрал|вместе|команд/.test(raw);
 const effectiveWords=words.length?words:(contextualWho?['команда','участники']:[]);
 if(contextualWho&&lastEpisode){
  const contextualSegments=(lastEpisode.segments||[]).filter(segment=>/команд|участник|встреч/i.test(segment.title||'')).slice(0,2);
  if(contextualSegments.length)return {ep:lastEpisode,segments:contextualSegments,text:contextualSegments.map(segment=>segment.text).join(' ')};
 }
 if(!effectiveWords.length&&!contextualGathering)return null;
 const sourceEpisodes=lastEpisode&&(contextualWho||contextualGathering)?[lastEpisode,...episodes.filter(ep=>ep.id!==lastEpisode.id)]:episodes;
 let hits=sourceEpisodes.flatMap(ep=>scoreEpisode(ep,effectiveWords,question));
 if(!hits.length&&lastEpisode)hits=scoreEpisode(lastEpisode,effectiveWords,question);
 if(!hits.length)return null;
 const min=Math.max(1,Math.ceil(effectiveWords.length*.3));
 hits=hits.filter(hit=>hit.matched>=min||hit.score>=10);
 if(!hits.length)return null;
 hits.sort((a,b)=>b.score-a.score||b.matched-a.matched||a.index-b.index);
 const best=hits[0],chosen=hits.filter(hit=>hit.ep.id===best.ep.id&&hit.score>=best.score-4).sort((a,b)=>a.index-b.index).slice(0,3);
 return {ep:best.ep,segments:chosen.map(hit=>hit.segment),text:[...new Set(chosen.map(hit=>hit.segment.text))].join(' ')};
}
