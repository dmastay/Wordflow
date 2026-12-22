import { DefaultScheduler, Rating } from 'ts-fsrs';
import {activeModes, cleanFields, localDay, modes, type Mode,type Grade,type Fields,type WordBase,type EventBase,type Settings} from './domain';
export const makeScheduler=()=>DefaultScheduler({version:'FSRS-7',desiredRetention:0.9,enableFuzz:false});
export type Scheduler=Awaited<ReturnType<typeof makeScheduler>>;
export type Card=ReturnType<Scheduler['newCard']>;
export type ReviewLog=ReturnType<Scheduler['review']>['revlog'];
export type Word=WordBase & {cards:Record<Mode,Card>};
export type Review=EventBase & {revlog:ReviewLog;nextDue:Date};
export type Data={words:Word[];reviews:Review[];settings:Settings;revision:number};
export const ratings={1:Rating.Again,2:Rating.Hard,3:Rating.Good,4:Rating.Easy} as const;
export function newWord(s:Scheduler,fields:Fields,now=new Date(),id:string=crypto.randomUUID()):Word{
 const f=cleanFields(fields);if(!f.english||!f.translation)throw Error('Введите слово и перевод.');
 const cards=Object.fromEntries(modes.map(m=>[m,s.newCard({cardId:`${id}:${m}`,now})])) as Record<Mode,Card>;
 return {...f,id,createdAt:now,updatedAt:now,cards};
}
export function editWord(w:Word,fields:Fields,now=new Date()):Word{const f=cleanFields(fields);if(!f.english||!f.translation)throw Error('Введите слово и перевод.');return {...w,...f,updatedAt:now};}
export type Item={word:Word;mode:Mode;card:Card};
export function items(words:Word[],filter:Mode|'all'='all'):Item[]{return words.flatMap(word=>activeModes(word).filter(m=>filter==='all'||m===filter).map(mode=>({word,mode,card:word.cards[mode]})));}
export function queue(data:Data,filter:Mode|'all',allowNew:boolean,now=new Date()):Item[]{
 const all=items(data.words,filter);const due=all.filter(x=>x.card.reps>0&&+x.card.dueAt<=+now).sort((a,b)=>+a.card.dueAt-+b.card.dueAt);
 if(due.length||!allowNew||items(data.words).some(x=>x.card.reps>0&&+x.card.dueAt<=+now))return due;
 const introduced=new Set(data.reviews.filter(e=>e.firstForWord&&localDay(e.at)===localDay(now)&&+e.at<=+now).map(e=>e.wordId));
 const seen=new Set(data.reviews.map(e=>e.wordId)); let remaining=Math.max(0,data.settings.newLimit-introduced.size);const allowed=new Set<string>();
 const fresh=all.filter(x=>x.card.reps===0).sort((a,b)=>+a.word.createdAt-+b.word.createdAt);
 return fresh.filter(x=>{const id=x.word.id;if(seen.has(id)||allowed.has(id))return true;if(!remaining)return false;remaining--;allowed.add(id);return true;});
}
export function applyReview(s:Scheduler,data:Data,wordId:string,mode:Mode,grade:Grade,now=new Date()):Data{
 const w=data.words.find(x=>x.id===wordId);if(!w||!activeModes(w).includes(mode)||!ratings[grade])throw Error('Карточка недоступна.');const c=w.cards[mode];
 if(c.reps>0&&+c.dueAt>+now)throw Error('Время повторения ещё не наступило.');if(c.lastReviewAt&&+c.lastReviewAt>+now)throw Error('Проверьте системное время.');
 const firstForWord=!data.reviews.some(e=>e.wordId===wordId);if(firstForWord&&!queue(data,'all',true,now).some(x=>x.word.id===wordId))throw Error('Сначала повторите карточки или проверьте дневной лимит.');
 const {card,revlog}=s.review({card:c,grade:ratings[grade],now});
 const review:Review={id:crypto.randomUUID(),wordId,mode,at:now,grade,firstForWord,firstForCard:c.reps===0,revlog,nextDue:card.dueAt};
 return {...data,words:data.words.map(x=>x.id===wordId?{...x,cards:{...x.cards,[mode]:card}}:x),reviews:[...data.reviews,review]};
}
export function stats(data:Data,now=new Date()){
 const all=items(data.words), due=all.filter(x=>x.card.reps>0&&+x.card.dueAt<=+now);
 const end=new Date(now);end.setHours(23,59,59,999);const today=all.filter(x=>x.card.reps>0&&+x.card.dueAt<=+end);
 const seen=new Set(data.reviews.map(e=>e.wordId));const last=new Map<string,Review>();for(const e of data.reviews){const k=e.wordId+':'+e.mode;if(!last.has(k)||+last.get(k)!.at<=+e.at)last.set(k,e);}
 const weak=data.words.filter(w=>activeModes(w).some(m=>{const c=w.cards[m];return c.reps>0&&(last.get(w.id+':'+m)?.grade===1||c.difficulty>=8||c.lapses>=2);}));
 const learned=data.words.filter(w=>activeModes(w).every(m=>w.cards[m].scheduleStatus==='review'&&w.cards[m].stability>=21));
 const categories=new Map<string,number>();for(const w of data.words){const key=w.category||'Без категории';categories.set(key,(categories.get(key)||0)+1);}
 return {due:due.length,dueWords:new Set(due.map(x=>x.word.id)).size,todayWords:new Set(today.map(x=>x.word.id)).size,newWords:data.words.filter(w=>!seen.has(w.id)).length,learned:learned.length,weak,success:data.reviews.filter(e=>e.grade!==1).length,forgot:data.reviews.filter(e=>e.grade===1).length,forgotWords:new Set(data.reviews.filter(e=>e.grade===1).map(e=>e.wordId)).size,categories:[...categories].sort((a,b)=>b[1]-a[1]),fresh:all.filter(x=>x.card.reps===0).length};
}
