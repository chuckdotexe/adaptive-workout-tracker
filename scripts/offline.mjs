import fs from 'node:fs';import crypto from 'node:crypto';
const assets=fs.readdirSync('out',{recursive:true}).filter(f=>fs.statSync('out/'+f).isFile()&&(/\.(js|css|html|webmanifest|png|svg)$/.test(f))).map(f=>'/'+f.replaceAll('\\','/'));
const routes=assets.filter(f=>f.endsWith('/index.html')).map(f=>f.replace(/index\.html$/,''));
const files=[...new Set([...assets,...routes,'/'])];
const base=process.env.NEXT_PUBLIC_BASE_PATH||'';const urls=files.map(f=>base+f);const key='workout-'+crypto.createHash('sha256').update(assets.map(f=>fs.readFileSync('out'+f)).join('')).digest('hex').slice(0,12);
fs.writeFileSync('out/sw.js',`const CACHE=${JSON.stringify(key)};self.addEventListener('install',e=>{e.waitUntil(caches.open(CACHE).then(c=>c.addAll(${JSON.stringify(urls)})))});self.addEventListener('activate',e=>{e.waitUntil(caches.keys().then(keys=>Promise.all(keys.filter(k=>k.startsWith('workout-')&&k!==CACHE).map(k=>caches.delete(k)))))});self.addEventListener('fetch',e=>{if(e.request.method==='GET'&&new URL(e.request.url).origin===self.location.origin)e.respondWith(caches.match(e.request).then(hit=>hit||fetch(e.request)))});`);
