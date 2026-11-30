import { readdirSync, writeFileSync, readFileSync } from "node:fs";
import { createHash } from "node:crypto";
const assets = readdirSync("dist/assets").map((f) => "/assets/" + f);
const files = [
  "/",
  "/index.html",
  "/icon.svg",
  "/manifest.webmanifest",
  ...assets,
];
const version = createHash("sha256")
  .update(
    files.map((p) => (p === "/" ? "" : readFileSync("dist" + p))).join(""),
  )
  .digest("hex")
  .slice(0, 16);
writeFileSync(
  "dist/sw.js",
  `const CACHE='academy-${version}';const FILES=${JSON.stringify(files)};
self.addEventListener('install',e=>{e.waitUntil(caches.open(CACHE).then(c=>c.addAll(FILES)));});
self.addEventListener('activate',e=>{e.waitUntil(caches.keys().then(keys=>Promise.all(keys.filter(k=>k.startsWith('academy-')&&k!==CACHE).map(k=>caches.delete(k)))).then(()=>self.clients.claim()));});
self.addEventListener('fetch',e=>{const url=new URL(e.request.url);if(e.request.method!=='GET'||url.origin!==self.location.origin)return;if(e.request.mode==='navigate'){e.respondWith(fetch(e.request).catch(()=>caches.match('/index.html')));return;}if(FILES.includes(url.pathname))e.respondWith(caches.match(e.request).then(c=>c||fetch(e.request)));});
`,
);
console.log("Offline shell and lesson bundle:", version);
