// PINAR HQ Kampüsü: loftun yanındaki ikiz kulenin tepesinde üç katlı kurumsal teknoloji binası.
// Kat planı moduller/kampus-plan.js dosyasındadır (sunucu da aynı dosyayla departmanları doğrular).
//
// Bina loft ile aynı kat seviyelerindedir (zemin = loftun alt katı). Zemin katta koridorun sol ucundan cam bir
// gökyüzü köprüsü loftun lobisine bağlanır. Her katta solda aynı çekirdek vardır: yangın merdiveni (karakterler
// katlar arasında bunu kullanır), iki asansör, elektrik panosu, kat network kabineti (IDF) ve WC'ler.
// Ön kenar kesittir; arka ve sağ cephe camdır. Odaların koridor duvarı camdır (servis ve teknik odalarda grafit sıva).
// İç mekân dili için aşağıdaki KAT_RENGI / AKSAN açıklamasına bakın ("devre yolu" koridoru, departman aksanları).
//
// Teknik göstergeler: SOC ve sunucu odası panoları gerçek panel verisini (ajan durumları, görevler, onaylar,
// SSE bağlantısı) gösterir. Ölçülemeyen değerler (sıcaklık, ISS bağlantısı) uydurulmaz; panolarda
// "sensör bağlı değil" ya da "temsilî" yazar.
import { KAMPUS, KAMPUS_KATLARI, masaSutunu, odaKapasitesi, MASA_ARALIK } from './kampus-plan.js';
import { KAT_Y, merdivenKur } from './mimari.js';
import { camDuvar, kapiTabelasi, tiklamaAlani, tabela, zeminKapla, malzeme } from './ortak.js';

const DUVAR = 2.75;          // sıva duvar yüksekliği (kat yüksekliği 3.6, döşeme 0.4)
const CAM = 2.6;             // cam bölme yüksekliği
const KAPI = 1.2;

// İç mekân dili ("devre yolu"): grafit terrazzo koridor, zeminde baskılı devre izi gibi dallanan yön çizgileri,
// tavanda kat rengiyle yanan çizgisel ışık. Her katın bir kimlik rengi, her departmanın bir aksan rengi vardır;
// aksan kapı portalında, cam bölmenin alt ve üst şeridinde, halı karosunun tonunda ve zemindeki dal ucunda görünür.
const KAT_RENGI = ['#b593e8', '#38d6e8', '#8b9cff'];
const AKSAN = {
  ceo: '#e8c48a', 'yonetim-kurulu': '#b593e8', 'yonetici-ofisleri': '#c4b5fd', ik: '#f0abfc', finans: '#5eead4', hukuk: '#a5b4fc',
  resepsiyon: '#b593e8', konferans: '#8b9cff', kafeterya: '#fbbf77', sosyal: '#f9a8d4',
  backend: '#38bdf8', frontend: '#a78bfa', fullstack: '#818cf8', mobil: '#2dd4bf', uiux: '#f472b6', qa: '#4ade80',
  devops: '#60a5fa', siber: '#f87171', 'ag-sistem': '#22d3ee', 'it-destek': '#fbbf24', proje: '#c084fc',
  'toplanti-odalari': '#93c5fd', sessiz: '#86efac', telefon: '#5eead4',
  sunucu: '#38bdf8', 'network-odasi': '#22d3ee', soc: '#f87171', pentest: '#fb7185', sanallastirma: '#818cf8', 'network-lab': '#2dd4bf',
  ups: '#facc15', yedekleme: '#60a5fa', depo: '#94a3b8', donanim: '#fb923c', arge: '#a78bfa', 'ai-lab': '#e879f9', veri: '#34d399', egitim: '#8b9cff',
};
const aksanRengi = (oda, k) => AKSAN[oda.id] ?? KAT_RENGI[k];
// İki onaltılık rengi karıştırır (t: ikinciden alınan pay)
function karistir(a, b, t) {
  const p = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
  const [x, y] = [p(a), p(b)];
  return `#${x.map((v, i) => Math.round(v + (y[i] - v) * t).toString(16).padStart(2, '0')).join('')}`;
}
// Zeminler: halı karosu ahşap ya da terrazzo; geri kalan odalar teknik döşeme ya da epoksi
const ZEMIN = {
  ahsap: ['ceo', 'kurul', 'yoneticiOfis', 'hukuk', 'sosyal'],
  terrazzo: ['resepsiyon', 'kafeterya'],
  teknik: ['sunucu', 'networkOda', 'ups', 'yedekleme'],
  epoksi: ['depo', 'donanim', 'netLab'],
};

// Paylaşılan malzemeler (ofis yeniden kurulsa da yeniden üretilmez)
function malzemeler(K) {
  const { THREE } = K;
  const std = (anahtar, o) => malzeme(`kampus:${anahtar}`, () => new THREE.MeshStandardMaterial(o));
  const isik = (anahtar, renk, guc) => malzeme(`kampus:${anahtar}`, () => K.isikli(renk, guc));
  return {
    laminat: std('laminat', { color: 0xf1efea, roughness: 0.42, envMapIntensity: 0.3 }),
    mese: malzeme('kampus:mese', () => K.pbr('natural_walnut_veneer', 1.2, 0.6, { color: 0xe9d6b8, roughness: 0.5, envMapIntensity: 0.4 })),
    ayak: std('ayak', { color: 0x2a2c33, metalness: 0.6, roughness: 0.4, envMapIntensity: 0.4 }),
    gri: std('gri', { color: 0xc9ccd2, roughness: 0.6, metalness: 0.1 }),
    koyu: std('koyu', { color: 0x1c212d, roughness: 0.7 }),
    kece: std('kece', { color: 0x7b8a9e, roughness: 1 }),
    deri: std('deri', { color: 0x3a2a22, roughness: 0.55 }),
    kirmizi: std('kirmizi', { color: 0xc62828, roughness: 0.4, metalness: 0.2 }),
    celik: std('celik', { color: 0x9aa1ab, metalness: 0.85, roughness: 0.3, envMapIntensity: 0.5 }),
    beton: std('beton', { color: 0xaeb1b9, roughness: 0.85 }),
    sari: std('sari', { color: 0xf2b705, roughness: 0.5 }),
    yesilIsik: isik('yesilIsik', 0x22c55e, 2.2),
    kirmiziIsik: isik('kirmiziIsik', 0xef4444, 2.4),
    maviIsik: isik('maviIsik', 0x38bdf8, 2),
    sicakIsik: isik('sicakIsik', 0xffe2b0, 2.4),
    morIsik: isik('morIsik', 0xa78bfa, 2.2),
    bosEkran: std('bosEkran', { color: 0x070912, roughness: 0.2, emissive: 0x111a33, emissiveIntensity: 0.6 }),
    // Çağdaş iç mekân: serin beyaz sıva, grafit çekirdek, ahşap lamel, keçe ve kumaş tonları
    duvar: malzeme('kampus:duvar', () => K.pbr('plastered_wall', 2, 1.2, { color: 0xdde0f0, roughness: 0.9, envMapIntensity: 0.22 })),
    grafit: malzeme('kampus:grafit', () => K.pbr('plastered_wall', 2, 1.2, { color: 0x454b5c, roughness: 0.82, envMapIntensity: 0.25 })),
    kolon: std('kolon', { color: 0x30364a, metalness: 0.35, roughness: 0.45, envMapIntensity: 0.4 }),
    lamel: malzeme('kampus:lamel', () => K.pbr('natural_walnut_veneer', 0.2, 1.4, { color: 0xd6b48a, roughness: 0.55, envMapIntensity: 0.35 })),
    kumasMor: std('kumasMor', { color: 0x5d4f8f, roughness: 0.95 }),
    kumasCam: std('kumasCam', { color: 0x2f6f78, roughness: 0.95 }),
    keceAdacayi: std('keceAdacayi', { color: 0x8fa58e, roughness: 1 }),
    keceLila: std('keceLila', { color: 0x8c7fb3, roughness: 1 }),
    beyazKoyu: std('beyazKoyu', { color: 0xdfe1e8, roughness: 0.4, envMapIntensity: 0.3 }),
    epoksi: std('epoksi', { color: 0xb4b8c3, roughness: 0.38, envMapIntensity: 0.35 }),
  };
}

// Kampüs çizgisel ışıkları: bir kattaki bütün ışık şeritleri (kapı portalı, cam bölme şeridi, tavan çizgisi,
// sarkıt) tek örnekli ağda çizilir; renk ve parlaklık örnek rengindedir (1'in üstü ışıltı geçişine girer).
function isikSeridi(K) {
  const { THREE } = K;
  const liste = [];
  return {
    ekle(x, y, z, g, yuk, d, renk, guc = 1.8, ry = 0) { liste.push({ x, y, z, g, yuk, d, renk, guc, ry }); },
    bas(grup) {
      if (!liste.length) return null;
      const mat = malzeme('kampus:isikOrnek', () => new THREE.MeshBasicMaterial({ color: 0xffffff }));
      const im = new THREE.InstancedMesh(K.birimKutu, mat, liste.length);
      const o = new THREE.Object3D(), c = new THREE.Color();
      liste.forEach((s, i) => {
        o.position.set(s.x, s.y, s.z);
        o.rotation.set(0, s.ry, 0);
        o.scale.set(s.g, s.yuk, s.d);
        o.updateMatrix();
        im.setMatrixAt(i, o.matrix);
        im.setColorAt(i, c.set(s.renk).multiplyScalar(s.guc));
      });
      im.castShadow = im.receiveShadow = false;
      im.userData.gecilir = true;           // şeritler duvarın, camın ya da tavanın üstündedir: yol ızgarasında engel değil
      grup.add(im);
      liste.length = 0;
      return im;
    },
  };
}

// Tuval dokusunu boyuta göre döşer (aynı görüntü kaynağı paylaşılır, GPU'ya bir kez yüklenir)
function doseli(K, anahtar, ciz, boy, g, d, ek = {}) {
  return malzeme(`kampus:${anahtar}:${g.toFixed(2)}x${d.toFixed(2)}`, () => {
    const kaynak = malzeme(`kampus:doku:${anahtar}`, () => {
      const t = K.tuvalDoku(boy[0], boy[1], ciz);
      t.doku.wrapS = t.doku.wrapT = K.THREE.RepeatWrapping;
      return t.doku;
    });
    const doku = kaynak.clone();
    doku.repeat.set(g / (ek.metre ?? 1), d / (ek.metre ?? 1));
    doku.needsUpdate = true;
    return new K.THREE.MeshStandardMaterial({ map: doku, roughness: ek.roughness ?? 0.9, metalness: 0, envMapIntensity: ek.env ?? 0.2 });
  });
}
// Terrazzo: taban renk üstünde mermer kırıntıları (koyu: koridor, açık: resepsiyon ve kafeterya)
function terrazzo(K, tur, g, d) {
  const koyu = tur === 'koyu';
  return doseli(K, `terrazzo-${tur}`, (c, w, h) => {
    c.fillStyle = koyu ? '#3a3f4f' : '#e4e1e6';
    c.fillRect(0, 0, w, h);
    const rr = K.rastgele(koyu ? 71 : 72);
    for (let i = 0; i < 26; i++) {                       // hafif bulut: dökümün dalgalı tonu
      c.fillStyle = koyu ? `rgba(255,255,255,${0.012 + rr() * 0.02})` : `rgba(80,70,100,${0.01 + rr() * 0.02})`;
      c.beginPath(); c.arc(rr() * w, rr() * h, 40 + rr() * 90, 0, 7); c.fill();
    }
    const renkler = koyu ? ['#7b8196', '#a9aec0', '#5d6378', '#8f7fbf', '#d6d8e2', '#2a2e3a'] : ['#b8b2bf', '#9c95a6', '#cfc8d6', '#a796c9', '#ffffff', '#8a8494'];
    for (let i = 0; i < 2600; i++) {
      c.fillStyle = renkler[Math.floor(rr() * renkler.length)];
      const x = rr() * w, y = rr() * h, r = 0.6 + rr() * rr() * 4.5;
      c.beginPath();
      // düzensiz kırıntı: üç-beş köşeli çokgen
      const n = 3 + Math.floor(rr() * 3), a0 = rr() * 6;
      for (let k = 0; k < n; k++) { const a = a0 + (k / n) * 6.283, rk = r * (0.6 + rr() * 0.6); c[k ? 'lineTo' : 'moveTo'](x + Math.cos(a) * rk, y + Math.sin(a) * rk); }
      c.fill();
    }
  }, [512, 512], g, d, { metre: 2, roughness: koyu ? 0.42 : 0.5, env: koyu ? 0.35 : 0.3 });
}
// Halı karosu: 50 cm karolar, çeyrek dönüşlü ince ilmek çizgileri; ton departmanın aksanına çalar
function haliKarosu(K, aksan, g, d) {
  const taban = karistir('#5d6373', aksan, 0.2);
  return doseli(K, `hali-${aksan}`, (c, w, h) => {
    const rr = K.rastgele(parseInt(aksan.slice(1), 16));
    const acik = karistir(taban, '#ffffff', 0.1), koyu = karistir(taban, '#000000', 0.16);
    for (let ty = 0; ty < 2; ty++) for (let tx = 0; tx < 2; tx++) {
      const x0 = tx * 128, y0 = ty * 128, yatay = (tx + ty) % 2 === 0;
      c.fillStyle = taban;
      c.fillRect(x0, y0, 128, 128);
      for (let i = 0; i < 128; i += 2) {
        c.fillStyle = rr() < 0.5 ? acik : koyu;
        c.globalAlpha = 0.35 + rr() * 0.35;
        if (yatay) c.fillRect(x0, y0 + i, 128, 1); else c.fillRect(x0 + i, y0, 1, 128);
      }
      c.globalAlpha = 1;
      c.fillStyle = 'rgba(0,0,0,0.18)';
      c.fillRect(x0, y0, 128, 1);
      c.fillRect(x0, y0, 1, 128);
    }
  }, [256, 256], g, d, { metre: 1, roughness: 0.97, env: 0.08 });
}
// Yosun duvar: koyu zemin üstünde üç tonda yosun ve eğrelti kümeleri (biyofilik panel)
function yosunMalzemesi(K) {
  return malzeme('kampus:yosun', () => {
    const t = K.tuvalDoku(512, 512, (c, w, h) => {
      c.fillStyle = '#1f3a24';
      c.fillRect(0, 0, w, h);
      const rr = K.rastgele(404);
      const ton = ['#2f5a2c', '#4a7a35', '#6b9a3e', '#3d6b3a', '#8fb35a', '#27482a'];
      for (let i = 0; i < 1400; i++) {
        c.fillStyle = ton[Math.floor(rr() * ton.length)];
        c.globalAlpha = 0.55 + rr() * 0.45;
        c.beginPath(); c.arc(rr() * w, rr() * h, 3 + rr() * 11, 0, 7); c.fill();
      }
      c.globalAlpha = 1;
      c.strokeStyle = '#a7c76a';
      c.lineWidth = 2;
      for (let i = 0; i < 70; i++) {                     // eğrelti yaprakları
        const x = rr() * w, y = rr() * h, a = rr() * 6.28, l = 14 + rr() * 20;
        c.beginPath(); c.moveTo(x, y); c.lineTo(x + Math.cos(a) * l, y + Math.sin(a) * l); c.stroke();
      }
    });
    t.doku.wrapS = t.doku.wrapT = K.THREE.RepeatWrapping;
    t.doku.repeat.set(2, 2);
    return new K.THREE.MeshStandardMaterial({ map: t.doku, roughness: 1, envMapIntensity: 0.05 });
  });
}

