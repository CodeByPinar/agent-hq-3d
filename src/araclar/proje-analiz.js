import fs from 'node:fs';
import path from 'node:path';
import { z } from 'zod';
import { KOK, mutlakYol, gizliDosyaMi } from '../yollar.js';
import { OfisHatasi, guvenli } from '../yardimci.js';

const ATLANAN = new Set(['node_modules', '.git', 'yedek', 'dist', 'build', '.next', 'coverage', '__pycache__', '.venv']);
const METIN_UZANTILARI = new Set([
  '.js', '.mjs', '.cjs', '.ts', '.tsx', '.jsx', '.json', '.md', '.py', '.html', '.css', '.scss',
  '.yml', '.yaml', '.txt', '.sh', '.ps1', '.cs', '.java', '.go', '.rs', '.php', '.rb', '.sql', '.vue',
]);
const DOSYA_SINIRI = 5000;
const SATIR_SAYIM_SINIRI = 2 * 1024 * 1024;

function tara(kok) {
  const sonuc = { dosya: 0, klasor: 0, satir: 0, uzantilar: {}, test: false, gizli: [], sinirAsildi: false };
  const kuyruk = [kok];
  while (kuyruk.length) {
    const dizin = kuyruk.pop();
    let girdiler;
    try {
      girdiler = fs.readdirSync(dizin, { withFileTypes: true });
    } catch {
      continue;
    }
    for (const g of girdiler) {
      const tam = path.join(dizin, g.name);
      if (g.isDirectory()) {
        if (ATLANAN.has(g.name)) continue;
        sonuc.klasor++;
        if (/^(tests?|__tests__|spec)$/i.test(g.name)) sonuc.test = true;
        kuyruk.push(tam);
      } else if (g.isFile()) {
        if (sonuc.dosya >= DOSYA_SINIRI) {
          sonuc.sinirAsildi = true;
          return sonuc;
        }
        sonuc.dosya++;
        const uz = path.extname(g.name).toLowerCase() || '(uzantısız)';
        sonuc.uzantilar[uz] = (sonuc.uzantilar[uz] || 0) + 1;
        if (/\.(test|spec)\.[cm]?[jt]sx?$/i.test(g.name)) sonuc.test = true;
        if (gizliDosyaMi(tam)) sonuc.gizli.push(path.relative(kok, tam));
        if (METIN_UZANTILARI.has(uz) && g.name !== 'package-lock.json') {
          try {
            if (fs.statSync(tam).size <= SATIR_SAYIM_SINIRI) {
              sonuc.satir += fs.readFileSync(tam, 'utf8').split('\n').length;
            }
          } catch {
            // okunamayan dosya sayıma katılmaz
          }
        }
      }
    }
  }
  return sonuc;
}

function paketOzeti(kok) {
  const dosya = path.join(kok, 'package.json');
  if (!fs.existsSync(dosya)) return null;
  try {
    const p = JSON.parse(fs.readFileSync(dosya, 'utf8'));
    const bag = Object.keys(p.dependencies || {}).length;
    const gel = Object.keys(p.devDependencies || {}).length;
    const scriptler = Object.keys(p.scripts || {});
    return `${p.name ?? '?'}@${p.version ?? '?'}, ${bag} bağımlılık + ${gel} geliştirme, scriptler: ${scriptler.join(', ') || 'yok'}`;
  } catch {
    return 'package.json okunamadı (bozuk JSON)';
  }
}

export function kaydet(server) {
  server.registerTool(
    'proje_analiz',
    {
      title: 'Proje analizi',
      description: 'Bir proje klasörünü salt-okunur inceler: dosya dağılımı, satır sayısı, paket bilgisi, eksikler ve uyarılar.',
      inputSchema: {
        klasor: z.string().trim().min(1).max(500).optional().describe('Klasör yolu; verilmezse ofis kökü'),
      },
    },
    guvenli(({ klasor }) => {
      const kok = klasor ? mutlakYol(klasor) : KOK;
      if (!fs.existsSync(kok) || !fs.statSync(kok).isDirectory()) throw new OfisHatasi(`Klasör bulunamadı: ${klasor}`);

      const t = tara(kok);
      const dagilim = Object.entries(t.uzantilar)
        .sort((a, b) => b[1] - a[1])
        .slice(0, 8)
        .map(([uz, n]) => `${uz} ${n}`)
        .join(', ');
      const var_mi = (ad) => fs.existsSync(path.join(kok, ad));
      const isaret = (v) => (v ? 'var' : 'YOK');

      const satirlar = [
        `Proje: ${kok}`,
        `${t.dosya}${t.sinirAsildi ? '+' : ''} dosya, ${t.klasor} klasör, ~${t.satir} satır metin/kod`,
        `Dağılım: ${dagilim || '-'}`,
      ];
      const paket = paketOzeti(kok);
      if (paket) satirlar.push(`Paket: ${paket}`);
      satirlar.push(
        `README: ${isaret(var_mi('README.md'))} | .gitignore: ${isaret(var_mi('.gitignore'))} | ` +
          `.env.example: ${isaret(var_mi('.env.example'))} | test: ${isaret(t.test)} | git: ${isaret(var_mi('.git'))}`,
      );

      if (t.sinirAsildi) satirlar.push(`UYARI: ${DOSYA_SINIRI} dosya sınırına ulaşıldı, analiz kısmi.`);
      if (t.gizli.length) {
        const ignore = var_mi('.gitignore') ? fs.readFileSync(path.join(kok, '.gitignore'), 'utf8') : '';
        if (!/^\s*\.env\b/m.test(ignore)) {
          satirlar.push(`UYARI: ${t.gizli.join(', ')} var ama .gitignore içinde .env yok.`);
        }
      }
      return satirlar.join('\n');
    }),
  );
}
