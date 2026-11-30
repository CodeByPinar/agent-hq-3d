// Mimari ve kat yönetimi: iki katlı loftun yerleşimi, döşemeler, cepheler, galeri boşluğu,
// cam korkuluklu balkon, merdivenler ve kolonlar. Ölçüler metre cinsindendir.
//
// Plan (kamera +x,+z yönünden bakar; arka ve sol cephe camdır, ön ve sağ kesittir):
//   Alt kat  : arkada toplantı, mola, mutfak; ortada kontrol merkezi ve lobi (asma katın altında);
//              önde çift yükseklikli galeri boşluğu: yönetici odası, ortak yaşam alanı ve merdiven.
//   Üst kat  : ajan odaları (karşılıklı iki sıra), sağda gaming odası ve galeri, önde cam korkuluklu balkon.
//   Ek katlar: bir kattaki oda kapasitesi dolunca aynı planla yeni çalışma katı eklenir.
//   Çatı     : en üst çalışma katının sağ bölümünün üstünde kış bahçesi ve yemekhane (moduller/cati.js).
//   Kampüs   : sağdaki ikiz kulenin tepesinde üç katlı kurumsal bina (moduller/kampus.js); zemin katta cam
//              köprü loftun lobisini kampüsün koridoruna bağlar. Kat seviyeleri loftla aynıdır.

import { KAMPUS, KAMPUS_MERDIVEN } from './kampus-plan.js';

export const KAT_Y = 3.6;          // döşemeden döşemeye kat yüksekliği
export const TAVAN = 3.2;          // asma kat altındaki net yükseklik
export const DOSEME = 0.4;
export const KAT_KAPASITE = 8;     // bir çalışma katındaki en çok oda (4 sütun x 2 sıra)
export const SAG_G = 8.0;          // sağ bölümün genişliği (üstte gaming, altta merdiven ve yaşam alanı)
const BALKON = 1.8, ON = 8.2, ARKA_D = 6.2;

export function yerlesimHesapla(ajanSayisi, S) {
  const { ODA_G, ODA_D, KORIDOR } = S;
  const sutun = ajanSayisi > KAT_KAPASITE ? 4 : Math.min(4, Math.max(2, Math.ceil(ajanSayisi / 2)));
  const kapasite = sutun * 2;
  const calismaKati = Math.max(1, Math.ceil(ajanSayisi / kapasite));
  const BG = sutun * ODA_G, G = BG + SAG_G;
  const blokD = ODA_D * 2 + KORIDOR;
  const D = blokD + BALKON + ON;
  const x0 = -G / 2, x1 = G / 2, zArka = -D / 2, zOn = D / 2;
  const zBlokOn = zArka + blokD, zKenar = zBlokOn + BALKON;
  const zKoridor = zArka + ODA_D + KORIDOR / 2;

  // i. ajanın odası: hangi çalışma katında, hangi sırada ve sütunda
  const odaYeri = (i) => {
    const j = i % kapasite, ust = j < sutun, s = ust ? j : j - sutun;
    return { kat: Math.floor(i / kapasite) + 1, ust, x: x0 + (s + 0.5) * ODA_G, z: zKoridor + (ust ? -1 : 1) * (KORIDOR / 2 + ODA_D / 2) };
  };

  const alan = {
    toplanti: { kat: 0, x0, x1: x0 + 8.4, z0: zArka, z1: zArka + ARKA_D },
    mola: { kat: 0, x0: x0 + 8.4, x1: x0 + 15.0, z0: zArka, z1: zArka + ARKA_D },
    mutfak: { kat: 0, x0: x0 + 15.0, x1: Math.min(x1, x0 + 19.6), z0: zArka, z1: zArka + ARKA_D },
    kontrol: { kat: 0, x0, x1: x0 + 7.6, z0: zArka + ARKA_D, z1: zKenar },
    lobi: { kat: 0, x0: x0 + 7.6, x1, z0: zArka + ARKA_D, z1: zKenar },
    yonetici: { kat: 0, x0, x1: x0 + 9.0, z0: zKenar + 0.2, z1: zOn },
    yasam: { kat: 0, x0: x0 + 9.0, x1, z0: zKenar + 1.5, z1: zOn },
    gaming: { kat: 1, x0: x0 + BG, x1, z0: zArka, z1: zArka + 7.6 },
    galeri: { kat: 1, x0: x0 + BG, x1, z0: zArka + 7.6, z1: zKenar },
  };
  const merdiven = { xAlt: x1 - 1.1, xUst: x1 - 6.7, z0: zKenar + 0.12, z1: zKenar + 1.32 };

  // Çatı katı: çalışma katlarının üstünde; yalnızca sağ bölüm (oyun odası ve galerinin üstü) kullanılır
  const catiKati = calismaKati + 1;
  const cati = { kat: catiKati, x0: x0 + BG, x1, z0: zArka, z1: zKenar };
  alan.kisbahcesi = { kat: catiKati, x0: x0 + BG, x1, z0: zArka, z1: zArka + 6.85 };
  alan.yemekhane = { kat: catiKati, x0: x0 + BG, x1, z0: zArka + 6.85, z1: zKenar };

  const kampus = kampusYeri(x1, zArka);
  return { sutun, kapasite, calismaKati, catiKati, cati, katSayisi: calismaKati + 2, BG, G, D, x0, x1, zArka, zOn, zBlokOn, zKenar, zKoridor, odaYeri, alan, merdiven, kampus };
}

