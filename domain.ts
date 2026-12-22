export const modes = ['en-ru','ru-en','context'] as const;
export type Mode=typeof modes[number];
export const modeNames:Record<Mode,string>={'en-ru':'English → перевод','ru-en':'Перевод → English',context:'Контекст'};
export type Fields={english:string;translation:string;pos:string;example:string;exampleTranslation:string;note:string;category:string};
export const emptyFields:Fields={english:'',translation:'',pos:'',example:'',exampleTranslation:'',note:'',category:''};
export type Settings={newLimit:number;theme:'light'|'dark'|'system'};
export const defaultSettings:Settings={newLimit:10,theme:'system'};
export type Grade=1|2|3|4;
export type EventBase={id:string;wordId:string;mode:Mode;at:Date;grade:Grade;firstForWord:boolean;firstForCard:boolean};
export type WordBase=Fields & {id:string;createdAt:Date;updatedAt:Date};
export function cleanFields(fields:Fields):Fields{return Object.fromEntries(Object.keys(emptyFields).map(k=>[k,fields[k as keyof Fields].trim()])) as Fields;}
export function cloze(word:Pick<Fields,'english'|'example'>):string|null{
 const phrase=word.english.trim(); const example=word.example.trim(); if(!phrase||!example)return null;
 const pattern=phrase.split(/\s+/u).map(x=>x.replace(/[.*+?^${}()|[\]\\]/g,'\\$&')).join('\\s+');
 const re=new RegExp('(^|[^\\p{L}\\p{N}])('+pattern+')(?=$|[^\\p{L}\\p{N}])','giu');
 const masked=example.replace(re,(_whole,before:string)=>before+'_____'); return masked===example?null:masked;
}
export const activeModes=(w:Fields):Mode[]=>cloze(w)?[...modes]:['en-ru','ru-en'];
export function localDay(d:Date){return `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`;}
export function daySeries(events:EventBase[],days:number,now=new Date()){
 const map=new Map<string,{day:string;total:number;success:number;forgot:number}>();
 for(let i=days-1;i>=0;i--){const d=new Date(now);d.setDate(d.getDate()-i);const day=localDay(d);map.set(day,{day,total:0,success:0,forgot:0});}
 for(const e of events){if(+e.at>+now)continue;const row=map.get(localDay(e.at));if(row){row.total++;if(e.grade===1)row.forgot++;else row.success++;}}
 return [...map.values()];
}
export function parseCSV(text:string):string[][]{
 text=text.replace(/^\uFEFF/,''); const first=text.split(/\r?\n/,1)[0]; let quoted=false,commas=0,semis=0,tabs=0;
 for(const c of first){if(c==='"')quoted=!quoted;else if(!quoted){if(c===',')commas++;if(c===';')semis++;if(c==='\t')tabs++;}}
 const sep=tabs>commas&&tabs>semis?'\t':semis>commas?';':',';const rows:string[][]=[];let row:string[]=[],field='',inQuote=false,closed=false;
 const push=()=>{row.push(field);field='';closed=false;}; const finish=()=>{push();if(row.some(x=>x.trim()))rows.push(row);row=[];};
 for(let i=0;i<text.length;i++){const c=text[i];if(inQuote){if(c==='"'){if(text[i+1]==='"'){field+='"';i++;}else{inQuote=false;closed=true;}}else field+=c;continue;}
 if(c===sep){push();continue;}if(c==='\n'||c==='\r'){if(c==='\r'&&text[i+1]==='\n')i++;finish();continue;}
 if(c==='"'&&!field&&!closed){inQuote=true;continue;}if(closed){if(c===' '||c==='\t')continue;throw Error('Некорректный CSV после кавычек.');}if(c==='"')throw Error('Кавычки в CSV должны быть экранированы.');field+=c;}
 if(inQuote)throw Error('В CSV есть незакрытая кавычка.');if(field||row.length||closed)finish();return rows;
}
export function csvFields(text:string):Fields[]{const rows=parseCSV(text);if(!rows.length)throw Error('Пустой CSV.');const aliases:Record<string,keyof Fields>={english:'english',word:'english','слово':'english',translation:'translation','перевод':'translation',pos:'pos','часть речи':'pos',example:'example','пример':'example',exampletranslation:'exampleTranslation','перевод примера':'exampleTranslation',note:'note','заметка':'note',category:'category','категория':'category'};
 const headers=rows[0].map(x=>aliases[x.trim().toLowerCase().replaceAll('_','').replaceAll(' ','')]??aliases[x.trim().toLowerCase()]);
 if(!headers.includes('english')||!headers.includes('translation'))throw Error('Первая строка CSV должна содержать english и translation.');
 return rows.slice(1).map((r,i)=>{if(r.length!==headers.length)throw Error(`Строка ${i+2}: неверное число полей.`);const f={...emptyFields};headers.forEach((k,j)=>{if(k)f[k]=r[j]??'';});const clean=cleanFields(f);if(!clean.english||!clean.translation)throw Error(`Строка ${i+2}: отсутствует слово или перевод.`);return clean;});}