// Döşenmiş zemin için ızgara dokusu (yükseltilmiş döşeme, seramik)
function izgaraMalzemesi(K, anahtar, g, d, karo, zemin, cizgi) {
  return malzeme(`kampus:${anahtar}:${g.toFixed(1)}x${d.toFixed(1)}`, () => {
    const t = K.tuvalDoku(128, 128, (c, w, h) => {
      c.fillStyle = zemin;
      c.fillRect(0, 0, w, h);
      c.strokeStyle = cizgi;
      c.lineWidth = 3;
      c.strokeRect(1.5, 1.5, w - 3, h - 3);
    });
    t.doku.wrapS = t.doku.wrapT = K.THREE.RepeatWrapping;
    t.doku.repeat.set(g / karo, d / karo);
    return new K.THREE.MeshStandardMaterial({ map: t.doku, roughness: 0.55, envMapIntensity: 0.25 });
  });
}

// Piktogramlı küçük tabelalar için önbellekli doku
function simgeMalzemesi(K, anahtar, ciz, g = 256, y = 128, isikli = true) {
  return malzeme(`kampus:simge:${anahtar}`, () => {
    const t = K.tuvalDoku(g, y, ciz);
    return new K.THREE.MeshStandardMaterial({ map: t.doku, emissive: isikli ? 0xffffff : 0x000000, emissiveMap: isikli ? t.doku : null, emissiveIntensity: isikli ? 0.9 : 0, roughness: 0.5 });
  });
}