// Kampüsün dünya koordinatlarındaki yeri: loftun sağ kenarından köprü boyu kadar ötede, arka cephesi loftla hizalı
export function kampusYeri(loftX1, zArka) {
  const x0 = loftX1 + KAMPUS.KOPRU, z0 = zArka;
  const zK0 = z0 + KAMPUS.ARKA, zK1 = zK0 + KAMPUS.KORIDOR;
  const m = KAMPUS_MERDIVEN;
  return {
    x0, x1: x0 + KAMPUS.G, z0, z1: z0 + KAMPUS.D, zK0, zK1, katSayisi: KAMPUS.KAT_SAYISI,
    merdiven: { xUst: x0 + m.xUst, xAlt: x0 + m.xAlt, z0: z0 + m.z0, z1: z0 + m.z1 },
    kopru: { x0: loftX1, x1: x0, z0: zK0 + 0.2, z1: zK1 - 0.2 },
  };
}


// x ekseni boyunca cam korkuluk: cam pano, dikmeler ve küpeşte
export function korkulukX(K, grup, xa, xb, z, y = 0) {
  const { blok, camPanel, mal } = K;
  const g = xb - xa;
  if (g < 0.2) return;
  camPanel(g - 0.04, 0.95, (xa + xb) / 2, y + 0.55, z, grup);
  blok(g, 0.04, 0.06, mal.alu, (xa + xb) / 2, y + 1.06, z, grup, { golge: false });
  blok(g, 0.05, 0.05, mal.metal, (xa + xb) / 2, y + 0.05, z, grup, { golge: false });
  const adet = Math.max(1, Math.round(g / 1.6));
  for (let i = 0; i <= adet; i++) blok(0.04, 1.04, 0.05, mal.alu, xa + (g * i) / adet, y + 0.54, z, grup, { golge: false });
}
export function korkulukZ(K, grup, za, zb, x, y = 0) {
  const p = new K.THREE.Group();
  p.position.set(x, 0, 0);
  p.rotation.y = -Math.PI / 2;          // yerel x ekseni dünya +z yönüne bakar
  korkulukX(K, p, za, zb, 0, y);
  grup.add(p);
}

