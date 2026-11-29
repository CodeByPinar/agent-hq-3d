import path from 'node:path';
import { fileURLToPath } from 'node:url';

export const KOK = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

// .env yoksa ya da dotenv yüklenemezse sessizce devam edilir (hook da bu modülü kullanır).
try {
  const dotenv = await import('dotenv');
  dotenv.config({ path: path.join(KOK, '.env'), quiet: true });
} catch {
  // dotenv isteğe bağlı
}

const coz = (deger, varsayilan) => (deger ? path.resolve(KOK, deger) : path.join(KOK, varsayilan));

export const DATA_DIR = coz(process.env.SANAL_OFIS_DATA_DIR, 'data');
export const YEDEK_DIR = coz(process.env.SANAL_OFIS_YEDEK_DIR, 'yedek');

export const DOSYALAR = {
  ofis: path.join(DATA_DIR, 'office_state.json'),
  ajanlar: path.join(DATA_DIR, 'agents.json'),
  gorevler: path.join(DATA_DIR, 'tasks.json'),
  onaylar: path.join(DATA_DIR, 'approvals.json'),
  iletisim: path.join(DATA_DIR, 'communications.json'),
};

export function mutlakYol(yol) {
  return path.resolve(KOK, yol);
}

export function kokIcindeMi(mutlak) {
  const goreli = path.relative(KOK, mutlak);
  return goreli !== '' && !goreli.startsWith('..') && !path.isAbsolute(goreli);
}

// .env, .env.local vb. gizli dosyalar; .env.example hariç.
export function gizliDosyaMi(yol) {
  const ad = path.basename(yol).toLowerCase();
  return (ad === '.env' || ad.startsWith('.env.')) && ad !== '.env.example';
}
