// Proje sitesini (site/) GitHub Pages için docs/ klasörüne derler: https://codebypinar.github.io/agent-hq-3d/
// Kaynak sayfa Claude artifact'ı olarak da yayınlandığı için HTML başlığı (doctype, charset, viewport, önizleme) burada eklenir.
// Kullanım: npm run site   (site/ değişince çalıştırıp docs/ ile birlikte commit edin)
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const KOK = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const KAYNAK = path.join(KOK, 'site');
const CIKTI = path.join(KOK, 'docs');
const ADRES = 'https://codebypinar.github.io/agent-hq-3d/';

const govde = fs.readFileSync(path.join(KAYNAK, 'index.html'), 'utf8')
  .split(/\r?\n/)
  .filter((s) => !/rel="artifact-thumbnail"|claude:viewport-fit-sides/.test(s))
  .join('\n');
const bas = [
  '<!doctype html>',
  '<html lang="tr">',
  '<head>',
  '<meta charset="utf-8">',
  '<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">',
  '<meta name="description" content="PINAR HQ: Claude Code ajanları için canlı 3B ofis. MCP sunucusu, iki binalı Three.js paneli ve imzalı onay kapısı.">',
  '<meta property="og:title" content="PINAR HQ">',
  '<meta property="og:description" content="Claude Code ajanları için canlı 3B ofis: loft ve üç katlı kampüs, görevler, toplantılar ve imzalı onay kapısı.">',
  `<meta property="og:image" content="${ADRES}medya/kapak.jpg">`,
  `<meta property="og:url" content="${ADRES}">`,
  '<meta name="twitter:card" content="summary_large_image">',
  '<link rel="icon" href="data:,">',
  '</head>',
].join('\n');

fs.rmSync(CIKTI, { recursive: true, force: true });
fs.mkdirSync(path.join(CIKTI, 'medya'), { recursive: true });
fs.writeFileSync(path.join(CIKTI, 'index.html'), `${bas}\n${govde}\n</html>\n`);
fs.writeFileSync(path.join(CIKTI, '.nojekyll'), '');
let toplam = 0;
for (const ad of fs.readdirSync(path.join(KAYNAK, 'medya'))) {
  if (!/\.(jpg|png|webp|mp4)$/i.test(ad)) continue;
  fs.copyFileSync(path.join(KAYNAK, 'medya', ad), path.join(CIKTI, 'medya', ad));
  toplam += fs.statSync(path.join(CIKTI, 'medya', ad)).size;
}
console.log(`docs/ hazır: index.html ve ${(toplam / 1e6).toFixed(1)} MB medya → ${ADRES}`);
