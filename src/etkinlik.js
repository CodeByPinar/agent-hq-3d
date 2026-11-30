// Claude Code etkinlik kayıtları (data/etkinlik.jsonl): scripts/etkinlik-kaydi.mjs hook'u yazar, panel okur.
// Kayıt yoksa boş döner; hiçbir etkinlik uydurulmaz.
import fs from 'node:fs';
import path from 'node:path';
import { DATA_DIR } from './yollar.js';

export const ETKINLIK_DOSYASI = path.join(DATA_DIR, 'etkinlik.jsonl');
const OKUNAN_SON_BAYT = 512 * 1024;      // dosyanın yalnızca sonu okunur
const SESSIZ_DK = 15;                    // bu süre sinyal gelmeyen "çalışıyor" ajan "sessiz" sayılır
const OTURUM_SAAT = 24;                  // ekip görünümünde son 24 saatin oturumları

let onbellek = { anahtar: '', kayitlar: [] };

// Son kayıtlar (eskiden yeniye). Dosya değişmediyse önceki okuma kullanılır.
export function kayitlariOku() {
  let st;
  try {
    st = fs.statSync(ETKINLIK_DOSYASI);
  } catch {
    onbellek = { anahtar: '', kayitlar: [] };
    return [];
  }
  const anahtar = `${st.size}:${st.mtimeMs}`;
  if (anahtar === onbellek.anahtar) return onbellek.kayitlar;
  const fd = fs.openSync(ETKINLIK_DOSYASI, 'r');
  let metin;
  try {
    const bas = Math.max(0, st.size - OKUNAN_SON_BAYT);
    const tampon = Buffer.alloc(st.size - bas);
    fs.readSync(fd, tampon, 0, tampon.length, bas);
    metin = tampon.toString('utf8');
    if (bas > 0) metin = metin.slice(metin.indexOf('\n') + 1);   // yarım ilk satır atılır
  } finally {
    fs.closeSync(fd);
  }
  const kayitlar = [];
  for (const satir of metin.split('\n')) {
    if (!satir.trim()) continue;
    try {
      const k = JSON.parse(satir);
      if (k && typeof k.zaman === 'string' && typeof k.olay === 'string') kayitlar.push(k);
    } catch {
      // yarım yazılmış satır atlanır
    }
  }
  onbellek = { anahtar, kayitlar };
  return kayitlar;
}

const dk = (iso, simdi) => (simdi - new Date(iso).getTime()) / 60000;

// Bir aktörün (lider ya da alt ajan) durumu: yalnızca kayıtlardan türetilir
function aktorOzeti(kayitlar, simdi, lider) {
  const araclar = kayitlar.filter((k) => k.olay === 'arac');
  const son = kayitlar[kayitlar.length - 1];
  const sonArac = araclar[araclar.length - 1] ?? null;
  let durum;
  if (lider) {
    durum = son.olay === 'dur' ? 'bitti' : dk(son.zaman, simdi) > SESSIZ_DK ? 'sessiz' : 'çalışıyor';
  } else {
    durum = kayitlar.some((k) => k.olay === 'bitir') ? 'bitti' : dk(son.zaman, simdi) > SESSIZ_DK ? 'sessiz' : 'çalışıyor';
  }
  return {
    durum,
    simdi: sonArac?.ozet ?? son.ozet ?? null,
    arac_sayisi: araclar.length,
    hata_sayisi: araclar.filter((k) => k.hata).length,
    baslangic: kayitlar[0].zaman,
    son: son.zaman,
  };
}

// Ekip: oturum başına lider ve alt ajanlar (en yeni oturum önce)
export function ekipOzeti(kayitlar = kayitlariOku(), simdi = Date.now(), azami = 4) {
  const oturumlar = new Map();
  for (const k of kayitlar) {
    if (!oturumlar.has(k.oturum)) oturumlar.set(k.oturum, []);
    oturumlar.get(k.oturum).push(k);
  }
  const liste = [];
  for (const [oturum, ks] of oturumlar) {
    const son = ks[ks.length - 1];
    if (dk(son.zaman, simdi) > OTURUM_SAAT * 60) continue;
    const liderK = ks.filter((k) => !k.ajan_id);
    const altlar = new Map();
    for (const k of ks) {
      if (!k.ajan_id) continue;
      if (!altlar.has(k.ajan_id)) altlar.set(k.ajan_id, []);
      altlar.get(k.ajan_id).push(k);
    }
    const alt_ajanlar = [...altlar].map(([id, a]) => ({ id, tur: a.find((k) => k.ajan_turu)?.ajan_turu ?? null, ...aktorOzeti(a, simdi, false) }))
      .sort((p, q) => (q.durum === 'çalışıyor') - (p.durum === 'çalışıyor') || q.son.localeCompare(p.son));
    const lider = liderK.length ? aktorOzeti(liderK, simdi, true) : null;
    // Lider, çalışan alt ajanını beklerken kendi araç çağrısı yapmaz: sessiz değil, bekliyordur
    if (lider && lider.durum !== 'bitti' && alt_ajanlar.some((a) => a.durum === 'çalışıyor')) {
      lider.durum = 'çalışıyor';
      lider.bekledigi = alt_ajanlar.filter((a) => a.durum === 'çalışıyor').map((a) => a.tur ?? a.id);
    }
    liste.push({ oturum, klasor: son.klasor ?? null, son: son.zaman, lider, alt_ajanlar });
  }
  return liste.sort((p, q) => q.son.localeCompare(p.son)).slice(0, azami);
}

// SSE anlık görüntüsü için özet
export function etkinlikOzeti() {
  const kayitlar = kayitlariOku();
  return {
    toplam: kayitlar.length,
    son_zaman: kayitlar.at(-1)?.zaman ?? null,
    ekip: ekipOzeti(kayitlar),
    son: kayitlar.slice(-25).reverse(),
  };
}

// Bir ajanın (alt ajan türü = ajan kimliği) etkinliği ve dokunduğu dosyalar
export function etkinlikGetir({ ajan = null, limit = 200 } = {}) {
  const kayitlar = kayitlariOku().filter((k) => !ajan || k.ajan_turu === ajan);
  const dosyalar = new Map();
  for (const k of kayitlar) {
    if (k.olay !== 'arac' || !k.dosya || !['okuma', 'yazma'].includes(k.islem)) continue;
    const d = dosyalar.get(k.dosya) ?? { yol: k.dosya, okuma: 0, yazma: 0, son: k.zaman };
    d[k.islem]++;
    d.son = k.zaman;
    dosyalar.set(k.dosya, d);
  }
  return {
    toplam: kayitlar.length,
    kayitlar: kayitlar.slice(-limit).reverse(),
    dosyalar: [...dosyalar.values()].sort((p, q) => q.son.localeCompare(p.son)),
  };
}