// Modern metal merdiven: çelik kirişler, ahşap basamaklar (InstancedMesh), cam korkuluk.
// xAlt'tan xUst'e doğru yükselir; z0-z1 arası genişliktedir. sahanlikKorkulugu: sahanlıkların z1 kenarındaki ve
// üst sahanlığın uç kenarındaki korkuluklar (loftta balkon tarafı açıktır; kampüste sahanlıklar koridora açılır).
export function merdivenKur(K, grup, m, altSahanlik, sahanlikKorkulugu = true) {
  const { THREE, mal, blok, ekle, yKutu } = K;
  const y0 = 0;
  const yuk = KAT_Y, adim = 20, rht = yuk / adim, gidis = (m.xAlt - m.xUst) / adim;
  const gen = m.z1 - m.z0, zm = (m.z0 + m.z1) / 2;
  const egim = Math.atan2(yuk, m.xAlt - m.xUst), boy = Math.hypot(yuk, m.xAlt - m.xUst);

  const basamak = new THREE.InstancedMesh(yKutu(gidis + 0.04, 0.05, gen - 0.16, 0.012), mal.ahsapMasa, adim);
  const mat = new THREE.Matrix4();
  for (let i = 0; i < adim; i++) {
    mat.makeTranslation(m.xAlt - (i + 0.5) * gidis, y0 + (i + 1) * rht - 0.025, zm);
    basamak.setMatrixAt(i, mat);
  }
  basamak.castShadow = basamak.receiveShadow = true;
  grup.add(basamak);

  const xm = (m.xAlt + m.xUst) / 2, ym = y0 + yuk / 2;
  for (const z of [m.z0 + 0.05, m.z1 - 0.05]) {
    blok(boy, 0.26, 0.07, mal.metal, xm, ym - 0.16, z, grup, { rz: -egim });        // taşıyıcı kiriş
    blok(boy, 0.04, 0.05, mal.alu, xm, ym + 1.0, z, grup, { rz: -egim, golge: false });   // küpeşte
    // Eğimli cam korkuluk
    const s = new THREE.Shape();
    s.moveTo(m.xAlt, y0 + 0.12);
    s.lineTo(m.xUst, y0 + yuk + 0.12);
    s.lineTo(m.xUst, y0 + yuk + 0.98);
    s.lineTo(m.xAlt, y0 + 0.98);
    s.closePath();
    const cam = ekle(new THREE.ShapeGeometry(s), mal.cam, 0, 0, z, grup, { golge: false, al: false });
    cam.renderOrder = 2;
    cam.userData.gecilir = true;        // yol ızgarası: merdivenin altından geçilen bölümü kapatmasın (kiriş ve basamaklar zaten engeldir)
  }
  // Üst sahanlık: balkon kenarına bağlanır
  blok(1.25, 0.2, gen + 0.14, mal.metal, m.xUst - 0.62, y0 + yuk - 0.1, zm + 0.05, grup);
  blok(1.2, 0.02, gen, mal.ahsapMasa, m.xUst - 0.62, y0 + yuk + 0.01, zm, grup, { golge: false });
  if (sahanlikKorkulugu) {
    korkulukX(K, grup, m.xUst - 1.25, m.xUst, m.z1, y0 + yuk);
    korkulukZ(K, grup, m.z0, m.z1, m.xUst - 1.25, y0 + yuk);
  }
  // Alt sahanlık (yalnızca üst katlardaki kollarda; zemin katta merdiven döşemeden başlar)
  if (altSahanlik) {
    blok(1.15, 0.2, gen + 0.14, mal.metal, m.xAlt + 0.55, y0 - 0.1, zm + 0.05, grup);
    if (sahanlikKorkulugu) korkulukX(K, grup, m.xAlt, m.xAlt + 1.1, m.z1, y0);
  }
}

