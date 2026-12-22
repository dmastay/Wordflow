import { defineConfig } from 'vite';
import { readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join, relative } from 'node:path';
import { createHash } from 'node:crypto';
export default defineConfig({base:'./',plugins:[{name:'offline-shell',apply:'build',closeBundle(){
 const root='dist'; const walk=(d:string):string[]=>readdirSync(d,{withFileTypes:true}).flatMap(x=>x.isDirectory()?walk(join(d,x.name)):[join(d,x.name)]);
 const paths=walk(root).filter(p=>!p.endsWith('sw.js')).sort();
 const hash=createHash('sha256'); for(const p of paths){hash.update(p);hash.update(readFileSync(p));}
 const version=hash.digest('hex').slice(0,16); const files=paths.map(p=>'./'+relative(root,p).replaceAll('\\','/'));
 writeFileSync(join(root,'sw.js'),`const PREFIX='wordflow-shell-'; const CACHE=PREFIX+${JSON.stringify(version)}; const FILES=${JSON.stringify(files)}; const absolute=p=>new URL(p,self.registration.scope).href;\nself.addEventListener('install',e=>e.waitUntil(caches.open(CACHE).then(c=>c.addAll(FILES.map(absolute)))));\nself.addEventListener('activate',e=>e.waitUntil((async()=>{for(const k of await caches.keys())if(k.startsWith(PREFIX)&&k!==CACHE)await caches.delete(k);await self.clients.claim();})()));\nself.addEventListener('fetch',e=>{if(e.request.method!=='GET'||!e.request.url.startsWith(self.registration.scope))return;if(e.request.mode==='navigate'){e.respondWith(caches.open(CACHE).then(c=>c.match(absolute('./index.html'))).then(r=>r||fetch(e.request)));return;}if(FILES.map(absolute).includes(e.request.url)){e.respondWith(caches.open(CACHE).then(c=>c.match(e.request)).then(r=>r||fetch(e.request)));}});`);
}}]});
