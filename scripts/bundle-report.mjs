import { readFileSync, statSync } from 'node:fs';
const root = new URL('../dist/', import.meta.url);
let manifest;
try { manifest = JSON.parse(readFileSync(new URL('.vite/manifest.json', root), 'utf8')); }
catch { console.error('Build first: npm run build'); process.exit(1); }
const visited = new Set(), initial = new Set();
function visit(key) {
  if (visited.has(key)) return; visited.add(key);
  const chunk = manifest[key]; if (!chunk) return;
  initial.add(chunk.file); for (const file of chunk.css ?? []) initial.add(file);
  for (const dependency of chunk.imports ?? []) visit(dependency);
}
for (const [key, chunk] of Object.entries(manifest)) if (chunk.isEntry) visit(key);
const sizes = files => [...files].map(file => ({file, bytes:statSync(new URL(file,root)).size})).sort((a,b)=>b.bytes-a.bytes);
const entries = sizes(initial); console.log('Initial JS/CSS files:', entries); console.log('Initial uncompressed bytes:', entries.reduce((a,b)=>a+b.bytes,0));
const all = sizes(new Set(Object.values(manifest).map(chunk=>chunk.file).filter(file=>file.endsWith('.js'))));
console.log('Largest JS chunks:',all.slice(0,15)); console.log('JS chunks > 500 KiB:',all.filter(entry=>entry.bytes>500*1024));