export function kampusKur(K, s) {
  const { THREE, blok, yumusak, silindir, ekle, kureGeo, mal, rastgele } = K;
  const { kampus: kp, katlar, ajanlar, masaKur, durumAl } = s;
  const M = malzemeler(K);
  const X = (x) => kp.x0 + x, Z = (z) => kp.z0 + z;
  const zK0 = kp.zK0, zK1 = kp.zK1;
  const sonuc = { mekanlar: [], odalar: [] };
  const r = rastgele(2024);
  let sira = 0, tohum = 500;
  const isik = isikSeridi(K);
  const isikMal = (renk, guc = 1.6) => malzeme(`kampus:aksan:${renk}:${guc}`, () => K.isikli(renk, guc));

  // ---------- Küçük yardımcılar ----------
  const duvarX = (g, xa, xb, z, yuk = DUVAR, malz = M.duvar, kal = 0.12) => xb - xa > 0.02 && blok(xb - xa, yuk, kal, malz, (xa + xb) / 2, yuk / 2, z, g);
  const duvarZ = (g, za, zb, x, yuk = DUVAR, malz = M.duvar, kal = 0.12) => zb - za > 0.02 && blok(kal, yuk, zb - za, malz, x, yuk / 2, (za + zb) / 2, g);
  // Sıva duvarda açık kapı: iki parça, lento ve 80° açık ahşap kanat (kanat odanın içine açılır)
  function sivaDuvarX(g, xa, xb, z, kapilar, ice, malz = M.duvar) {
    let x = xa;
    for (const k of [...kapilar].sort((a, b) => a - b)) {
      duvarX(g, x, k - KAPI / 2, z, DUVAR, malz);
      blok(KAPI, DUVAR - 2.12, 0.12, malz, k, 2.12 + (DUVAR - 2.12) / 2, z, g);
      const kanat = new THREE.Group();
      kanat.position.set(k - KAPI / 2 + 0.04, 0, z);
      kanat.rotation.y = ice * -1.38;
      blok(KAPI - 0.1, 2.06, 0.04, M.mese, (KAPI - 0.1) / 2, 1.04, 0, kanat);
      silindir(0.012, 0.012, 0.16, mal.alu, KAPI - 0.22, 1.05, 0.04 * ice, kanat, { seg: 8 });
      g.add(kanat);
      x = k + KAPI / 2;
    }
    duvarX(g, x, xb, z, DUVAR, malz);
  }
  function kartOkuyucu(g, x, z, ice) {
    yumusak(0.08, 0.13, 0.03, mal.siyah, x, 1.2, z + ice * 0.08, g, { r: 0.008, golge: false });
    blok(0.03, 0.012, 0.005, M.yesilIsik, x, 1.24, z + ice * 0.097, g, { golge: false, al: false });
  }
  function kamera(g, x, y, z, ry) {
    const c = new THREE.Group();
    c.position.set(x, y, z);
    c.rotation.y = ry;
    blok(0.05, 0.05, 0.16, mal.beyaz, 0, 0, 0.08, c, { golge: false });
    const kubbe = ekle(kureGeo(0.07, 12), M.koyu, 0, -0.04, 0.17, c, { golge: false });
    kubbe.scale.y = 0.8;
    blok(0.012, 0.012, 0.004, M.kirmiziIsik, 0.03, -0.01, 0.235, c, { golge: false, al: false });
    g.add(c);
  }
  const cikisMal = () => simgeMalzemesi(K, 'cikis', (c, w, h) => {
    c.fillStyle = '#0f9d58';
    c.fillRect(0, 0, w, h);
    c.fillStyle = '#ffffff';
    c.font = '700 34px system-ui, "Segoe UI", sans-serif';
    c.textAlign = 'left';
    c.textBaseline = 'middle';
    c.fillText('ACİL ÇIKIŞ', 96, h / 2);
    // koşan insan
    c.lineWidth = 8;
    c.strokeStyle = '#ffffff';
    c.lineCap = 'round';
    c.beginPath();
    c.arc(52, 30, 9, 0, Math.PI * 2);
    c.fill();
    c.moveTo(48, 44); c.lineTo(42, 76); c.lineTo(58, 100);
    c.moveTo(42, 76); c.lineTo(26, 96);
    c.moveTo(46, 54); c.lineTo(66, 62);
    c.moveTo(46, 54); c.lineTo(28, 62);
    c.stroke();
  });
  function cikisTabelasi(g, x, y, z, ry = 0) {
    const t = new THREE.Group();
    t.position.set(x, y, z);
    t.rotation.y = ry;
    blok(0.46, 0.2, 0.05, mal.beyaz, 0, 0, 0, t, { golge: false });
    const geo = K.onbellek('cikisGeo', () => new THREE.PlaneGeometry(0.42, 0.18));
    for (const s2 of [1, -1]) {
      const p = new THREE.Mesh(geo, cikisMal());
      p.position.z = s2 * 0.026;
      if (s2 < 0) p.rotation.y = Math.PI;
      t.add(p);
    }
    g.add(t);
  }
  function sondurucu(g, x, z) {
    silindir(0.08, 0.08, 0.5, M.kirmizi, x, 0.37, z, g, { seg: 14 });
    silindir(0.03, 0.04, 0.1, mal.siyah, x, 0.66, z, g, { seg: 8 });
    blok(0.2, 0.05, 0.05, mal.siyah, x, 0.12, z, g);
  }
  function bitki(g, x, z, yuk = 1.1) {
    const ad = ['potted_plant_01', 'potted_plant_02', 'potted_plant_04', 'calathea_orbifolia_01'][Math.floor(r() * 4)];
    if (!K.model(ad, x, 0, z, g, { yukseklik: yuk, ry: r() * 6 })) K.bitkiKur(g, x, z, yuk, tohum++);
  }
  // Masa (dekor): beyaz laminat, siyah çerçeve, monitör ve ofis koltuğu. ry: kullanıcının baktığı yön
  function masa(g, x, z, ry, { monitor = 2, koltuk = true, gen = 1.6 } = {}) {
    const m = new THREE.Group();
    m.position.set(x, 0, z);
    m.rotation.y = ry;
    yumusak(gen, 0.035, 0.76, M.laminat, 0, 0.745, 0, m, { r: 0.01 });
    for (const sx of [-1, 1]) blok(0.05, 0.73, 0.7, M.ayak, sx * (gen / 2 - 0.06), 0.365, 0, m);
    blok(gen - 0.2, 0.32, 0.02, M.ayak, 0, 0.5, 0.3, m);
    for (let i = 0; i < monitor; i++) K.monitorKur(m, monitor === 1 ? 0 : (i - 0.5) * 0.62, 0.763, 0.18, monitor === 1 ? 0 : (i ? 0.18 : -0.18), M.bosEkran);
    if (monitor) yumusak(0.4, 0.015, 0.13, mal.siyah, -0.05, 0.77, -0.18, m, { r: 0.005, golge: false });
    if (koltuk) K.koltukKur(m, 0, -0.75, 0);
    g.add(m);
    return m;
  }
  function sandalye(g, x, z, ry, malz = M.kece) {
    const c = new THREE.Group();
    c.position.set(x, 0, z);
    c.rotation.y = ry;
    yumusak(0.46, 0.06, 0.44, malz, 0, 0.46, 0, c, { r: 0.02 });
    yumusak(0.44, 0.42, 0.05, malz, 0, 0.72, -0.2, c, { r: 0.02, rx: -0.08 });
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) blok(0.03, 0.44, 0.03, M.ayak, sx * 0.19, 0.22, sz * 0.18, c);
    g.add(c);
  }
  function masaYuvarlak(g, x, z, yaricap = 0.55, malz = M.laminat) {
    silindir(yaricap, yaricap, 0.035, malz, x, 0.74, z, g, { seg: 28 });
    silindir(0.04, 0.04, 0.72, M.ayak, x, 0.37, z, g, { seg: 10 });
    silindir(0.25, 0.25, 0.02, M.ayak, x, 0.01, z, g, { seg: 20 });
  }
  function raf(g, x, z, ry, gen = 1.2, yuk = 1.9, dolu = 'kitap') {
    const p = new THREE.Group();
    p.position.set(x, 0, z);
    p.rotation.y = ry;
    for (const sx of [-1, 1]) blok(0.03, yuk, 0.36, M.ayak, sx * gen / 2, yuk / 2, 0, p);
    const katSay = Math.round(yuk / 0.42);
    for (let i = 0; i <= katSay; i++) blok(gen, 0.025, 0.36, M.mese, 0, 0.05 + (i * (yuk - 0.1)) / katSay, 0, p, { golge: false });
    const rr = rastgele(tohum++);
    for (let i = 0; i < katSay; i++) {
      let xx = -gen / 2 + 0.05;
      while (xx < gen / 2 - 0.12) {
        const w = dolu === 'kutu' ? 0.28 + rr() * 0.1 : 0.03 + rr() * 0.03, h = dolu === 'kutu' ? 0.2 + rr() * 0.08 : 0.2 + rr() * 0.1;
        if (rr() < 0.85) {
          const renk = dolu === 'kutu' ? 0xb8915e : [0x2f4a6d, 0x8a3b3b, 0xd9cbb0, 0x3b5d4a, 0x6b5b95, 0x222833][Math.floor(rr() * 6)];
          blok(w, h, 0.26, malzeme(`kampus:kitap${renk}`, () => new THREE.MeshStandardMaterial({ color: renk, roughness: 0.8 })), xx + w / 2, 0.064 + (i * (yuk - 0.1)) / katSay + h / 2, 0, p, { golge: false });
        }
        xx += w + 0.008;
      }
    }
    g.add(p);
  }
  function beyazTahta(g, x, y, z, ry, gen = 1.6, icerik = 'mimari') {
    const tb = tabela(K, g, gen, 0.95, 512, 304, (c, w, h) => {
      c.fillStyle = '#f7f7f4';
      c.fillRect(0, 0, w, h);
      const rr = rastgele(gen * 100 + icerik.length);
      c.lineWidth = 3;
      const renkler = ['#1d4ed8', '#dc2626', '#16a34a', '#111827'];
      if (icerik === 'kanban') {
        const sutun = ['YAPILACAK', 'SÜRÜYOR', 'TEST', 'BİTTİ'];
        sutun.forEach((ad, i) => {
          c.fillStyle = '#374151';
          c.font = '700 18px system-ui';
          c.fillText(ad, 12 + i * (w / 4), 26);
          for (let k = 0; k < 2 + Math.floor(rr() * 3); k++) {
            c.fillStyle = ['#fde68a', '#bfdbfe', '#fbcfe8', '#bbf7d0'][Math.floor(rr() * 4)];
            c.fillRect(10 + i * (w / 4), 40 + k * 58, w / 4 - 20, 48);
          }
        });
      } else {
        for (let k = 0; k < 6; k++) {
          c.strokeStyle = renkler[k % 4];
          const x0 = 20 + rr() * (w - 160), y0 = 20 + rr() * (h - 90);
          c.strokeRect(x0, y0, 90 + rr() * 50, 44 + rr() * 20);
          c.beginPath();
          c.moveTo(x0 + 90, y0 + 22);
          c.lineTo(x0 + 140 + rr() * 60, y0 + 22 + (rr() - 0.5) * 80);
          c.stroke();
        }
      }
    }, 0.25);
    tb.nesne.position.set(x, y, z);
    tb.nesne.userData.gecilir = true;                   // duvara asılı: yol ızgarasında engel değil
    tb.nesne.rotation.y = ry;
    blok(gen + 0.04, 0.03, 0.06, mal.alu, x + Math.sin(ry) * 0.03, y - 0.49, z + Math.cos(ry) * 0.03, g, { golge: false, ry }).userData.gecilir = true;
  }
  // Duvara asılı tuval pano (grafik, ağ topolojisi, tasarım panosu …)
  function pano(g, x, y, z, ry, gen, yuk, ciz, guc = 0.55, cozG = 512) {
    const t = tabela(K, g, gen, yuk, cozG, Math.round((cozG * yuk) / gen), ciz, guc);
    t.nesne.position.set(x, y, z);
    t.nesne.userData.gecilir = true;
    t.nesne.rotation.y = ry;
    return t;
  }
  const onDuvar = (a, enCok = 3.2) => {
    const xa = a.x0 + 1.75, xb = a.x1 - 0.15, gen = Math.min(enCok, xb - xa);
    return { xa, xb, xm: (xa + xb) / 2, gen };
  };
  function sunucuSirasi(g, xa, adet, z, ry, aralik = 0.66) {
    for (let i = 0; i < adet; i++) K.sunucuDolabi(g, xa + i * aralik, z, ry, tohum++);
  }
  // Masa paravanı: monitörlerin arkasında departman tonunda keçe ve üst kenarında aksan ışığı (masa ry = π)
  function paravan(g, x, z, renk) {
    const kece = malzeme(`kampus:paravan:${renk}`, () => new THREE.MeshStandardMaterial({ color: karistir('#4d5262', renk, 0.42), roughness: 1 }));
    yumusak(1.56, 0.44, 0.035, kece, x, 0.98, z - 0.43, g, { r: 0.012 });
    isik.ekle(x, 1.205, z - 0.43, 1.5, 0.012, 0.04, renk, 1.5);
  }
  // Sarkıt çizgisel armatür: ince çelik askılar ve aksan renginde yanan gövde (x ekseni boyunca)
  function sarkitCizgi(g, x, z, boy, renk, y = 2.5, guc = 1.3) {
    isik.ekle(x, y, z, boy, 0.035, 0.07, renk, guc);
    for (const dx of [-boy / 2 + 0.2, boy / 2 - 0.2]) blok(0.008, DUVAR - y, 0.008, mal.alu, x + dx, (DUVAR + y) / 2, z, g, { golge: false, al: false });
  }
  // Hale sarkıt: tavandan asılı ışıklı halka
  function haleSarkit(g, x, z, yaricap, renk, y = 2.45, guc = 2.0) {
    const halka = ekle(K.onbellek(`kampusHale${yaricap}`, () => new THREE.TorusGeometry(yaricap, 0.025, 8, 64)), isikMal(renk, guc), x, y, z, g, { golge: false, al: false });
    halka.rotation.x = Math.PI / 2;
    halka.userData.gecilir = true;
    for (let i = 0; i < 3; i++) {
      const a = (i / 3) * Math.PI * 2;
      blok(0.006, DUVAR - y, 0.006, mal.alu, x + Math.cos(a) * yaricap, (DUVAR + y) / 2, z + Math.sin(a) * yaricap, g, { golge: false, al: false });
    }
  }
  // Ahşap lamel akustik duvar: düz bir duvar önünde dikey çıtalar (eksen 'x' ya da 'z' boyunca)
  function lamelDuvar(g, eksen, a, b, sabit, yon, yuk = 2.4) {
    const n = Math.floor((b - a) / 0.11);
    blok(eksen === 'x' ? b - a : 0.02, yuk, eksen === 'x' ? 0.02 : b - a, M.koyu, eksen === 'x' ? (a + b) / 2 : sabit, yuk / 2 + 0.08, eksen === 'x' ? sabit : (a + b) / 2, g, { golge: false });
    for (let i = 0; i < n; i++) {
      const p = a + 0.055 + i * ((b - a - 0.11) / Math.max(1, n - 1));
      if (eksen === 'x') blok(0.045, yuk, 0.035, M.lamel, p, yuk / 2 + 0.08, sabit + yon * 0.03, g, { golge: false });
      else blok(0.035, yuk, 0.045, M.lamel, sabit + yon * 0.03, yuk / 2 + 0.08, p, g, { golge: false });
    }
  }
  // Yosun paneli: ince ahşap çerçeve içinde biyofilik duvar (düz yüzey, duvara yaslı)
  function yosunPanel(g, x, y, z, ry, gen, yuk) {
    const p = new THREE.Group();
    p.position.set(x, y, z);
    p.rotation.y = ry;
    blok(gen + 0.08, yuk + 0.08, 0.04, M.lamel, 0, 0, 0, p, { golge: false });
    blok(gen, yuk, 0.03, yosunMalzemesi(K), 0, 0, 0.025, p, { golge: false });
    p.userData.gecilir = true;
    g.add(p);
    return p;
  }
  // Kapı tasarımı: departman aksanıyla kapı portalı (iki yan ışık çubuğu) ve zemindeki eşik şeridi
  function kapiPortali(x, zDuvar, ice, renk) {
    for (const s of [-1, 1]) isik.ekle(x + s * (KAPI / 2 + 0.03), 1.07, zDuvar, 0.025, 2.1, 0.06, renk, 1.5);
    isik.ekle(x, 0.014, zDuvar - ice * 0.12, KAPI - 0.1, 0.004, 0.05, renk, 1.1);
  }

  // ---------- Kabuk: döşeme, cepheler, kolonlar ----------
  function kabukKur(k, g) {
    const G = KAMPUS.G, D = KAMPUS.D, cx = X(G / 2), cz = Z(D / 2);
    const m = kp.merdiven;
    if (k === 0) {
      const d = blok(G + 0.5, 0.45, D + 0.5, mal.metal, cx, -0.245, cz, g, { golge: false });
      const kenar = blok(G + 0.54, 0.03, D + 0.54, mal.markaMor, cx, -0.06, cz, g, { golge: false, al: false });
      K.yansima?.gizlenen.push(d, kenar);
    } else {
      // Döşeme: merdiven boşluğu açık bırakılır (alttaki kol buradan çıkar)
      const parcalar = [
        [kp.x0 - 0.15, kp.x1 + 0.15, kp.z0 - 0.15, m.z0],
        [kp.x0 - 0.15, kp.x1 + 0.15, m.z1, kp.z1 + 0.15],
        [kp.x0 - 0.15, m.xUst, m.z0, m.z1],
        [m.xAlt, kp.x1 + 0.15, m.z0, m.z1],
      ];
      for (const [xa, xb, za, zb] of parcalar) blok(xb - xa, 0.4, zb - za, mal.tavan, (xa + xb) / 2, -0.212, (za + zb) / 2, g);
      blok(G + 0.32, 0.035, 0.035, mal.markaMor, cx, -0.07, kp.z1 + 0.16, g, { golge: false, al: false });
    }
    // Arka ve sağ cephe: cam giydirme cephe ve alüminyum dikmeler
    const H = DUVAR + 0.2;
    K.camPanel(G, H - 0.2, cx, H / 2, kp.z0, g, 0, mal.disCam);
    blok(G, 0.1, 0.12, mal.metal, cx, 0.05, kp.z0, g, { golge: false });
    for (let x = kp.x0 + 1.47; x < kp.x1 - 0.2; x += 1.47) blok(0.05, H - 0.1, 0.09, mal.alu, x, H / 2, kp.z0, g, { golge: false });
    K.camPanel(D, H - 0.2, kp.x1, H / 2, cz, g, Math.PI / 2, mal.disCam);
    blok(0.12, 0.1, D, mal.metal, kp.x1, 0.05, cz, g, { golge: false });
    for (let z = kp.z0 + 1.45; z < kp.z1 - 0.2; z += 1.45) blok(0.09, H - 0.1, 0.05, mal.alu, kp.x1, H / 2, z, g, { golge: false });
    // Sol cephe (loft tarafı): grafit duvar; zemin katta koridor köprüye açılır, üst katlarda koridor ucu camdır
    duvarZ(g, kp.z0, zK0, kp.x0, H, M.grafit, 0.2);
    duvarZ(g, zK1, kp.z1, kp.x0, H, M.grafit, 0.2);
    if (k > 0) K.camPanel(zK1 - zK0, H - 0.2, kp.x0, H / 2, (zK0 + zK1) / 2, g, Math.PI / 2, mal.disCam);
    else blok(0.2, H - 2.5, zK1 - zK0, M.grafit, kp.x0, 2.5 + (H - 2.5) / 2, (zK0 + zK1) / 2, g);
    // Kolonlar: cephe hattında grafit, dipte ve tepede kat renginde ışık halkası
    const katRengi = KAT_RENGI[k];
    const halkaGeo = (r0) => K.onbellek(`kampusKolonHalka${r0}`, () => new THREE.TorusGeometry(r0 + 0.012, 0.012, 6, 40));
    for (const x of [0, 11.6, 22, 33, 44]) {
      for (const [z, r0] of [[kp.z0 + 0.22, 0.2], [kp.z1 - 0.2, 0.18]]) {
        silindir(r0, r0, H, M.kolon, X(x), H / 2, z, g, { seg: 24 });
        for (const y of [0.1, H - 0.14]) ekle(halkaGeo(r0), isikMal(katRengi, 1.8), X(x), y, z, g, { rx: Math.PI / 2, golge: false, al: false });
      }
    }
    // Kat ışıkları: yalnızca kampüs görünümünde ve odaklanınca yanar (genel kuşbakışında her pikselin maliyetini artırır)
    K.noktaIsik(0xfff0dc, 11, 30, cx, 2.6, (zK0 + zK1) / 2, g).userData.kampusIsigi = true;   // kat başına tek ışık (ışık sayısı her pikselin maliyetini artırır)
    // Koridor: grafit terrazzo ve zeminde devre yolu grafiği (ışık şeritleri cam bölmelerin üstündedir)
    const koridor = { x0: kp.x0, x1: kp.x1, z0: zK0, z1: zK1 };
    zeminKapla(K, g, terrazzo(K, 'koyu', G, zK1 - zK0), koridor, false);   // kampüs zemin yansıması kullanmaz (yansıma geçişi kampüsü çizmez)
    koridorGrafigi(k, g);
    // Kat numarası: koridorun başında büyük yazı ve kat yön panosu
    const kt = KAMPUS_KATLARI[k];
    const yp = pano(g, X(12.6), 1.55, zK1 - 0.08, Math.PI, 1.6, 1.0, (c, w, h) => {
      c.fillStyle = '#0b0f24';
      c.fillRect(0, 0, w, h);
      c.fillStyle = '#b593e8';
      c.font = '800 58px system-ui, "Segoe UI", sans-serif';
      c.fillText(kt.ad.toLocaleUpperCase('tr-TR'), 22, 70);
      c.fillStyle = '#aab3e0';
      c.font = '500 20px system-ui';
      c.fillText(kt.baslik, 22, 102);
      c.fillStyle = '#ffffff';
      c.font = '500 17px system-ui';
      kt.odalar.filter((o) => !o.cekirdek).forEach((o, i) => c.fillText(`${o.sira === 'arka' ? '↖' : '↘'}  ${o.ad}`, 22 + (i % 2) * 245, 140 + Math.floor(i / 2) * 26));
    });
    yp.nesne.rotation.y = Math.PI;                       // koridordan okunur
    yp.nesne.position.z = zK1 - 0.09;
    // Güvenlik kameraları ve acil çıkış yönlendirmesi
    kamera(g, kp.x1 - 0.2, 2.55, (zK0 + zK1) / 2, -Math.PI / 2);
    kamera(g, X(13), 2.55, zK0 + 0.1, 0);
    for (const x of [16, 28, 40]) cikisTabelasi(g, X(x), 2.45, (zK0 + zK1) / 2);
  }

  // Odanın koridor kapıları (plan x'i); duvarsız (koridora açık) odalarda null
  function kapiKonumlari(oda) {
    if (oda.tur === 'yoneticiOfis' || oda.tur === 'kucukToplanti') return [oda.x0 + 1.2, oda.x1 - 1.2];
    if (oda.tur === 'resepsiyon' || oda.tur === 'sosyal') return null;
    if (oda.tur === 'ceo') return [oda.x0 + 2.0];
    return [oda.sira === 'arka' ? oda.x1 - 1.0 : oda.x0 + 1.0];
  }

  // Koridor zemin grafiği: baskılı devre izi. Ortada iki paralel ana hat (kat renginde), her odanın kapısına
  // 45° kırılan bir dal ve ucunda halka (via); dalın yanında departman adı. Koridorun başında büyük kat numarası.
  // Tek tuval, tek çizim; saydam ve derinlik yazmaz (yol ızgarasına girmez).
  function koridorGrafigi(k, g) {
    const kat = KAMPUS_KATLARI[k], katRengi = KAT_RENGI[k], G = KAMPUS.G, D = KAMPUS.KORIDOR;
    const W = K.hafif ? 2048 : 4096, Hh = Math.round((W * D) / G), ppm = W / G;
    const dallar = [];
    for (const oda of kat.odalar) {
      const s = oda.sira === 'arka' ? -1 : 1, renk = aksanRengi(oda, k);
      if (oda.tur === 'merdiven') dallar.push({ x: 0.9, s, renk: '#34d399', ad: 'MERDİVEN' }, { x: 8.15, s, renk: '#34d399', ad: '' });
      else if (oda.tur === 'asansor') dallar.push({ x: 2.7, s, renk: katRengi, ad: 'ASANSÖR' });
      else if (oda.tur === 'wc') dallar.push({ x: 8.6, s, renk: '#94a3b8', ad: 'WC' });
      else {
        const kapilar = kapiKonumlari(oda);
        (kapilar ?? [(oda.x0 + oda.x1) / 2]).forEach((x, i) => dallar.push({ x, s, renk, ad: i ? '' : oda.ad, gen: oda.x1 - oda.x0 - 0.6 }));
      }
    }
    const t = tabela(K, g, G, D, W, Hh, (c, w, h) => {
      const px = (m) => m * ppm, zm = h / 2, bus = px(0.13);
      c.lineCap = 'round';
      c.lineJoin = 'round';
      // Büyük kat numarası: köprü ve asansör girişinde (çekirdeğin geri kalanı izometrik açıda WC bloğunun
      // arkasında kalır), kontur yazı ve altında "KAT"
      c.save();
      c.textBaseline = 'middle';
      const no = String(k + 1).padStart(2, '0');
      c.font = `800 ${Math.round(px(1.15))}px system-ui, "Segoe UI", sans-serif`;
      c.lineWidth = px(0.03);
      c.strokeStyle = katRengi;
      c.fillStyle = katRengi;
      c.globalAlpha = 0.3;
      c.fillText(no, px(0.3), zm + px(0.02));
      c.globalAlpha = 0.95;
      c.strokeText(no, px(0.3), zm + px(0.02));
      c.font = `700 ${Math.round(px(0.17))}px system-ui, "Segoe UI", sans-serif`;
      c.fillText('KAT', px(0.36), zm + px(0.62));
      c.restore();
      // Ana hat: iki paralel iz, uçlarda halka
      c.strokeStyle = katRengi;
      c.lineWidth = px(0.045);
      c.globalAlpha = 0.9;
      for (const s of [-1, 1]) {
        c.beginPath(); c.moveTo(px(12.0), zm + s * bus); c.lineTo(px(G - 0.6), zm + s * bus); c.stroke();
        c.beginPath(); c.arc(px(12.0) - px(0.08), zm + s * bus, px(0.08), 0, 7); c.stroke();
      }
      // Dallar: ana hattan 45° kırılıp kapıya uzanır
      for (const d of dallar) {
        const yon = d.s, x = px(d.x), z0 = zm + yon * bus, kir = px(0.42), uc = zm + yon * (h / 2 - px(0.3));
        const bas = d.x < 12 ? x : x - kir;              // çekirdek dalları ana hattın başlangıcından önce: düz iner
        c.strokeStyle = d.renk;
        c.fillStyle = d.renk;
        c.lineWidth = px(0.04);
        c.globalAlpha = 0.95;
        c.beginPath();
        if (d.x < 12) { c.moveTo(x, zm + yon * px(0.55)); c.lineTo(x, uc); }
        else { c.moveTo(bas, z0); c.lineTo(x, z0 + yon * kir); c.lineTo(x, uc); }
        c.stroke();
        if (d.x >= 12) { c.beginPath(); c.arc(bas, z0, px(0.055), 0, 7); c.fill(); }
        c.lineWidth = px(0.03);
        c.beginPath(); c.arc(x, uc, px(0.09), 0, 7); c.stroke();
        c.beginPath(); c.arc(x, uc, px(0.035), 0, 7); c.fill();
        if (d.ad) {
          c.font = `700 ${Math.round(px(0.17))}px system-ui, "Segoe UI", sans-serif`;
          c.textBaseline = 'middle';
          c.textAlign = 'left';
          c.globalAlpha = 0.9;
          c.fillText(K.kisalt(c, d.ad.toLocaleUpperCase('tr-TR'), px(Math.max(1.0, Math.min(3.2, d.gen ?? 1.6)))), x + px(0.18), uc - yon * px(0.27));
        }
      }
      c.globalAlpha = 1;
    }, 0.9);
    t.malzeme.depthWrite = false;
    t.malzeme.roughness = 0.4;
    t.nesne.rotation.x = -Math.PI / 2;
    t.nesne.position.set(X(G / 2), 0.016, (zK0 + zK1) / 2);
    t.nesne.renderOrder = 1;
    t.nesne.userData.gecilir = true;
    return t;
  }

  // ---------- Çekirdek: merdiven, asansörler, WC ----------
  function merdivenSalonu(k, g, oda) {
    const m = kp.merdiven;
    if (k < KAMPUS.KAT_SAYISI - 1) merdivenKur(K, g, m, k > 0, false);
    // Koridor tarafı: merdiven boyunca cam, iki uçtaki sahanlıklar koridora açık
    K.camBolme(m.xUst, m.xAlt, zK0, g, CAM);
    // Merdivenin arkası: mekanik oda ve temizlik odası (kapıları sahanlıklara açılır)
    const zArka = m.z0 - 0.15;
    sivaDuvarX(g, X(0), X(9), zArka, [X(0.9), X(8.15)], -1);
    duvarZ(g, kp.z0, zArka, X(4.5));
    duvarZ(g, kp.z0, zK0, X(9));
    // Mekanik: klima santrali ve kanallar
    yumusak(2.2, 1.6, 1.1, M.gri, X(2.4), 0.8, Z(1.2), g, { r: 0.03 });
    for (let i = 0; i < 3; i++) silindir(0.18, 0.18, 1.2, M.celik, X(1.4 + i * 0.9), 2.1, Z(2.6), g, { seg: 14 });
    blok(3.6, 0.35, 0.5, M.celik, X(2.3), 2.45, Z(3.2), g);
    pano(g, X(2.4), 1.95, Z(0.68), 0, 1.1, 0.32, (c, w, h) => { c.fillStyle = '#1f2937'; c.fillRect(0, 0, w, h); c.fillStyle = '#e5e7eb'; c.font = '700 64px system-ui'; c.fillText('KLİMA / MEKANİK', 24, h * 0.66); }, 0.4);
    // Temizlik ve malzeme: raf ve temizlik arabası
    raf(g, X(6.8), Z(0.4), 0, 1.6, 1.9, 'kutu');
    blok(0.5, 0.8, 0.8, M.sari, X(7.8), 0.45, Z(2.6), g);
    silindir(0.2, 0.2, 0.45, M.koyu, X(6.2), 0.25, Z(3.4), g, { seg: 14 });
    pano(g, X(6.6), 2.25, Z(0.25), 0, 1.0, 0.28, (c, w, h) => { c.fillStyle = '#1f2937'; c.fillRect(0, 0, w, h); c.fillStyle = '#e5e7eb'; c.font = '700 58px system-ui'; c.fillText('TEMİZLİK · MALZEME', 18, h * 0.66); }, 0.4);
    // Yangın kapısı göstergesi ve acil çıkış
    cikisTabelasi(g, X(0.9), 2.45, zK0 + 0.06);
    cikisTabelasi(g, X(8.15), 2.45, zK0 + 0.06);
    sondurucu(g, X(0.35), zK0 - 0.35);
    kamera(g, X(0.2), 2.55, Z(5.6), Math.PI / 2);
    return { x0: X(0), x1: X(9), z0: kp.z0, z1: zK0 };
  }
  function asansorBlogu(k, g) {
    // Asansör kuyuları ön kenara yakın, kapıları koridora bakan asansör holüne açılır
    const zKuyu = Z(12.5);
    duvarX(g, X(0), X(5.4), Z(15.9), DUVAR, M.beton, 0.15);
    duvarZ(g, zKuyu, Z(15.9), X(0.1), DUVAR, M.beton, 0.15);
    duvarZ(g, zKuyu, Z(15.9), X(2.7), DUVAR, M.beton, 0.15);
    duvarZ(g, zKuyu, Z(15.9), X(5.4), DUVAR, M.beton, 0.15);
    duvarZ(g, zK1, kp.z1, X(5.6));
    for (const [i, xm] of [[0, 1.4], [1, 4.05]]) {
      // Kuyu ön yüzü: paslanmaz çelik kapı, çerçeve, çağırma butonu, kat göstergesi
      duvarX(g, X(xm - 1.3), X(xm - 0.5), zKuyu, DUVAR, M.beton, 0.15);
      duvarX(g, X(xm + 0.5), X(xm + 1.3), zKuyu, DUVAR, M.beton, 0.15);
      blok(1.0, DUVAR - 2.15, 0.15, M.beton, X(xm), 2.15 + (DUVAR - 2.15) / 2, zKuyu, g);
      blok(0.98, 2.1, 0.03, M.celik, X(xm), 1.06, zKuyu + 0.09, g);
      blok(0.012, 2.06, 0.035, M.koyu, X(xm), 1.06, zKuyu + 0.09, g, { golge: false });
      blok(0.08, 0.14, 0.02, M.celik, X(xm + 0.68), 1.15, zKuyu + 0.085, g, { golge: false });
      blok(0.025, 0.025, 0.01, M.maviIsik, X(xm + 0.68), 1.18, zKuyu + 0.097, g, { golge: false, al: false });
      const kabinKat = i === 0 ? 0 : 2;                 // kabinler sabit durur (temsilî)
      const gosterge = pano(g, X(xm), 2.32, zKuyu + 0.09, 0, 0.36, 0.14, (c, w, h) => {
        c.fillStyle = '#05070d';
        c.fillRect(0, 0, w, h);
        c.fillStyle = '#f59e0b';
        c.font = '700 96px ui-monospace, Consolas, monospace';
        c.textAlign = 'center';
        c.fillText(`${kabinKat + 1}`, w / 2, h * 0.78);
      }, 0.9);
      gosterge.nesne.renderOrder = 1;
      if (k === kabinKat) {
        // Kabin bu katta: içi görünür (ayna, tutamak, aydınlatma)
        blok(2.2, 0.06, 3.0, M.celik, X(xm), 0.03, Z(14.15), g, { golge: false });
        blok(2.2, 1.4, 0.03, mal.cam, X(xm), 1.3, Z(15.65), g, { golge: false, al: false });
        blok(1.8, 0.04, 0.05, mal.alu, X(xm), 0.95, Z(15.6), g, { golge: false });
      } else {
        blok(2.3, 0.2, 3.1, M.koyu, X(xm), -0.1, Z(14.15), g, { golge: false });
        for (const dx of [-0.6, 0.6]) blok(0.02, DUVAR, 0.02, M.celik, X(xm + dx), DUVAR / 2, Z(14.6), g, { golge: false });
      }
    }
    // Asansör holü: elektrik panosu ve kat network kabineti (IDF) yan duvarda
    const pano1 = new THREE.Group();
    pano1.position.set(X(5.35), 0, Z(10.6));
    pano1.rotation.y = -Math.PI / 2;
    yumusak(0.9, 1.9, 0.32, M.gri, 0, 0.95, 0, pano1, { r: 0.02 });
    blok(0.84, 0.01, 0.005, mal.siyah, 0, 1.0, 0.165, pano1, { golge: false });
    blok(0.08, 0.08, 0.01, M.sari, 0, 1.6, 0.166, pano1, { golge: false });
    g.add(pano1);
    kapiTabelasi(K, g, { x: X(5.33), y: 2.15, z: Z(10.6), ry: -Math.PI / 2, baslik: 'ELEKTRİK PANOSU', gen: 0.8, renk: '#f59e0b' });
    const idf = new THREE.Group();
    idf.position.set(X(5.35), 0, Z(11.75));
    idf.rotation.y = -Math.PI / 2;
    yumusak(0.7, 1.9, 0.6, mal.siyah, 0, 0.95, -0.15, idf, { r: 0.02 });
    blok(0.6, 1.6, 0.012, mal.cam, 0, 1.0, 0.16, idf, { golge: false, al: false });
    for (let i = 0; i < 5; i++) blok(0.5, 0.06, 0.02, i % 2 ? M.koyu : M.gri, 0, 0.6 + i * 0.22, 0.14, idf, { golge: false });
    for (let i = 0; i < 10; i++) blok(0.015, 0.015, 0.006, i % 3 ? M.yesilIsik : M.maviIsik, -0.2 + i * 0.045, 0.82, 0.155, idf, { golge: false, al: false });
    g.add(idf);
    kapiTabelasi(K, g, { x: X(5.33), y: 2.15, z: Z(11.75), ry: -Math.PI / 2, baslik: 'IDF · KAT NETWORK', gen: 0.8, renk: '#38bdf8' });
    sondurucu(g, X(5.25), Z(12.25));
    kartOkuyucu(g, X(5.33), Z(11.25), -1);
    // Asansör holünde biyofilik yosun duvar ve üstünde kat renginde çizgi ışık
    yosunPanel(g, X(0.14), 1.4, Z(11.0), Math.PI / 2, 2.0, 2.0);
    isik.ekle(X(0.17), 2.5, Z(11.0), 0.03, 0.025, 2.1, KAT_RENGI[k], 1.6);
  }
  function wcBlogu(k, g) {
    const bolum = [['Kadın WC', 5.6, 7.6, '#ec4899', 'kadin'], ['Erkek WC', 7.6, 9.6, '#3b82f6', 'erkek'], ['Engelli WC', 9.6, 11.6, '#0ea5e9', 'engelli']];
    const zemin = izgaraMalzemesi(K, 'seramik', 6, 6.5, 0.3, '#e7e5e0', '#cfcac2');
    blok(6, 0.012, 6.5, zemin, X(8.6), 0.006, Z(12.75), g, { golge: false });
    for (const [ad, a, b, renk, tur] of bolum) {
      const xm = X((a + b) / 2);
      if (b < 11.6) duvarZ(g, zK1, kp.z1, X(b));
      // Lavabo tezgâhı (koridor tarafı), kabinler (ön tarafa doğru)
      blok(1.2, 0.06, 0.5, M.laminat, xm - 0.1, 0.84, Z(10.6), g);
      blok(1.2, 0.84, 0.06, M.gri, xm - 0.1, 0.42, Z(10.9), g);
      silindir(0.16, 0.12, 0.08, mal.seramik, xm - 0.1, 0.86, Z(10.6), g, { seg: 16 });
      blok(1.0, 0.7, 0.02, mal.cam, xm - 0.1, 1.55, Z(10.36), g, { golge: false, al: false });
      if (tur === 'engelli') {
        silindir(0.2, 0.18, 0.42, mal.seramik, xm + 0.3, 0.21, Z(14.6), g, { seg: 16 });
        blok(0.42, 0.12, 0.22, mal.seramik, xm + 0.3, 0.5, Z(15.55), g);
        blok(0.03, 0.03, 0.7, M.celik, xm + 0.7, 0.75, Z(14.8), g);
        blok(0.03, 0.03, 0.7, M.celik, xm - 0.15, 0.75, Z(14.8), g);
      } else {
        for (let i = 0; i < 2; i++) {
          const zc = Z(13.4 + i * 1.3);
          duvarX(g, X(a + 0.1), X(b - 0.85), zc - 0.62, 2.0, M.kece, 0.04);
          silindir(0.19, 0.17, 0.4, mal.seramik, X(a + 0.55), 0.2, zc, g, { seg: 16 });
        }
        if (tur === 'erkek') for (let i = 0; i < 2; i++) blok(0.36, 0.55, 0.3, mal.seramik, X(b - 0.3), 0.85, Z(12.6 + i * 0.75), g);
      }
      const simge = simgeMalzemesi(K, `wc-${tur}`, (c, w, h) => {
        c.fillStyle = renk;
        c.fillRect(0, 0, w, h);
        c.fillStyle = '#ffffff';
        c.font = '700 44px system-ui, "Segoe UI", sans-serif';
        c.textAlign = 'center';
        c.textBaseline = 'middle';
        c.fillText(tur === 'kadin' ? '♀ KADIN' : tur === 'erkek' ? '♂ ERKEK' : '♿ ENGELLİ', w / 2, h / 2);
      });
      const p = new THREE.Mesh(K.onbellek('wcSimge', () => new THREE.PlaneGeometry(0.62, 0.31)), simge);
      p.position.set(xm, 2.32, zK1 - 0.07);
      p.rotation.y = Math.PI;
      g.add(p);
      void ad;
    }
    sivaDuvarX(g, X(5.6), X(11.6), zK1, [X(6.6), X(8.6), X(10.6)], 1, M.grafit);
    for (const x of [6.6, 8.6, 10.6]) isik.ekle(X(x), 2.16, zK1 - 0.07, KAPI, 0.02, 0.02, '#cbd5e1', 1.2);
  }

  // ---------- Departman ve oda donanımları ----------
  // Ajan masaları: ry = π (çalışan koridora/kameraya bakar, ekranlar kameraya döner). Dolu ajan yoksa dekor masası.
  function masalariYerlestir(k, g, oda, a, ekipler) {
    const gen = oda.x1 - oda.x0, arka = oda.sira === 'arka';
    const bu = (ekipler.get(oda.id) ?? []).slice(0, odaKapasitesi(oda));      // fazlası panelde loftta oda alır
    const n = bu.length || Math.min(masaSutunu(oda), oda.tur === 'yazilim' ? 2 : 1);
    // Kapı arka sırada sağda, ön sırada solda: masalar karşı duvardan başlar (tek masa ortada)
    const satir = 1;
    for (let i = 0; i < n; i++) {
      const yerel = n === 1 ? gen / 2 : arka ? 1.25 + i * MASA_ARALIK : gen - 1.25 - i * MASA_ARALIK;
      const x = X(oda.x0 + yerel);
      const z = arka ? Z(3.9) : Z(12.1);
      paravan(g, x, z, aksanRengi(oda, k));
      if (bu[i]) {
        const o = masaKur(g, bu[i], sira++, x, z, Math.PI, k);
        if (o) { o.departman = oda.id; sonuc.odalar.push(o); }
      } else masa(g, x, z, Math.PI);
    }
    return { satir, n };
  }

  const DONANIM = {
    ceo(k, g, a) {
      const yon = durumAl?.()?.ofis?.yonetici ?? { ad: 'Pınar Topuz', github: 'CodeByPinar' };
      // Ahşap çıtalı özellik duvarı ve isim tabelası
      blok(6.4, 2.5, 0.08, M.mese, a.xm, 1.3, Z(0.35), g);
      for (let i = 0; i < 22; i++) blok(0.04, 2.5, 0.03, M.ayak, a.xm - 3.1 + i * 0.295, 1.3, Z(0.41), g, { golge: false });
      const t = pano(g, a.xm, 2.05, Z(0.44), 0, 2.6, 0.62, (c, w, h) => {
        c.fillStyle = '#14110f';
        c.fillRect(0, 0, w, h);
        c.fillStyle = '#e8c48a';
        c.font = '700 46px system-ui, "Segoe UI", sans-serif';
        c.fillText(String(yon.ad).toLocaleUpperCase('tr-TR'), 26, 62);
        c.fillStyle = '#f5efe6';
        c.font = '500 24px system-ui';
        c.fillText(`CEO / GENEL MÜDÜR  ·  GitHub: ${yon.github ?? 'CodeByPinar'}`, 26, 104);
      }, 0.7);
      void t;
      // Yönetici masası (L), deri koltuk, misafir koltukları
      yumusak(2.6, 0.06, 1.0, M.mese, a.xm, 0.76, Z(2.6), g, { r: 0.015 });
      blok(2.4, 0.72, 0.06, M.mese, a.xm, 0.38, Z(2.95), g);
      for (const sx of [-1, 1]) blok(0.06, 0.73, 0.9, M.mese, a.xm + sx * 1.25, 0.37, Z(2.6), g);
      K.monitorKur(g, a.xm - 0.4, 0.79, Z(2.35), Math.PI, M.bosEkran, 0.8, 0.45);
      K.monitorKur(g, a.xm + 0.45, 0.79, Z(2.35), Math.PI, M.bosEkran, 0.8, 0.45);
      K.koltukKur(g, a.xm, Z(1.75), 0, M.deri);
      for (const sx of [-1, 1]) {
        const m = K.model('modern_arm_chair_01', a.xm + sx * 0.7, 0, Z(3.9), g, { yukseklik: 0.85, ry: Math.PI });
        if (!m) sandalye(g, a.xm + sx * 0.7, Z(3.9), Math.PI, M.deri);
      }
      // Oturma grubu ve kitaplık
      if (!K.model('Sofa_01', a.x1 - 1.4, 0, Z(4.9), g, { genislik: 2.0, ry: -Math.PI / 2 })) blok(0.9, 0.8, 2.0, M.kece, a.x1 - 1.4, 0.4, Z(4.9), g);
      K.model('coffee_table_round_01', a.x1 - 2.6, 0, Z(4.9), g, { genislik: 0.8 });
      raf(g, a.x0 + 0.4, Z(3.0), Math.PI / 2, 2.2, 2.2);
      K.haliKur(g, 4.0, 3.0, 0xb8ab97, a.xm - 0.2, Z(3.8), false, 'modern');
      bitki(g, a.x1 - 0.5, Z(0.9), 1.5);
      bitki(g, a.x0 + 0.5, Z(1.0), 1.2);
      haleSarkit(g, a.xm, Z(2.6), 0.7, AKSAN.ceo, 2.4, 1.6);
    },
    kurul(k, g, a) {
      yumusak(4.4, 0.06, 1.4, M.mese, a.xm, 0.75, Z(3.2), g, { r: 0.04 });
      for (const dx of [-1.6, 0, 1.6]) blok(0.3, 0.72, 0.6, M.ayak, a.xm + dx, 0.37, Z(3.2), g);
      for (let i = 0; i < 5; i++) for (const sz of [-1, 1]) K.koltukKur(g, a.xm - 1.8 + i * 0.9, Z(3.2 + sz * 1.05), sz > 0 ? Math.PI : 0, M.kumasMor);
      K.koltukKur(g, a.x0 + 0.95, Z(3.2), Math.PI / 2, M.kumasMor);
      K.koltukKur(g, a.x1 - 0.95, Z(3.2), -Math.PI / 2, M.kumasMor);
      sarkitCizgi(g, a.xm, Z(3.2), 3.6, AKSAN['yonetim-kurulu'], 2.35, 1.5);
      pano(g, a.xm, 1.6, Z(0.3), 0, 2.8, 1.4, (c, w, h) => {
        c.fillStyle = '#0b0f24';
        c.fillRect(0, 0, w, h);
        c.fillStyle = '#b593e8';
        c.font = '700 40px system-ui';
        c.fillText('YÖNETİM KURULU', 30, 64);
        c.fillStyle = '#c7cdee';
        c.font = '500 22px system-ui';
        ['Stratejik plan', 'Bütçe ve yatırım', 'Kampüs yol haritası'].forEach((s2, i) => c.fillText(`•  ${s2}`, 34, 120 + i * 38));
      }, 0.5);
      lamelDuvar(g, 'z', Z(0.5), Z(5.9), a.x0 + 0.1, 1, 2.3);
    },
    yoneticiOfis(k, g, a) {
      camDuvar(K, g, 'z', kp.z0, zK0, X((a.oda.x0 + a.oda.x1) / 2), CAM);
      for (const [xm, ry] of [[(a.x0 + a.xm) / 2, Math.PI], [(a.xm + a.x1) / 2, Math.PI]]) {
        masa(g, xm, Z(2.6), ry, { monitor: 1 });
        sandalye(g, xm - 0.45, Z(3.8), Math.PI);
        sandalye(g, xm + 0.45, Z(3.8), Math.PI);
        raf(g, xm, Z(0.4), 0, 1.0, 1.4, 'kutu');
      }
    },
    ik(k, g, a) {
      masaYuvarlak(g, a.xm, Z(3.4), 0.6);
      for (let i = 0; i < 3; i++) sandalye(g, a.xm + Math.sin(i * 2.1) * 0.9, Z(3.4) + Math.cos(i * 2.1) * 0.9, i * 2.1 + Math.PI);
      for (let i = 0; i < 3; i++) yumusak(0.5, 1.3, 0.6, M.gri, a.x0 + 0.6 + i * 0.55, 0.65, Z(0.45), g, { r: 0.02 });
      masa(g, a.xm + 0.7, Z(1.6), Math.PI, { monitor: 1 });
      bitki(g, a.x0 + 0.5, Z(5.6));
    },
    finans(k, g, a) {
      masa(g, a.xm - 0.9, Z(3.0), Math.PI);
      masa(g, a.xm + 1.0, Z(3.0), Math.PI, { monitor: 1 });
      yumusak(0.7, 1.0, 0.6, M.koyu, a.x1 - 0.5, 0.5, Z(0.5), g, { r: 0.03 });
      silindir(0.12, 0.12, 0.03, M.celik, a.x1 - 0.5, 0.6, Z(0.82), g, { rx: Math.PI / 2 });
      pano(g, a.xm, 1.7, Z(0.3), 0, 1.8, 0.9, (c, w, h) => {
        c.fillStyle = '#0f172a';
        c.fillRect(0, 0, w, h);
        c.fillStyle = '#e2e8f0';
        c.font = '700 26px system-ui';
        c.fillText('BÜTÇE · ÇEYREKLİK (temsilî)', 18, 36);
        const rr = rastgele(7);
        for (let i = 0; i < 8; i++) {
          const hh = 40 + rr() * 140;
          c.fillStyle = i % 2 ? '#38bdf8' : '#a78bfa';
          c.fillRect(30 + i * 56, h - 20 - hh, 36, hh);
        }
      });
    },
    hukuk(k, g, a) {
      masa(g, a.xm, Z(3.2), Math.PI, { monitor: 1 });
      raf(g, a.x0 + 0.3, Z(3.0), Math.PI / 2, 2.4, 2.1);
      raf(g, a.xm, Z(0.4), 0, 1.8, 2.1);
      sandalye(g, a.xm - 0.4, Z(4.5), Math.PI, M.deri);
    },
    resepsiyon(k, g, a) {
      // Logolu banko: kavisli, ahşap kaplama ve ışıklı alt şerit
      const z0 = Z(11.6);
      yumusak(3.2, 1.08, 0.7, M.mese, a.x0 + 2.4, 0.54, z0, g, { r: 0.05 });
      yumusak(3.3, 0.04, 0.8, mal.beyaz, a.x0 + 2.4, 1.1, z0, g, { r: 0.015 });
      blok(3.0, 0.03, 0.02, mal.markaMor, a.x0 + 2.4, 0.1, z0 - 0.36, g, { golge: false, al: false });
      K.koltukKur(g, a.x0 + 2.0, Z(12.5), Math.PI);
      K.monitorKur(g, a.x0 + 2.4, 0.76, Z(11.85), 0, M.bosEkran);
      const logo = pano(g, a.x0 + 2.4, 1.9, Z(13.3), Math.PI, 2.6, 0.7, (c, w, h) => {
        c.fillStyle = '#0b0f24';
        c.fillRect(0, 0, w, h);
        c.fillStyle = '#ffffff';
        c.font = '800 78px system-ui, "Segoe UI", sans-serif';
        c.fillText('PINAR', 30, 100);
        c.fillStyle = '#b593e8';
        c.fillText('HQ', 280, 100);
        c.fillStyle = '#aab3e0';
        c.font = '500 22px system-ui';
        c.fillText('Kampüs · Ana giriş ve resepsiyon', 32, 132);
      }, 0.7);
      blok(2.8, 2.4, 0.1, yosunMalzemesi(K), a.x0 + 2.4, 1.2, Z(13.38), g);                  // biyofilik logo duvarı
      blok(2.92, 0.06, 0.18, M.lamel, a.x0 + 2.4, 2.43, Z(13.38), g, { golge: false });
      for (const dx of [-1.43, 1.43]) blok(0.06, 2.46, 0.18, M.lamel, a.x0 + 2.4 + dx, 1.23, Z(13.38), g, { golge: false });
      haleSarkit(g, a.x0 + 2.4, Z(11.7), 1.25, AKSAN.resepsiyon, 2.5, 2.2);
      haleSarkit(g, a.x0 + 2.4, Z(11.7), 0.85, KAT_RENGI[1], 2.42, 1.6);
      const zl = tabela(K, g, 2.2, 2.2, 512, 512, (c, w) => {
        c.strokeStyle = '#b593e8';
        c.lineWidth = 7;
        c.beginPath(); c.arc(w / 2, w / 2, w / 2 - 14, 0, 7); c.stroke();
        c.strokeStyle = '#38d6e8';
        c.lineWidth = 3;
        c.beginPath(); c.arc(w / 2, w / 2, w / 2 - 34, 0, 7); c.stroke();
        c.textAlign = 'center';
        c.textBaseline = 'middle';
        c.fillStyle = '#e9e4f5';
        c.font = '800 96px system-ui, "Segoe UI", sans-serif';
        c.fillText('PINAR', w / 2, w / 2 - 34);
        c.fillStyle = '#b593e8';
        c.fillText('HQ', w / 2, w / 2 + 66);
      }, 0.35);
      zl.malzeme.depthWrite = false;
      zl.nesne.rotation.x = -Math.PI / 2;
      zl.nesne.position.set(a.x0 + 5.0, 0.016, Z(11.1));
      zl.nesne.renderOrder = 1;
      zl.nesne.userData.gecilir = true;
      pano(g, a.x0 + 2.4, 1.9, Z(13.46), 0, 2.6, 0.7, (c, w, h) => { c.fillStyle = "#0b0f24"; c.fillRect(0, 0, w, h); c.fillStyle = "#ffffff"; c.font = "800 78px system-ui"; c.fillText("PINAR", 30, 100); c.fillStyle = "#b593e8"; c.fillText("HQ", 280, 100); c.fillStyle = "#aab3e0"; c.font = "500 22px system-ui"; c.fillText("Hoş geldiniz · Welcome", 32, 132); }, 0.7);
      void logo;
      // Bekleme salonu
      K.haliKur(g, 3.6, 2.8, 0xcabca5, a.x1 - 2.3, Z(13.6), false, 'modern');
      if (!K.model('sofa_02', a.x1 - 2.3, 0, Z(15.0), g, { genislik: 2.2, ry: Math.PI })) blok(2.2, 0.8, 0.9, M.kece, a.x1 - 2.3, 0.4, Z(15.0), g);
      for (const dx of [-1.35, 1.35]) if (!K.model('ArmChair_01', a.x1 - 2.3 + dx, 0, Z(13.0), g, { yukseklik: 0.9, ry: dx < 0 ? Math.PI / 2 : -Math.PI / 2 })) sandalye(g, a.x1 - 2.3 + dx, Z(13.0), 0);
      K.model('coffee_table_round_01', a.x1 - 2.3, 0, Z(13.3), g, { genislik: 0.8 });
      bitki(g, a.x1 - 0.5, Z(10.2), 1.6);
      bitki(g, a.x0 + 0.6, Z(15.3), 1.3);
      // Kartlı geçiş turnikeleri (koridorun kenarlarında, yolu kapatmaz)
      for (const z of [zK0 + 0.25, zK1 - 0.25]) {
        yumusak(0.9, 1.0, 0.22, M.celik, X(10.8), 0.5, z, g, { r: 0.03 });
        blok(0.7, 0.02, 0.15, M.yesilIsik, X(10.8), 1.01, z, g, { golge: false, al: false });
      }
      return { oturma: [
        { x: a.x1 - 2.3 - 0.6, z: Z(14.75), ry: Math.PI, yuk: 0.45 },
        { x: a.x1 - 2.3 + 0.6, z: Z(14.75), ry: Math.PI, yuk: 0.45 },
      ] };
    },
    konferans(k, g, a) {
      // Ekran sol duvarda; koltuklar dört sıra, beşer koltuk, ekrana dönük (−x)
      const ekranX = a.x0 + 0.15;
      pano(g, ekranX + 0.05, 1.75, Z(12.75), Math.PI / 2, 4.2, 2.1, (c, w, h) => {
        c.fillStyle = '#0b0f24';
        c.fillRect(0, 0, w, h);
        c.fillStyle = '#b593e8';
        c.font = '800 54px system-ui';
        c.fillText('PINAR HQ', 34, 84);
        c.fillStyle = '#e5e7f8';
        c.font = '500 30px system-ui';
        c.fillText('Kampüs bilgilendirme toplantısı', 34, 138);
        c.fillStyle = '#8b93c7';
        c.font = '500 22px system-ui';
        c.fillText('15–25 kişilik konferans salonu', 34, 182);
      }, 0.6);
      blok(0.6, 0.3, 4.0, M.koyu, ekranX + 1.2, 0.15, Z(13.4), g);                          // sahne (kapının önü boş)
      yumusak(0.5, 1.1, 0.4, M.mese, ekranX + 1.3, 0.55 + 0.3, Z(14.6), g, { r: 0.03 });     // kürsü
      const oturma = [];
      for (let s = 0; s < 4; s++) for (let i = 0; i < 5; i++) {
        const x = a.x0 + 3.0 + s * 1.35, z = Z(10.8 + i * 1.0);
        sandalye(g, x, z, -Math.PI / 2, M.kumasMor);
        oturma.push({ x, z, ry: -Math.PI / 2, yuk: 0.5 });
      }
      lamelDuvar(g, 'z', Z(10.0), Z(15.8), a.x1 - 0.1, -1, 2.4);
      isik.ekle(ekranX + 1.51, 0.05, Z(13.4), 0.02, 0.03, 3.96, AKSAN.konferans, 1.8);
      return { oturma, bak: [ekranX, KAT_Y * k + 1.7, Z(12.75)] };
    },
    kafeterya(k, g, a) {
      // Tezgâh sol duvar boyunca: kahve makinesi, su sebili, buzdolabı
      const tx = a.x0 + 0.5;
      blok(0.7, 0.92, 3.0, M.laminat, tx, 0.46, Z(13.1), g);                              // kapının önü (z < 11,1) boş
      blok(0.74, 0.04, 3.04, mal.beyaz, tx, 0.94, Z(13.1), g);
      yumusak(0.4, 0.45, 0.4, mal.siyah, tx, 1.18, Z(12.0), g, { r: 0.03 });
      blok(0.2, 0.04, 0.01, M.sicakIsik, tx + 0.2, 1.3, Z(12.0), g, { golge: false, al: false, ry: Math.PI / 2 });
      yumusak(0.35, 1.2, 0.35, mal.beyaz, tx, 0.6, Z(15.6), g, { r: 0.04 });
      silindir(0.12, 0.12, 0.38, M.maviIsik, tx, 1.39, Z(15.6), g, { seg: 14 });
      yumusak(0.7, 1.9, 0.7, M.celik, tx + 0.05, 0.95, Z(15.0), g, { r: 0.03 });
      for (let i = 0; i < 3; i++) silindir(0.16, 0.12, 0.08, M.mese, tx, 0.99, Z(12.7 + i * 0.4), g, { seg: 16 });
      const oturma = [];
      const masalar = [[a.x0 + 3.2, Z(11.6)], [a.x0 + 5.6, Z(11.6)], [a.x0 + 3.2, Z(14.3)], [a.x0 + 5.6, Z(14.3)]];
      for (const [mx, mz] of masalar) {
        masaYuvarlak(g, mx, mz, 0.5, M.mese);
        for (let i = 0; i < 3; i++) {
          const aci = i * ((Math.PI * 2) / 3) + 0.3, x = mx + Math.sin(aci) * 0.78, z = mz + Math.cos(aci) * 0.78;
          sandalye(g, x, z, aci + Math.PI);
          oturma.push({ x, z, ry: aci + Math.PI, yuk: 0.47 });
        }
      }
      bitki(g, a.x1 - 0.5, Z(15.4), 1.3);
      for (const [mx, mz] of masalar) {
        ekle(kureGeo(0.15, 20), M.sicakIsik, mx, 2.15, mz, g, { golge: false, al: false });
        blok(0.006, DUVAR - 2.28, 0.006, mal.alu, mx, (DUVAR + 2.28) / 2, mz, g, { golge: false, al: false });
      }
      isik.ekle(tx + 0.38, 0.95, Z(13.1), 0.012, 0.02, 3.0, AKSAN.kafeterya, 1.4);     // tezgâh kenarı
      bitki(g, a.x1 - 0.45, Z(10.1), 1.2);
      return {
        oturma,
        duraklar: {
          'kampus-kahve': { x: tx + 0.75, z: Z(12.0), ry: -Math.PI / 2 },
          'kampus-su': { x: tx + 0.75, z: Z(15.4), ry: -Math.PI / 2 },
          'kampus-bufe': { x: tx + 0.75, z: Z(13.6), ry: -Math.PI / 2 },
        },
      };
    },
    sosyal(k, g, a) {
      K.haliKur(g, 4.4, 3.6, 0x9b8f9f, a.xm, Z(13.2), false, 'kilim');
      const oturma = [];
      if (!K.model('Sofa_01', a.xm, 0, Z(15.0), g, { genislik: 2.4, ry: Math.PI })) blok(2.4, 0.8, 0.9, M.kece, a.xm, 0.4, Z(15.0), g);
      oturma.push({ x: a.xm - 0.6, z: Z(14.75), ry: Math.PI, yuk: 0.45 }, { x: a.xm + 0.6, z: Z(14.75), ry: Math.PI, yuk: 0.45 });
      for (const [dx, ry] of [[-1.7, Math.PI / 2], [1.7, -Math.PI / 2]]) {
        if (!K.model('modern_arm_chair_01', a.xm + dx, 0, Z(12.9), g, { yukseklik: 0.85, ry })) sandalye(g, a.xm + dx, Z(12.9), ry);
        oturma.push({ x: a.xm + dx, z: Z(12.9), ry, yuk: 0.45 });
      }
      K.model('coffee_table_round_01', a.xm, 0, Z(13.4), g, { genislik: 1.0 });
      raf(g, a.x1 - 0.35, Z(12.5), -Math.PI / 2, 2.0, 1.6);
      for (let i = 0; i < 2; i++) {
        const p = ekle(kureGeo(0.42, 16), M.kece, a.x0 + 0.9 + i * 0.95, 0.3, Z(10.6), g);
        p.scale.y = 0.7;
      }
      bitki(g, a.x0 + 0.5, Z(15.4), 1.4);
      bitki(g, a.x1 - 0.5, Z(15.5), 1.6);
      haleSarkit(g, a.xm, Z(13.4), 0.9, AKSAN.sosyal, 2.45, 1.7);
      return { oturma };
    },
    yazilim(k, g, a) {
      beyazTahta(g, a.xm, 1.55, Z(0.3), 0, Math.min(2.4, a.g - 1.2), 'mimari');
      bitki(g, a.x1 - 0.45, Z(0.8));
      if (a.g > 6) raf(g, a.x0 + 0.35, Z(5.2), Math.PI / 2, 1.4, 1.2, 'kutu');
    },
    mobil(k, g, a) {
      pano(g, a.xm, 1.6, Z(0.3), 0, Math.min(2.6, a.g - 1.0), 1.0, (c, w, h) => {
        c.fillStyle = '#111827';
        c.fillRect(0, 0, w, h);
        const rr = rastgele(9);
        for (let i = 0; i < 7; i++) {
          const x = 20 + i * 68, tel = i % 3 === 2;
          c.fillStyle = '#374151';
          c.fillRect(x, 40, tel ? 60 : 40, tel ? 80 : 76);
          c.fillStyle = ['#38bdf8', '#a78bfa', '#34d399', '#f472b6'][Math.floor(rr() * 4)];
          c.fillRect(x + 4, 46, (tel ? 60 : 40) - 8, (tel ? 80 : 76) - 14);
        }
        c.fillStyle = '#e5e7eb';
        c.font = '700 22px system-ui';
        c.fillText('TEST CİHAZLARI · Android / iOS', 20, h - 24);
      });
      bitki(g, a.x1 - 0.45, Z(0.8));
    },
    tasarim(k, g, a) {
      pano(g, a.xm - 0.6, 1.6, Z(0.3), 0, 2.2, 1.2, (c, w, h) => {
        const renkler = ['#f9d5bb', '#b593e8', '#8fd3c7', '#f6c47a', '#3b4252', '#e8b4c8'];
        c.fillStyle = '#faf7f2';
        c.fillRect(0, 0, w, h);
        renkler.forEach((rk, i) => { c.fillStyle = rk; c.fillRect(20 + i * 78, 20, 66, 66); });
        c.fillStyle = '#d1d5db';
        for (let i = 0; i < 3; i++) c.fillRect(20 + i * 160, 110, 140, 150);
        c.fillStyle = '#111827';
        c.font = '700 22px system-ui';
        c.fillText('MOOD BOARD · Tasarım sistemi', 20, h - 18);
      });
      masaYuvarlak(g, a.x0 + 0.95, Z(1.3), 0.5);                                         // çizim tableti masa sırasının dışında
      blok(0.6, 0.02, 0.42, mal.siyah, a.x0 + 0.95, 0.77, Z(1.3), g);
      bitki(g, a.x0 + 0.45, Z(5.8), 1.3);
    },
    qa(k, g, a) {
      beyazTahta(g, a.xm - 0.5, 1.55, Z(0.3), 0, 2.4, 'kanban');
      raf(g, a.x1 - 0.35, Z(2.2), -Math.PI / 2, 1.6, 1.6, 'kutu');
      pano(g, a.x1 - 0.12, 1.5, Z(4.8), -Math.PI / 2, 1.4, 0.8, (c, w, h) => {
        c.fillStyle = '#0f172a';
        c.fillRect(0, 0, w, h);
        c.font = '700 24px ui-monospace, Consolas, monospace';
        c.fillStyle = '#e2e8f0';
        c.fillText('TEST SONUÇLARI', 20, 40);
        c.fillStyle = '#94a3b8';
        c.font = '500 18px system-ui';
        c.fillText('Son çalıştırma bekleniyor', 20, 80);
      });
    },
    devops(k, g, a) {
      const d = onDuvar(a, 3.0);
      pano(g, d.xm, 1.65, zK1 + 0.08, 0, d.gen, 0.9, (c, w, h) => {
        c.fillStyle = '#0b1020';
        c.fillRect(0, 0, w, h);
        c.font = '700 24px system-ui';
        c.fillStyle = '#e2e8f0';
        c.fillText('CI/CD BORU HATTI', 18, 34);
        const adim = ['build', 'test', 'image', 'staging', 'prod'];
        adim.forEach((s2, i) => {
          c.fillStyle = '#1f2937';
          c.fillRect(18 + i * 96, 60, 80, 44);
          c.fillStyle = '#94a3b8';
          c.font = '600 17px ui-monospace, Consolas, monospace';
          c.fillText(s2, 26 + i * 96, 88);
        });
        c.fillStyle = '#64748b';
        c.font = '500 15px system-ui';
        c.fillText('Bağlı CI servisi yok · temsilî akış', 18, h - 14);
      });
      K.sunucuDolabi(g, a.x1 - 0.5, Z(15.2), Math.PI, tohum++);
      bitki(g, a.x0 + 0.45, Z(15.4));
    },
    siber(k, g, a) {
      const d = onDuvar(a);
      blok(d.xb - d.xa, 2.4, 0.06, M.koyu, d.xm, 1.25, zK1 + 0.1, g).userData.gecilir = true;
      pano(g, d.xm, 1.7, zK1 + 0.14, 0, d.gen - 0.2, 1.1, (c, w, h) => {
        c.fillStyle = '#0a0f1a';
        c.fillRect(0, 0, w, h);
        c.fillStyle = '#f87171';
        c.font = '700 24px system-ui';
        c.fillText('TEHDİT PANOSU', 18, 34);
        c.fillStyle = '#94a3b8';
        c.font = '500 17px system-ui';
        ['Kimlik avı farkındalığı', 'Yama takvimi', 'Erişim gözden geçirme'].forEach((s2, i) => c.fillText(`▸ ${s2}`, 20, 62 + i * ((h - 76) / 2)));
      });
    },
    agSistem(k, g, a) {
      const d = onDuvar(a);
      pano(g, d.xm, 1.65, zK1 + 0.08, 0, d.gen, 1.1, (c, w, h) => {
        c.fillStyle = '#0b1020';
        c.fillRect(0, 0, w, h);
        c.strokeStyle = '#38bdf8';
        c.lineWidth = 3;
        const sy = [0.18, 0.45, 0.72].map((o) => h * o);
        const nokta = [[w / 2, sy[0]], [w * 0.25, sy[1]], [w * 0.75, sy[1]], [w * 0.12, sy[2]], [w * 0.38, sy[2]], [w * 0.62, sy[2]], [w * 0.88, sy[2]]];
        [[0, 1], [0, 2], [1, 3], [1, 4], [2, 5], [2, 6]].forEach(([p, q]) => { c.beginPath(); c.moveTo(...nokta[p]); c.lineTo(...nokta[q]); c.stroke(); });
        nokta.forEach(([x, y], i) => { c.fillStyle = i ? '#a78bfa' : '#34d399'; c.fillRect(x - 18, y - 12, 36, 24); });
        c.fillStyle = '#94a3b8';
        c.font = '500 16px system-ui';
        c.fillText('Ağ topolojisi (temsilî)', 14, h - 12);
      });
      K.sunucuDolabi(g, a.x1 - 0.45, Z(15.2), Math.PI, tohum++);
    },
    itDestek(k, g, a) {
      raf(g, a.x1 - 0.3, Z(13.0), -Math.PI / 2, 2.2, 1.6, 'kutu');
      for (let i = 0; i < 3; i++) K.model('classic_laptop', a.x1 - 0.35, 0.64 + i * 0.002, Z(12.2 + i * 0.6), g, { genislik: 0.33, ry: -Math.PI / 2 });
    },
    proje(k, g, a) {
      const d = onDuvar(a);
      beyazTahta(g, d.xm, 1.55, zK1 + 0.08, 0, d.gen, 'kanban');
      bitki(g, a.x1 - 0.4, Z(15.4));
    },
    kucukToplanti(k, g, a) {
      camDuvar(K, g, 'z', zK1, kp.z1, a.xm, CAM);
      for (const xm of [(a.x0 + a.xm) / 2, (a.xm + a.x1) / 2]) {
        yumusak(1.4, 0.04, 0.9, M.mese, xm, 0.74, Z(13.0), g, { r: 0.03 });
        blok(0.12, 0.72, 0.5, M.ayak, xm, 0.37, Z(13.0), g);
        for (const [dx, dz, ry] of [[-0.45, -0.75, 0], [0.45, -0.75, 0], [-0.45, 0.75, Math.PI], [0.45, 0.75, Math.PI]]) sandalye(g, xm + dx, Z(13.0) + dz, ry, M.keceLila);
        pano(g, xm, 1.6, Z(15.8), Math.PI, 1.4, 0.8, (c, w, h) => { c.fillStyle = '#0b0f24'; c.fillRect(0, 0, w, h); c.fillStyle = '#8b93c7'; c.font = '600 30px system-ui'; c.fillText('Toplantı odası', 24, h / 2); }, 0.4);
      }
    },
    sessiz(k, g, a) {
      for (const z of [Z(12.2), Z(14.7)]) {
        yumusak(a.g - 0.4, 2.2, 0.08, M.keceAdacayi, a.xm, 1.1, z - 0.9, g, { r: 0.02 });
        masa(g, a.xm, z, Math.PI, { monitor: 1, gen: 1.2 });
      }
    },
    telefon(k, g, a) {
      for (let i = 0; i < 3; i++) {
        const z = Z(11.4 + i * 1.5);
        for (const dx of [-0.55, 0.55]) blok(0.05, 2.2, 1.2, M.kumasCam, a.xm + dx, 1.1, z + 0.4, g);
        blok(1.15, 2.2, 0.05, M.kumasCam, a.xm, 1.1, z + 1.0, g);
        blok(1.1, 0.04, 0.05, M.sicakIsik, a.xm, 2.18, z + 0.4, g, { golge: false, al: false });
        sandalye(g, a.xm, z + 0.55, Math.PI);
      }
    },
    sunucu(k, g, a) {
      // Yükseltilmiş döşeme, iki sıra raf (soğuk koridor ortada), hassas klima, gazlı söndürme
      for (let s2 = 0; s2 < 2; s2++) sunucuSirasi(g, a.x0 + 1.5, 9, Z(1.4 + s2 * 2.6), s2 ? Math.PI : 0);
      blok(6.2, 2.1, 0.03, mal.cam, a.x0 + 4.1, 1.05, Z(2.7), g, { golge: false, al: false });     // soğuk koridor kapağı
      for (const dz of [-0.55, 0.55]) isik.ekle(a.x0 + 4.1, 0.02, Z(2.7) + dz, 5.8, 0.006, 0.05, AKSAN.sunucu, 1.3);
      for (const z of [Z(0.6), Z(2.8)]) {
        yumusak(1.0, 2.0, 0.85, M.gri, a.x1 - 0.7, 1.0, z, g, { r: 0.03 });
        blok(0.7, 0.4, 0.02, M.koyu, a.x1 - 0.7, 1.5, z + 0.43, g, { golge: false });
      }
      for (let i = 0; i < 3; i++) silindir(0.14, 0.14, 1.3, M.kirmizi, a.x0 + 0.35, 0.65, Z(4.6 + i * 0.36), g, { seg: 12 });
      kamera(g, a.x1 - 0.2, 2.5, Z(3.2), -Math.PI / 2);
      return { panoYeri: { x: a.x0 + 0.08, z: Z(1.6), ry: Math.PI / 2 } };
    },
    networkOda(k, g, a) {
      sunucuSirasi(g, a.x0 + 0.7, 5, Z(1.2), 0);
      for (let i = 0; i < 2; i++) {
        yumusak(0.5, 1.0, 0.3, M.gri, a.x0 + 1.0 + i * 0.7, 0.5, Z(5.6), g, { r: 0.02 });
        kapiTabelasi(K, g, { x: a.x0 + 1.0 + i * 0.7, y: 1.2, z: Z(5.44), ry: Math.PI, baslik: `ISS-${i + 1}`, gen: 0.42, renk: '#38bdf8' });
      }
      // Altyapı panosu: tasarım özellikleri (canlı durum değil)
      pano(g, a.x1 - 0.1, 1.55, Z(3.6), -Math.PI / 2, 2.6, 1.5, (c, w, h) => {
        c.fillStyle = '#0b1020';
        c.fillRect(0, 0, w, h);
        c.fillStyle = '#e2e8f0';
        c.font = '700 26px system-ui';
        c.fillText('BİNA ALTYAPISI', 18, 36);
        c.font = '500 16px system-ui';
        const satir = [['İnternet', 'İki farklı ISS, yedekli'], ['Omurga', 'Cat6A + fiber optik'], ['Kablosuz', 'Kurumsal Wi-Fi 6/7'], ['Güvenlik', 'Firewall · VLAN · NAC'],
          ['Sunucu', 'Sanallaştırma kümesi'], ['Enerji', 'UPS + jeneratör'], ['Soğutma', 'Hassas klima'], ['Yangın', 'Erken algılama + gazlı söndürme'], ['Erişim', 'Kartlı geçiş'], ['Yedek', 'Yerel + harici']];
        satir.forEach(([b, d], i) => { c.fillStyle = '#7dd3fc'; c.fillText(b, 18, 70 + i * 19); c.fillStyle = '#cbd5e1'; c.fillText(d, 120, 70 + i * 19); });
        c.fillStyle = '#64748b';
        c.fillText('Temsilî tasarım · gerçek donanıma bağlı değil', 18, h - 10);
      }, 0.6);
    },
    soc(k, g, a) {
      blok(a.g - 0.2, 2.5, 0.08, M.koyu, a.xm, 1.3, Z(0.3), g);
      return { socDuvari: { x: a.xm, y: 1.55, z: Z(0.36), g: a.g - 1.0 } };
    },
    pentest(k, g, a) {
      blok(a.g - 0.2, 2.5, 0.08, M.koyu, a.xm, 1.3, Z(0.3), g);
      pano(g, a.xm, 1.65, Z(0.36), 0, a.g - 1.2, 1.0, (c, w, h) => {
        c.fillStyle = '#12070a';
        c.fillRect(0, 0, w, h);
        c.fillStyle = '#fca5a5';
        c.font = '700 24px ui-monospace, Consolas, monospace';
        c.fillText('YETKİLİ TEST ORTAMI', 18, 36);
        c.fillStyle = '#fecaca';
        c.font = '500 17px system-ui';
        ['İzole laboratuvar ağı', 'Yalnızca yazılı yetkiyle', 'Kapsam ve kurallar panoda'].forEach((s2, i) => c.fillText(`▸ ${s2}`, 20, 76 + i * 28));
      });
      K.sunucuDolabi(g, a.x1 - 0.5, Z(1.0), 0, tohum++);
    },
    sanal(k, g, a) {
      sunucuSirasi(g, a.x0 + 0.7, Math.max(2, Math.floor((a.g - 1.4) / 0.66)), Z(0.9), 0);
      pano(g, a.x1 - 0.1, 1.55, Z(4.6), -Math.PI / 2, 1.5, 0.8, (c, w, h) => {
        c.fillStyle = '#0b1020';
        c.fillRect(0, 0, w, h);
        c.fillStyle = '#e2e8f0';
        c.font = '700 22px system-ui';
        c.fillText('SANALLAŞTIRMA KÜMESİ', 16, 32);
        c.fillStyle = '#94a3b8';
        c.font = '500 16px system-ui';
        ['Proxmox VE', 'VMware vSphere', 'Hyper-V'].forEach((s2, i) => c.fillText(`■ ${s2}`, 18, 66 + i * 26));
      });
    },
    netLab(k, g, a) {
      sunucuSirasi(g, a.x0 + 0.7, 3, Z(0.9), 0);
      blok(2.4, 0.05, 0.8, M.mese, a.xm + 0.6, 0.9, Z(3.6), g);
      for (const dx of [-1.1, 1.1]) blok(0.05, 0.88, 0.7, M.ayak, a.xm + 0.6 + dx, 0.44, Z(3.6), g);
      for (let i = 0; i < 3; i++) blok(0.44, 0.06, 0.3, i === 1 ? mal.siyah : M.celik, a.xm - 0.2 + i * 0.55, 0.96, Z(3.6), g);
      sandalye(g, a.xm + 0.6, Z(4.5), Math.PI);
      pano(g, a.x1 - 0.1, 1.55, Z(4.6), -Math.PI / 2, 1.5, 0.7, (c, w, h) => {
        c.fillStyle = '#0b1020';
        c.fillRect(0, 0, w, h);
        c.fillStyle = '#e2e8f0';
        c.font = '700 22px system-ui';
        c.fillText('NETWORK LAB', 16, 32);
        c.fillStyle = '#94a3b8';
        c.font = '500 16px system-ui';
        c.fillText('Cisco · MikroTik · OPNsense', 18, 70);
      });
    },
    ups(k, g, a) {
      for (let i = 0; i < 3; i++) yumusak(0.8, 1.9, 0.8, M.gri, a.x0 + 0.65 + i * 0.95, 0.95, Z(15.3), g, { r: 0.02 });
      for (let i = 0; i < 2; i++) for (let j = 0; j < 4; j++) blok(0.5, 0.25, 0.3, M.koyu, a.x0 + 0.6 + i * 0.6, 0.2 + j * 0.3, Z(13.2), g);
      yumusak(1.2, 1.8, 0.35, M.gri, a.x1 - 0.4, 0.9, Z(12.6), g, { r: 0.02, ry: -Math.PI / 2 });
      blok(0.06, 0.06, 0.005, M.sari, a.x1 - 0.6, 1.5, Z(12.6), g, { golge: false });
      pano(g, a.xm, 2.2, Z(15.75), Math.PI, 1.4, 0.4, (c, w, h) => { c.fillStyle = '#1f2937'; c.fillRect(0, 0, w, h); c.fillStyle = '#facc15'; c.font = '700 60px system-ui'; c.fillText('⚡ UPS · ELEKTRİK', 20, h * 0.68); }, 0.5);
    },
    yedekleme(k, g, a) {
      sunucuSirasi(g, a.x0 + 0.6, Math.max(2, Math.floor((a.g - 1.0) / 0.66)), Z(15.3), Math.PI);
      yumusak(1.2, 1.9, 0.8, M.koyu, a.xm, 0.95, Z(12.6), g, { r: 0.02 });
      blok(1.0, 0.5, 0.02, mal.cam, a.xm, 1.3, Z(13.02), g, { golge: false, al: false });
    },
    depo(k, g, a) {
      raf(g, a.x0 + 0.3, Z(13.4), Math.PI / 2, 3.8, 2.0, 'kutu');
      raf(g, a.x1 - 0.3, Z(13.4), -Math.PI / 2, 3.8, 2.0, 'kutu');
      for (let i = 0; i < 2; i++) silindir(0.3, 0.3, 0.2, M.koyu, a.xm, 0.1 + i * 0.22, Z(15.2), g, { seg: 16, rx: 0 });
    },
    donanim(k, g, a) {
      blok(a.g - 1.0, 0.05, 0.8, M.mese, a.xm, 0.9, Z(15.4), g);
      for (const dx of [-1, 1]) blok(0.05, 0.88, 0.7, M.ayak, a.xm + dx * ((a.g - 1.2) / 2), 0.44, Z(15.4), g);
      blok(a.g - 1.1, 0.004, 0.7, malzeme('kampus:antistatik', () => new THREE.MeshStandardMaterial({ color: 0x2b6cb0, roughness: 0.8 })), a.xm, 0.926, Z(15.4), g, { golge: false });
      for (let i = 0; i < 3; i++) yumusak(0.34, 0.2, 0.28, i === 1 ? M.koyu : M.gri, a.xm - 0.9 + i * 0.8, 1.03, Z(15.35), g, { r: 0.015 });
      raf(g, a.x1 - 0.3, Z(11.4), -Math.PI / 2, 1.6, 1.6, 'kutu');
    },
    arge(k, g, a) {
      const d = onDuvar(a);
      beyazTahta(g, d.xm, 1.55, zK1 + 0.08, 0, d.gen, 'mimari');
      masaYuvarlak(g, a.x1 - 0.9, Z(15.0), 0.45);
      ekle(kureGeo(0.12, 16), M.morIsik, a.x1 - 0.9, 0.9, Z(15.0), g, { golge: false });
    },
    ai(k, g, a) {
      sunucuSirasi(g, a.x1 - 2.2, 3, Z(15.4), Math.PI);
      const d = onDuvar(a);
      pano(g, d.xm, 1.65, zK1 + 0.08, 0, d.gen, 1.1, (c, w, h) => {
        c.fillStyle = '#0d0a1f';
        c.fillRect(0, 0, w, h);
        c.fillStyle = '#c4b5fd';
        c.font = '700 24px system-ui';
        c.fillText('MODEL EĞİTİMİ', 18, 34);
        c.strokeStyle = '#a78bfa';
        c.lineWidth = 3;
        c.beginPath();
        for (let i = 0; i <= 40; i++) { const x = 20 + i * ((w - 40) / 40), y = 52 + (h - 84) * Math.exp(-i / 12); if (i) c.lineTo(x, y); else c.moveTo(x, y); }
        c.stroke();
        c.fillStyle = '#7c6fb0';
        c.font = '500 15px system-ui';
        c.fillText('kayıp eğrisi (temsilî)', 18, h - 12);
      });
    },
    veri(k, g, a) {
      const d = onDuvar(a);
      pano(g, d.xm, 1.65, zK1 + 0.08, 0, d.gen, 1.1, (c, w, h) => {
        c.fillStyle = '#0b1020';
        c.fillRect(0, 0, w, h);
        const rr = rastgele(31), ust = 50, n = Math.floor((w - 40) / 44);
        for (let i = 0; i < n; i++) { const hh = (0.25 + rr() * 0.75) * (h - 24 - ust); c.fillStyle = i % 3 ? '#38bdf8' : '#34d399'; c.fillRect(24 + i * 44, h - 24 - hh, 28, hh); }
        c.fillStyle = '#e2e8f0';                                  // başlık çubuklardan sonra: üstü örtülmez
        c.font = '700 24px system-ui';
        c.fillText('VERİ PANOSU (temsilî)', 18, 34);
      });
    },
    egitim(k, g, a) {
      pano(g, a.x1 - 0.12, 1.7, Z(12.8), -Math.PI / 2, 3.0, 1.6, (c, w, h) => {
        c.fillStyle = '#0b0f24';
        c.fillRect(0, 0, w, h);
        c.fillStyle = '#b593e8';
        c.font = '700 36px system-ui';
        c.fillText('TEKNİK EĞİTİM', 24, 54);
        c.fillStyle = '#cbd5e1';
        c.font = '500 22px system-ui';
        ['Güvenli kodlama', 'Kubernetes temelleri', 'Olay müdahalesi'].forEach((s2, i) => c.fillText(`${i + 1}. ${s2}`, 26, 104 + i * 36));
      }, 0.55);
      for (let s2 = 0; s2 < 3; s2++) {
        const x = a.x0 + 0.9 + s2 * 1.2;
        blok(0.45, 0.04, 3.6, M.laminat, x, 0.74, Z(13.3), g);
        for (const dz of [-1.6, 1.6]) blok(0.4, 0.72, 0.04, M.ayak, x, 0.37, Z(13.3) + dz, g);
        for (let i = 0; i < 3; i++) sandalye(g, x - 0.45, Z(12.1 + i * 1.2), Math.PI / 2);
      }
    },
  };

  // ---------- Odalar ----------
  function odaKurKampus(k, g, oda, ekipler) {
    const a = { oda, x0: X(oda.x0), x1: X(oda.x1), xm: X((oda.x0 + oda.x1) / 2), g: oda.x1 - oda.x0 };
    const arka = oda.sira === 'arka';
    const za = arka ? kp.z0 : zK1, zb = arka ? zK0 : kp.z1;
    const sinir = { x0: a.x0, x1: a.x1, z0: za, z1: zb };
    if (oda.tur === 'merdiven') return { sinir, ek: merdivenSalonu(k, g, oda) };
    if (oda.tur === 'asansor') { asansorBlogu(k, g); return { sinir }; }
    if (oda.tur === 'wc') { wcBlogu(k, g); return { sinir }; }
    // Zemin kaplaması: ofislerde aksan tonlu halı karosu, yönetimde ceviz parke, karşılama ve kafeteryada açık
    // terrazzo, teknik odalarda yükseltilmiş döşeme, atölyelerde epoksi
    const aksan = aksanRengi(oda, k), zd = zb - za;
    const zeminTuru = Object.keys(ZEMIN).find((t) => ZEMIN[t].includes(oda.tur)) ?? 'hali';
    const zeminMal = zeminTuru === 'teknik' ? izgaraMalzemesi(K, 'teknik2', a.g, zd, 0.6, '#c9ced8', '#8e96a6')
      : zeminTuru === 'ahsap' ? malzeme(`kampus:parke:${a.g}x${zd}`, () => K.pbr('rectangular_parquet', a.g / 2.4, zd / 2.4, { color: 0xd2b896, roughness: 0.55, envMapIntensity: 0.35 }))
        : zeminTuru === 'terrazzo' ? terrazzo(K, 'acik', a.g, zd)
          : zeminTuru === 'epoksi' ? M.epoksi : haliKarosu(K, aksan, a.g, zd);
    blok(a.g - 0.02, 0.012, zd - 0.02, zeminMal, a.xm, 0.006, (za + zb) / 2, g, { golge: false });
    // Yan duvarlar: sıra içinde komşu odaya göre (sıva odaların yanları sıvadır)
    const kat = KAMPUS_KATLARI[k];
    const sag = kat.odalar.find((o) => o.sira === oda.sira && Math.abs(o.x0 - oda.x1) < 0.01);
    if (sag) {
      if (oda.duvar === 'siva' || sag.duvar === 'siva') duvarZ(g, za, zb, a.x1);
      else camDuvar(K, g, 'z', za, zb, a.x1, CAM);
    }
    // Koridor duvarı ve kapı(lar)
    const zDuvar = arka ? zK0 : zK1, ice = arka ? -1 : 1;
    const kapilar = kapiKonumlari(oda)?.map(X) ?? null;
    if (kapilar && oda.duvar === 'siva') sivaDuvarX(g, a.x0, a.x1, zDuvar, kapilar, ice, M.grafit);
    else if (kapilar) {
      // Cam duvar: kapılar arasındaki parçalar ve açık cam kanatlar
      const sirali = [...kapilar].sort((p, q) => p - q);
      let x = a.x0;
      for (const kx of sirali) {
        camDuvar(K, g, 'x', x, kx + KAPI / 2, zDuvar, CAM, { merkez: kx, gen: KAPI, isik: isikMal(aksan, 1.8) });
        // Sürgülü cam kapı: açık, kanat duvara paralel olarak sabit camın önünde (odanın içine açılan kanat geçişi bölerdi)
        const yan = kx + KAPI / 2 + KAPI / 2 - 0.05 <= a.x1 - 0.1 ? 1 : -1;
        const kanatX = kx + yan * (KAPI - 0.05), kanatZ = zDuvar + ice * 0.07;
        K.camPanel(KAPI - 0.06, 2.04, kanatX, 1.04, kanatZ, g, 0, mal.kapiCam);
        blok(KAPI, 0.04, 0.035, mal.alu, kanatX, 2.07, kanatZ, g, { golge: false });
        blok(0.02, 0.32, 0.03, mal.alu, kanatX - yan * (KAPI / 2 - 0.1), 1.05, kanatZ + ice * 0.025, g, { golge: false });
        blok(KAPI * 2, 0.05, 0.05, mal.alu, kx + (yan * KAPI) / 2, 2.13, kanatZ, g, { golge: false });   // ray
        x = kx + KAPI / 2;
      }
      K.camBolme(x, a.x1, zDuvar, g, CAM);
    }
    if (oda.guvenli && kapilar) kartOkuyucu(g, kapilar[0] + KAPI / 2 + 0.2, zDuvar, -ice);
    // Departman kimliği: kapı portalı, cam bölmenin altında ve üstünde aksan şeridi (loft odalarıyla aynı dil)
    for (const kx of kapilar ?? []) kapiPortali(kx, zDuvar, ice, aksan);
    if (oda.duvar === 'cam') {
      const parcalar = [];
      let x = a.x0 + 0.08;
      for (const kx of [...(kapilar ?? [])].sort((p, q) => p - q)) { parcalar.push([x, kx - KAPI / 2 - 0.06]); x = kx + KAPI / 2 + 0.06; }
      parcalar.push([x, a.x1 - 0.08]);
      for (const [xa, xb] of parcalar) if (xb - xa > 0.1) {
        isik.ekle((xa + xb) / 2, 0.05, zDuvar + ice * 0.05, xb - xa, 0.02, 0.02, aksan, 1.4);
        if (kapilar) isik.ekle((xa + xb) / 2, CAM - 0.06, zDuvar + ice * 0.05, xb - xa, 0.02, 0.02, aksan, 1.2);
      }
    } else isik.ekle(a.xm, DUVAR - 0.1, zDuvar - ice * 0.07, a.g - 0.3, 0.02, 0.02, aksan, 1.2);
    // Kapı tabelası (koridordan okunur)
    const tx = kapilar ? kapilar[0] : a.xm;
    kapiTabelasi(K, g, { x: tx, y: 2.36, z: zDuvar - ice * 0.05, ry: 0, baslik: oda.ad, gen: Math.min(1.7, Math.max(1.0, a.g - 0.6)), renk: oda.guvenli ? '#f87171' : aksan });
    // Donanım ve ajan masaları
    const ek = DONANIM[oda.tur]?.(k, g, a) ?? {};
    if (oda.ajan) masalariYerlestir(k, g, oda, a, ekipler);
    return { sinir, ek };
  }

  // ---------- Köprü ve teknik avlu ----------
  function kopruKur(g) {
    const kb = kp.kopru, gen = kb.x1 - kb.x0, xm = (kb.x0 + kb.x1) / 2, zm = (kb.z0 + kb.z1) / 2, d = kb.z1 - kb.z0;
    const doseme = blok(gen + 0.6, 0.35, d + 0.5, mal.metal, xm, -0.18, zm, g, { golge: false });
    K.yansima?.gizlenen.push(doseme);
    zeminKapla(K, g, mal.betonUst, { x0: kb.x0 - 0.3, x1: kb.x1 + 0.3, z0: kb.z0 - 0.2, z1: kb.z1 + 0.2 }, false);
    for (const z of [kb.z0 - 0.25, kb.z1 + 0.25]) {
      K.camPanel(gen + 0.6, 2.7, xm, 1.4, z, g, 0, mal.disCam);
      blok(gen + 0.6, 0.08, 0.1, mal.alu, xm, 2.78, z, g, { golge: false });
      blok(gen + 0.6, 0.06, 0.1, mal.alu, xm, 0.03, z, g, { golge: false });
      for (let x = kb.x0; x <= kb.x1 + 0.01; x += gen / 4) blok(0.06, 2.8, 0.08, mal.alu, x, 1.4, z, g, { golge: false });
    }
    // Cam çatı ve LED şerit
    K.camPanel(gen + 0.6, d + 0.5, xm, 2.84, zm, g, 0, mal.disCam).rotation.x = Math.PI / 2;
    blok(gen + 0.4, 0.02, 0.05, mal.markaMor, xm, 0.02, kb.z0 + 0.05, g, { golge: false, al: false });
    blok(gen + 0.4, 0.02, 0.05, mal.markaMor, xm, 0.02, kb.z1 - 0.05, g, { golge: false, al: false });
    // Altında taşıyıcı kafes
    for (const z of [kb.z0 - 0.2, kb.z1 + 0.2]) {
      blok(gen + 0.6, 0.12, 0.12, M.celik, xm, -0.55, z, g);
      for (let i = 0; i < 6; i++) blok(0.06, 0.6, 0.06, M.celik, kb.x0 + (i * gen) / 5, -0.32, z, g, { rz: i % 2 ? 0.6 : -0.6 });
    }
    kapiTabelasi(K, g, { x: kb.x1 - 0.2, y: 2.45, z: zm, ry: Math.PI / 2, baslik: 'PINAR HQ KAMPÜS', alt: 'Ana giriş · Resepsiyon', gen: 1.8, renk: '#8b5cf6' });
    kartOkuyucu(g, kb.x1 - 0.1, kb.z0 + 0.1, 1);
  }
  function teknikAvlu(g) {
    // Sağ cephenin dışında, kule tepesinde: jeneratör konteyneri, soğutma grupları, yakıt tankı
    const x0 = kp.x1 + 0.6, z0 = kp.z0 + 1, zm = kp.z0 + 6.5;
    const zemin = blok(5.4, 0.3, 11, M.beton, x0 + 2.7, -0.15, zm, g);
    K.yansima?.gizlenen.push(zemin);
    blok(2.4, 2.4, 5.2, malzeme('kampus:jenerator', () => new THREE.MeshStandardMaterial({ color: 0x4a5a4a, roughness: 0.6, metalness: 0.3 })), x0 + 1.6, 1.2, z0 + 3.0, g);
    for (let i = 0; i < 8; i++) blok(0.02, 1.6, 0.06, M.koyu, x0 + 2.82, 1.3, z0 + 1.0 + i * 0.55, g, { golge: false });
    kapiTabelasi(K, g, { x: x0 + 2.85, y: 2.0, z: z0 + 3.0, ry: Math.PI / 2, baslik: 'JENERATÖR', gen: 1.2, renk: '#f59e0b' });
    silindir(0.6, 0.6, 2.2, M.celik, x0 + 4.4, 0.75, z0 + 1.5, g, { rx: Math.PI / 2, seg: 20 });
    for (let i = 0; i < 2; i++) {
      const z = z0 + 7.2 + i * 2.0;
      yumusak(2.4, 1.5, 1.6, M.gri, x0 + 1.9, 0.75, z, g, { r: 0.04 });
      for (const dx of [-0.6, 0.6]) {
        silindir(0.45, 0.45, 0.06, M.koyu, x0 + 1.9 + dx, 1.53, z, g, { seg: 20 });
        blok(0.8, 0.02, 0.06, M.celik, x0 + 1.9 + dx, 1.57, z, g, { golge: false });
      }
    }
    // Korkuluk
    for (const [xa, xb, z] of [[x0, x0 + 5.4, zm - 5.5], [x0, x0 + 5.4, zm + 5.5]]) blok(xb - xa, 0.05, 0.05, M.celik, (xa + xb) / 2, 1.05, z, g, { golge: false });
    blok(0.05, 0.05, 11, M.celik, x0 + 5.4, 1.05, zm, g, { golge: false });
  }

  // ---------- Kurulum ----------
  const ekipler = new Map();
  for (const a of ajanlar) {
    if (!ekipler.has(a.departman)) ekipler.set(a.departman, []);
    ekipler.get(a.departman).push(a);
  }
  for (const liste of ekipler.values()) liste.sort((p, q) => (p.ekip_rolu === 'lider' ? -1 : 0) - (q.ekip_rolu === 'lider' ? -1 : 0));

  KAMPUS_KATLARI.forEach((kat, k) => {
    const g = katlar[k].grup;
    kabukKur(k, g);
    if (k === 0) { kopruKur(g); teknikAvlu(g); }
    for (const oda of kat.odalar) {
      const { sinir, ek = {} } = odaKurKampus(k, g, oda, ekipler) ?? {};
      const id = oda.cekirdek ? `${oda.id}-${k + 1}` : oda.id;
      const alan = tiklamaAlani(K, g, sinir, 2.4, id);
      alan.userData.kat = k;
      alan.userData.kampus = true;
      sonuc.mekanlar.push({ id, ad: oda.cekirdek ? `${oda.ad} · ${kat.ad}` : oda.ad, kat: k, sinir, alan, oturma: ek.oturma, duraklar: ek.duraklar, bak: ek.bak, oda, ...(ek.socDuvari ? { socDuvari: ek.socDuvari } : {}), ...(ek.panoYeri ? { panoYeri: ek.panoYeri } : {}) });
    }
    isik.bas(g);                                          // katın bütün ışık şeritleri: tek çizim
  });

  // ---------- Canlı panolar: gerçek panel verisi ----------
  const soc = sonuc.mekanlar.find((m) => m.socDuvari);
  const sunucuOdasi = sonuc.mekanlar.find((m) => m.panoYeri);
  const canli = [];
  if (soc) {
    const s2 = soc.socDuvari;
    canli.push(pano(katlar[soc.kat].grup, s2.x, s2.y, s2.z, 0, s2.g, 1.6, socCiz, 0.75, 1024));
  }
  if (sunucuOdasi) {
    const p = sunucuOdasi.panoYeri;
    canli.push(pano(katlar[sunucuOdasi.kat].grup, p.x, 1.6, p.z, p.ry, 1.6, 0.9, sunucuPanoCiz, 0.7));
  }
  let son = -1e9;
  sonuc.guncelle = (t) => {
    if (t - son < 2) return;
    son = t;
    const d = durumAl?.();
    for (const p of canli) p.yenile(d);
  };
  return sonuc;
}

