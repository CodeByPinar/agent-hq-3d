export class OfisHatasi extends Error {}

export const simdi = () => new Date().toISOString();

const iki = (n) => String(n).padStart(2, '0');

// Yerel saatle YYYYMMDD-HHMM
export function tarihDamgasi(t = new Date()) {
  return `${t.getFullYear()}${iki(t.getMonth() + 1)}${iki(t.getDate())}-${iki(t.getHours())}${iki(t.getMinutes())}`;
}

export function kisaZaman(iso) {
  if (!iso) return '-';
  const t = new Date(iso);
  return `${iki(t.getDate())}.${iki(t.getMonth() + 1)} ${iki(t.getHours())}:${iki(t.getMinutes())}`;
}

// Listedeki en büyük numaradan bir sonrasını üretir: G-0001, O-0007 ...
export function siradakiId(onEk, kayitlar) {
  const enBuyuk = kayitlar.reduce((m, k) => Math.max(m, Number(String(k.id).split('-')[1]) || 0), 0);
  return `${onEk}-${String(enBuyuk + 1).padStart(4, '0')}`;
}

export const tamam = (metin) => ({ content: [{ type: 'text', text: metin }] });
export const hata = (metin) => ({ content: [{ type: 'text', text: `HATA: ${metin}` }], isError: true });

// Araç işleyicilerini ortak hata yönetimiyle sarar.
export function guvenli(isleyici) {
  return async (girdi) => {
    try {
      return tamam(await isleyici(girdi ?? {}));
    } catch (e) {
      if (e instanceof OfisHatasi) return hata(e.message);
      console.error('[sanal-ofis] beklenmeyen hata:', e);
      return hata(`Beklenmeyen hata: ${e.message}`);
    }
  };
}
