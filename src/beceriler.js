// Beceri ve bilgi haritası verisi: ajan kayıtları (data/agents.json yetenekleri) ile Claude Code ajan tanımları
// (.claude/agents/*.md ön bilgisi: ad, açıklama, araçlar) birleştirilir. Yalnızca okunur.
import fs from 'node:fs';
import path from 'node:path';
import { KOK } from './yollar.js';
import { oku } from './depo.js';

const TANIM_DIZINI = path.join(KOK, '.claude', 'agents');

// "---" arasındaki basit anahtar: değer satırları
export function onBilgiCoz(metin) {
  const m = String(metin).match(/^---\r?\n([\s\S]*?)\r?\n---/);
  if (!m) return null;
  const sonuc = {};
  for (const satir of m[1].split(/\r?\n/)) {
    const s = satir.match(/^([A-Za-z_-]+):\s*(.*)$/);
    if (s) sonuc[s[1]] = s[2].trim().replace(/^["']|["']$/g, '');
  }
  return sonuc;
}

let onbellek = { anahtar: '', tanimlar: new Map() };
function tanimlariOku() {
  let dosyalar;
  try {
    dosyalar = fs.readdirSync(TANIM_DIZINI).filter((d) => d.endsWith('.md'));
  } catch {
    return new Map();
  }
  const anahtar = dosyalar.map((d) => `${d}:${fs.statSync(path.join(TANIM_DIZINI, d)).mtimeMs}`).join('|');
  if (anahtar === onbellek.anahtar) return onbellek.tanimlar;
  const tanimlar = new Map();
  for (const d of dosyalar) {
    const ob = onBilgiCoz(fs.readFileSync(path.join(TANIM_DIZINI, d), 'utf8'));
    if (!ob?.name) continue;
    tanimlar.set(ob.name, {
      dosya: `.claude/agents/${d}`,
      aciklama: ob.description ?? '',
      araclar: (ob.tools ?? '').split(',').map((s) => s.trim()).filter(Boolean),
    });
  }
  onbellek = { anahtar, tanimlar };
  return tanimlar;
}

export function beceriHaritasi() {
  const tanimlar = tanimlariOku();
  return {
    ajanlar: oku('ajanlar').ajanlar.map((a) => ({
      id: a.id, ad: a.ad, unvan: a.unvan ?? null, calisma_alani: a.calisma_alani ?? 'oda',
      departman: a.departman ?? null, ekip_rolu: a.ekip_rolu ?? null, yetenekler: a.yetenekler ?? [],
      tanim: tanimlar.get(a.id) ?? null,
    })),
  };
}