// Bir cephe parçası: cam, kayıtlar (dikmeler), alt ve üst kayıt. eksen 'x' ya da 'z'.
function cephe(K, grup, eksen, a, b, sabit, y0, yuk, ustKiris) {
  const { blok, camPanel, mal } = K;
  const boy = b - a, orta = (a + b) / 2;
  if (eksen === 'x') {
    camPanel(boy, yuk - 0.2, orta, y0 + yuk / 2, sabit, grup, 0, mal.disCam);
    blok(boy, 0.1, 0.12, mal.metal, orta, y0 + 0.05, sabit, grup, { golge: false });
    if (ustKiris) blok(boy + 0.3, 0.28, 0.3, mal.metal, orta, y0 + yuk + 0.02, sabit, grup);
    for (let x = a + 1.3; x < b - 0.2; x += 1.3) blok(0.05, yuk - 0.1, 0.09, mal.alu, x, y0 + yuk / 2, sabit, grup, { golge: false });
  } else {
    camPanel(boy, yuk - 0.2, sabit, y0 + yuk / 2, orta, grup, Math.PI / 2, mal.disCam);
    blok(0.12, 0.1, boy, mal.metal, sabit, y0 + 0.05, orta, grup, { golge: false });
    if (ustKiris) blok(0.3, 0.28, boy + 0.3, mal.metal, sabit, y0 + yuk + 0.02, orta, grup);
    for (let z = a + 1.3; z < b - 0.2; z += 1.3) blok(0.09, yuk - 0.1, 0.05, mal.alu, sabit, y0 + yuk / 2, z, grup, { golge: false });
  }
}