// SOC video duvarı: canlı ofis verisi (ajan durumları, aktif görevler, bekleyen onaylar)
// Yerleşim geniş tuvale göredir (1024 x ~300): solda dört sayı kutusu (2 x 2), sağda aktif görevler.
function socCiz(c, w, h, d) {
  c.fillStyle = '#070b14';
  c.fillRect(0, 0, w, h);
  c.fillStyle = '#7dd3fc';
  c.font = '700 24px system-ui, "Segoe UI", sans-serif';
  c.fillText('SECURITY SOC · CANLI OFİS VERİSİ', 20, 34);
  if (!d) { c.fillStyle = '#94a3b8'; c.font = '500 20px system-ui'; c.fillText('Veri bekleniyor…', 20, 80); return; }
  const say = (durum) => d.ajanlar.filter((a) => a.durum === durum).length;
  const kutu = [['Ajan', d.ajanlar.length, '#e2e8f0'], ['Çalışan', say('çalışıyor'), '#a78bfa'], ['Hata', say('hata'), '#f87171'], ['Bekleyen onay', d.onaylar?.bekleyen ?? 0, '#facc15']];
  const kg = (w * 0.42 - 30) / 2, ky = (h - 100) / 2;
  kutu.forEach(([ad, n, renk], i) => {
    const x = 20 + (i % 2) * (kg + 10), y = 50 + Math.floor(i / 2) * (ky + 8);
    c.fillStyle = '#0f172a';
    c.fillRect(x, y, kg, ky);
    c.fillStyle = renk;
    c.font = '800 40px system-ui';
    c.fillText(String(n), x + 14, y + ky * 0.55);
    c.fillStyle = '#94a3b8';
    c.font = '500 16px system-ui';
    c.fillText(ad, x + 14, y + ky - 12);
  });
  const sx = w * 0.45;
  c.fillStyle = '#e2e8f0';
  c.font = '700 18px system-ui';
  c.fillText('Aktif görevler', sx, 66);
  c.fillStyle = '#cbd5e1';
  c.font = '500 17px system-ui';
  const satir = Math.max(1, Math.floor((h - 112) / 24));
  const aktif = d.ajanlar.filter((a) => a.aktif_gorev).slice(0, satir);
  aktif.forEach((a, i) => c.fillText(`▸ ${a.ad}: ${a.aktif_gorev.baslik}`.slice(0, 58), sx, 96 + i * 24));
  if (!aktif.length) c.fillText('Aktif görev yok', sx, 96);
  c.fillStyle = '#64748b';
  c.font = '500 15px system-ui';
  const son = d.baglanti?.sonVeri ? new Date(d.baglanti.sonVeri).toLocaleTimeString('tr-TR', { timeZone: 'Europe/Istanbul' }) : '–';
  c.fillText(`Kaynak: PINAR HQ paneli (SSE) · son veri ${son}${d.baglanti && !d.baglanti.canli ? ' · bağlantı yok' : ''}`, 16, h - 10);
}

// Sunucu odası panosu: ölçülemeyen değerler uydurulmaz
function sunucuPanoCiz(c, w, h, d) {
  c.fillStyle = '#0b1020';
  c.fillRect(0, 0, w, h);
  c.fillStyle = '#e2e8f0';
  c.font = '700 24px system-ui, "Segoe UI", sans-serif';
  c.fillText('ANA SUNUCU ODASI', 16, 32);
  c.font = '500 17px system-ui';
  c.fillStyle = '#94a3b8';
  c.fillText('Sıcaklık: —  (sensör bağlı değil)', 16, 70);
  c.fillText('Nem: —  (sensör bağlı değil)', 16, 96);
  const canli = !!d?.baglanti?.canli;
  c.fillStyle = canli ? '#34d399' : '#f87171';
  c.fillText(canli ? `Panel bağlantısı: canlı (SSE) · ${d.ajanlar.length} ajan kaydı` : 'Panel bağlantısı yok: veri güncel değil', 16, 130);
  c.fillStyle = '#64748b';
  c.font = '500 13px system-ui';
  c.fillText('Raf ışıkları temsilîdir; gerçek donanıma bağlı değildir.', 16, h - 10);
}