// Tüm katların kabuğunu kurar. katlar[k].grup: o katın nesneleri (üst katların grubu kat yüksekliğine taşınmıştır).
export function katlariKur(K, yer, katlar) {
  const { THREE, mal, blok, silindir, noktaIsik, MARKA, sabit } = K;
  const { x0, x1, zArka, zOn, zKenar, G, D } = yer;
  const H = sabit.H, sonKat = katlar.length - 1;
  const ustD = zKenar - zArka, ustZ = (zArka + zKenar) / 2;
  const zemin = katlar[0].grup;

  // --- Alt kat: döşeme, zemin kaplaması, cepheler ---
  const doseme = blok(G + 0.5, 0.45, D + 0.5, mal.metal, 0, -0.245, 0, zemin, { golge: false });
  const kenar = blok(G + 0.54, 0.03, D + 0.54, mal.markaMor, 0, -0.06, 0, zemin, { golge: false, al: false });
  const beton = blok(G, 0.02, D, mal.betonZemin, 0, -0.012, 0, zemin, { golge: false });
  K.yansima?.gizlenen.push(doseme, kenar, beton);

  cephe(K, zemin, 'x', x0, x1, zArka, 0, TAVAN, false);
  cephe(K, zemin, 'z', zArka, zKenar, x0, 0, TAVAN, false);
  // Galeri boşluğunun sol cephesi çift yüksekliktedir: panoramik pencere
  const ciftY = KAT_Y + H;
  cephe(K, zemin, 'z', zKenar, zOn, x0, 0, ciftY, true);
  for (const y of [KAT_Y - 0.2]) blok(0.1, 0.12, zOn - zKenar, mal.metal, x0, y, (zKenar + zOn) / 2, zemin, { golge: false });
  silindir(0.22, 0.22, ciftY + 0.16, mal.siva, x0, ciftY / 2 + 0.08, zOn, zemin, { seg: 32 });
  silindir(0.22, 0.22, TAVAN, mal.siva, x0, TAVAN / 2, zArka, zemin, { seg: 32 });
  silindir(0.22, 0.22, TAVAN, mal.siva, x1, TAVAN / 2, zArka, zemin, { seg: 32 });

  // Asma kat altı: tavan spotları (tek InstancedMesh) ve genel aydınlatma
  const spotlar = [];
  for (let x = x0 + 1.5; x < x1 - 0.8; x += 2.6) for (let z = zArka + 1.4; z < zKenar - 0.8; z += 2.6) spotlar.push([x, z]);
  const spot = new THREE.InstancedMesh(K.silGeo(0.09, 0.09, 0.02, 16), mal.sicak, spotlar.length);
  const m4 = new THREE.Matrix4();
  spotlar.forEach(([x, z], i) => spot.setMatrixAt(i, m4.makeTranslation(x, TAVAN - 0.012 - KAT_Y, z)));
  katlar[1].grup.add(spot);                 // üst kat gizlenince tavan spotları da gizlenir

  // --- Çalışma katları (çatı katı ayrıca kurulur) ---
  const sonCalisma = yer.calismaKati ?? sonKat;
  for (let k = 1; k <= sonCalisma; k++) {
    const g = katlar[k].grup;
    const ustVar = k < sonCalisma;                  // üstünde çalışma katı var: cephede üst kiriş yok
    const merdivenVar = k < sonKat;                 // üst kata (ya da çatıya) çıkan merdiven var
    // Döşeme: üstü zemin kaplaması, altı bir alttaki katın tavanı
    blok(G + 0.3, DOSEME, ustD + 0.3, mal.tavan, 0, -DOSEME / 2 - 0.012, ustZ, g);
    blok(G, 0.02, ustD, mal.betonUst, 0, -0.01, ustZ, g, { golge: false });
    blok(G + 0.32, 0.035, 0.035, mal.markaMor, 0, -0.07, zKenar + 0.16, g, { golge: false, al: false });   // balkon alnı ışığı
    blok(0.035, 0.035, ustD + 0.3, mal.markaMavi, x1 + 0.16, -0.07, ustZ, g, { golge: false, al: false });

    cephe(K, g, 'x', x0, x1, zArka, 0, H, !ustVar);
    cephe(K, g, 'z', zArka, zKenar, x0, 0, H, !ustVar);
    silindir(0.2, 0.2, H + 0.16, mal.siva, x0, H / 2 + 0.08, zArka, g, { seg: 32 });
    silindir(0.2, 0.2, H + 0.16, mal.siva, x1, H / 2 + 0.08, zArka, g, { seg: 32 });
    for (let x = x0 + 0.65; x < x1; x += 1.3) K.ekle(K.kureGeo(0.035, 8), mal.sicak, x, H - 0.13, zArka + 0.12, g, { golge: false, al: false });

    // Cam korkuluklu balkon: merdiven iniş ve (üst kat varsa) çıkış boşlukları bırakılır
    const m = yer.merdiven, kz = zKenar - 0.06;
    korkulukX(K, g, x0 + 0.1, m.xUst - 1.25, kz);
    korkulukX(K, g, m.xUst, merdivenVar ? m.xAlt : x1 - 0.1, kz);
    // Sağ kenar: galeri korkuluğu (birinci çalışma katında gaming odasının önünden başlar)
    korkulukZ(K, g, (k === 1 ? yer.alan.gaming.z1 : zArka + 0.3), zKenar - 0.1, x1 - 0.06);
  }

  // --- Kolonlar: asma kat kenarını taşır (her katta, üstünde kat varsa) ---
  const kolonX = [];
  for (let x = yer.alan.yonetici.x1; x < x1 - 0.5; x += 4.7) kolonX.push(x);
  kolonX.push(x1 - 0.35);
  for (let k = 0; k < sonKat; k++) {
    // En üst çalışma katında kolonlar yalnızca çatı katının altında (sağ bölüm) yer alır
    const xler = k === sonCalisma && yer.cati ? kolonX.filter((x) => x >= yer.cati.x0 - 0.1) : kolonX;
    for (const x of xler) silindir(0.17, 0.17, TAVAN, mal.siva, x, TAVAN / 2, zKenar - 0.32, katlar[k].grup, { seg: 28 });
  }

  // --- Merdivenler: her kol alt katın grubundadır; kollar üst üste dizilir ---
  for (let k = 0; k < sonKat; k++) merdivenKur(K, katlar[k].grup, yer.merdiven, k > 0);

  // Lobi ve merdiven çevresi için genel ışıklar
  noktaIsik(0xbfd0ff, 9, 10, (yer.alan.lobi.x0 + x1) / 2, 2.7, (yer.alan.lobi.z0 + yer.alan.lobi.z1) / 2, zemin);
}
