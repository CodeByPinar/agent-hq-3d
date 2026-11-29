// Ajan odalarının role özgü donanımı: her oda işine göre döşenir.
//   kod       Yazılım Geliştirme   mimari çizimli beyaz tahta, dikey üçüncü monitör, masada lastik ördek
//   inceleme  Kod İnceleme         işaretli çıktıların iğnelendiği mantar pano, okuma koltuğu ve lambası
//   test      Kalite Güvence       kanban tahtası, test cihazı dolabı (telefon ve tabletler ışıklı ekranlı)
//   arastirma Pazar Araştırma      iğneli dünya haritası, ayaklı küre, masada kitap yığını
//   rapor     Raporlama ve Analiz  çerçeveli üç grafik, evrak dolabı ve yazıcı
//   asistan   Yönetici Asistanlığı aylık takvim ve duvar saati, misafir koltuğu, masada çiçek
// Oda yerel ekseni (index.html odaKur): dolu duvar x = m·(yg − 0,06); masa merkezde, koltuk −z'de; kapı +z köşesinde
// (−m tarafı). Duvara asılanlar −m·π/2 döner (odaya bakar).
import { malzeme } from './ortak.js';
import { kumas, tubKoltuk, ortanca, kitapYigini, saksiliBitki } from './dekor.js';

// Hangi rol hangi genel parçayı kullanmaz (tablo: duvar resmi, cekirdek: YZ çekirdeği, bitki: pencere köşesi bitkisi)
export const ROL_DUZEN = {
  kod: { tablo: false, masaLambasi: false },
  inceleme: { tablo: false, cekirdek: false, bitki: false },
  test: { tablo: false, bitki: false },
  arastirma: { tablo: false, cekirdek: false },
  rapor: { tablo: false, cekirdek: false, bitki: false },
  asistan: { tablo: false, cekirdek: false, bitki: false, masaBitkisi: false },
};

const YAZI = '"Segoe UI", system-ui, sans-serif';

// Duvara asılı pano: ince ceviz çerçeve ve tuval yüzey
function duvarPanosu(K, grup, o, { gen, yuk, z, y = 1.5, cozG = 768, ciz, cerceve = true, isik = 0 }) {
  const { THREE } = K;
  const cozY = Math.round((cozG * yuk) / gen);
  const t = K.tuvalDoku(cozG, cozY, ciz);
  K.atilacak.push(t.doku);
  const g = new THREE.Group();
  g.position.set(o.m * (o.yg - 0.125), y, z);
  g.rotation.y = -o.m * Math.PI / 2;
  if (cerceve) K.yumusak(gen + 0.06, yuk + 0.06, 0.03, malzeme('panoCerceve', () => K.pbr('natural_walnut_veneer', 0.6, 0.6, { color: 0xb08b68, roughness: 0.45 })), 0, 0, 0, g, { r: 0.008 });
  const mal = new THREE.MeshStandardMaterial({ map: t.doku, roughness: 0.75, emissive: 0xffffff, emissiveMap: isik ? t.doku : null, emissiveIntensity: isik });
  K.atilacak.push(mal);
  const yuz = new THREE.Mesh(new THREE.PlaneGeometry(gen, yuk), mal);
  yuz.position.z = 0.017;
  g.add(yuz);
  grup.add(g);
  return g;
}

// --- Duvar çizimleri ---
function beyazTahta(c, G, Y, renk) {
  c.fillStyle = '#f7f5f0';
  c.fillRect(0, 0, G, Y);
  c.lineWidth = 4;
  c.lineJoin = c.lineCap = 'round';
  const kutu = (x, y, w, h, ad, r) => {
    c.strokeStyle = r;
    c.strokeRect(x, y, w, h);
    c.fillStyle = r;
    c.font = `600 30px ${YAZI}`;
    c.textAlign = 'center';
    c.textBaseline = 'middle';
    c.fillText(ad, x + w / 2, y + h / 2);
  };
  const ok = (x1, y1, x2, y2, r) => {
    c.strokeStyle = r;
    c.beginPath();
    c.moveTo(x1, y1);
    c.lineTo(x2, y2);
    const a = Math.atan2(y2 - y1, x2 - x1);
    c.lineTo(x2 - 16 * Math.cos(a - 0.4), y2 - 16 * Math.sin(a - 0.4));
    c.moveTo(x2, y2);
    c.lineTo(x2 - 16 * Math.cos(a + 0.4), y2 - 16 * Math.sin(a + 0.4));
    c.stroke();
  };
  kutu(60, 70, 170, 80, 'Panel', '#2f3a4f');
  kutu(320, 70, 170, 80, 'API', '#2f3a4f');
  kutu(580, 70, 150, 80, 'MCP', renk);
  kutu(320, 260, 170, 80, 'Veri', '#2f3a4f');
  kutu(580, 260, 150, 80, 'Onay', '#b4533c');
  ok(230, 110, 318, 110, '#2f3a4f');
  ok(490, 110, 578, 110, '#2f3a4f');
  ok(405, 150, 405, 258, '#2f3a4f');
  ok(655, 150, 655, 258, '#b4533c');
  c.strokeStyle = '#3d7a5a';
  c.lineWidth = 3;
  for (let i = 0; i < 4; i++) { c.beginPath(); c.moveTo(70, 270 + i * 34); c.lineTo(70 + 150 - i * 25, 270 + i * 34); c.stroke(); }
  c.fillStyle = '#3d7a5a';
  c.font = `600 26px ${YAZI}`;
  c.textAlign = 'left';
  c.fillText('✓ sürüm 1.4', 70, 420);
}

function mantarPano(c, G, Y, r) {
  c.fillStyle = '#b8895c';
  c.fillRect(0, 0, G, Y);
  for (let i = 0; i < 2500; i++) {
    c.fillStyle = r() < 0.5 ? 'rgba(90, 55, 25, 0.25)' : 'rgba(240, 210, 170, 0.25)';
    c.fillRect(r() * G, r() * Y, 2, 2);
  }
  for (let k = 0; k < 6; k++) {
    const x = 40 + (k % 3) * 240 + r() * 20, y = 30 + Math.floor(k / 3) * 220 + r() * 15, w = 190, h = 200;
    c.save();
    c.translate(x + w / 2, y + h / 2);
    c.rotate((r() - 0.5) * 0.12);
    c.fillStyle = '#fbfaf6';
    c.fillRect(-w / 2, -h / 2, w, h);
    for (let s = 0; s < 9; s++) {
      c.fillStyle = s % 4 === 0 ? '#7d5a86' : '#8b8f99';
      c.fillRect(-w / 2 + 16 + (s % 3) * 10, -h / 2 + 22 + s * 19, 60 + r() * 90, 6);
    }
    c.strokeStyle = '#c0392b';
    c.lineWidth = 4;
    c.beginPath();
    c.ellipse(-w / 2 + 70 + r() * 40, -h / 2 + 60 + r() * 90, 46, 16, 0, 0, 7);
    c.stroke();
    c.fillStyle = ['#c0392b', '#c9a05a', '#3d7a5a'][k % 3];
    c.beginPath();
    c.arc(0, -h / 2 + 8, 9, 0, 7);
    c.fill();
    c.restore();
  }
}

function kanban(c, G, Y, r) {
  c.fillStyle = '#f7f5f0';
  c.fillRect(0, 0, G, Y);
  const basliklar = [['BEKLİYOR', '#6b7280'], ['TESTTE', '#c9a05a'], ['GEÇTİ', '#3d7a5a']];
  const kg = G / 3;
  basliklar.forEach(([ad, renk], i) => {
    c.fillStyle = renk;
    c.font = `700 28px ${YAZI}`;
    c.textAlign = 'center';
    c.textBaseline = 'middle';
    c.fillText(ad, kg * i + kg / 2, 34);
    if (i) { c.fillStyle = '#cfcac0'; c.fillRect(kg * i - 1, 14, 3, Y - 28); }
    const n = [3, 2, 4][i];
    for (let k = 0; k < n; k++) {
      const x = kg * i + 30 + (k % 2) * 110, y = 70 + Math.floor(k / 2) * 110 + (k % 2) * 12;
      c.fillStyle = ['#fde68a', '#fbcfe8', '#bbf7d0'][i];
      c.fillRect(x, y, 96, 90);
      c.fillStyle = 'rgba(0, 0, 0, 0.35)';
      for (let s = 0; s < 3; s++) c.fillRect(x + 12, y + 20 + s * 18, 50 + r() * 22, 5);
      if (i === 2) { c.fillStyle = '#3d7a5a'; c.font = `700 30px ${YAZI}`; c.fillText('✓', x + 78, y + 72); }
    }
  });
}

// Basitleştirilmiş noktalı dünya haritası (32 × 14 hücre; # = kara)
const HARITA = [
  '..........##.......#####........',
  '....#######.##....###########...',
  '...#########.....#############..',
  '....########....##############..',
  '.....######.....#.###########...',
  '......####.....######..#####....',
  '.......##......#######..##.#....',
  '........###.....######....##....',
  '.........####....#####.....###..',
  '.........#####...####......###..',
  '..........####....###.....#####.',
  '..........###.....##......####..',
  '...........##...................',
  '...........#....................',
];
function dunyaHaritasi(c, G, Y, renk) {
  c.fillStyle = '#1f2a3a';
  c.fillRect(0, 0, G, Y);
  const hx = G / 32, hy = Y / 14.5;
  HARITA.forEach((satir, j) => [...satir].forEach((h, i) => {
    if (h !== '#') return;
    for (let a = 0; a < 2; a++) for (let b = 0; b < 2; b++) {
      c.fillStyle = 'rgba(233, 225, 211, 0.85)';
      c.beginPath();
      c.arc(i * hx + hx * (0.28 + a * 0.45), j * hy + hy * (0.3 + b * 0.45) + 8, hx * 0.15, 0, 7);
      c.fill();
    }
  }));
  for (const [i, j] of [[8, 3], [17, 3], [24, 5], [11, 9], [28, 10], [19, 7]]) {
    c.fillStyle = renk;
    c.beginPath();
    c.arc(i * hx + hx / 2, j * hy + 8, 9, 0, 7);
    c.fill();
    c.strokeStyle = '#ffffff';
    c.lineWidth = 2;
    c.stroke();
  }
}

function grafik(c, G, Y, tur, renk, r) {
  c.fillStyle = '#fbfaf6';
  c.fillRect(0, 0, G, Y);
  c.strokeStyle = '#d9d2c5';
  c.lineWidth = 2;
  for (let i = 1; i < 5; i++) { c.beginPath(); c.moveTo(30, i * Y / 5); c.lineTo(G - 20, i * Y / 5); c.stroke(); }
  if (tur === 0) {
    for (let i = 0; i < 6; i++) {
      const h = (0.3 + r() * 0.6) * (Y - 60);
      c.fillStyle = i === 4 ? renk : '#7d5a86';
      c.fillRect(40 + i * ((G - 70) / 6), Y - 30 - h, (G - 70) / 6 - 14, h);
    }
  } else if (tur === 1) {
    c.strokeStyle = renk;
    c.lineWidth = 6;
    c.beginPath();
    for (let i = 0; i <= 8; i++) {
      const y = Y - 40 - (0.2 + i * 0.07 + r() * 0.15) * (Y - 80);
      i ? c.lineTo(30 + i * (G - 60) / 8, y) : c.moveTo(30, y);
    }
    c.stroke();
  } else {
    let a = -Math.PI / 2;
    [[0.45, '#7d5a86'], [0.3, renk], [0.25, '#c9a05a']].forEach(([p, rr]) => {
      c.fillStyle = rr;
      c.beginPath();
      c.moveTo(G / 2, Y / 2);
      c.arc(G / 2, Y / 2, Y * 0.36, a, a + p * Math.PI * 2);
      c.fill();
      a += p * Math.PI * 2;
    });
    c.fillStyle = '#fbfaf6';
    c.beginPath();
    c.arc(G / 2, Y / 2, Y * 0.18, 0, 7);
    c.fill();
  }
}

function takvim(c, G, Y, renk, r) {
  c.fillStyle = '#fbfaf6';
  c.fillRect(0, 0, G, Y);
  c.fillStyle = '#2f3a4f';
  c.font = `700 36px ${YAZI}`;
  c.textAlign = 'left';
  c.textBaseline = 'middle';
  c.fillText('ARALIK 2026', 30, 40);
  const gunler = ['Pzt', 'Sal', 'Çar', 'Per', 'Cum', 'Cmt', 'Paz'];
  const hg = (G - 40) / 7, hy = (Y - 110) / 5;
  c.font = `600 20px ${YAZI}`;
  gunler.forEach((g, i) => { c.fillStyle = '#8b8f99'; c.fillText(g, 26 + i * hg, 84); });
  for (let k = 0; k < 35; k++) {
    const x = 20 + (k % 7) * hg, y = 100 + Math.floor(k / 7) * hy, gun = k - 1;
    c.strokeStyle = '#e3ddd2';
    c.lineWidth = 2;
    c.strokeRect(x, y, hg, hy);
    if (gun < 1 || gun > 31) continue;
    c.fillStyle = '#4b5563';
    c.font = `500 20px ${YAZI}`;
    c.fillText(String(gun), x + 8, y + 18);
    if (r() < 0.28) {
      c.fillStyle = [renk, '#c9a05a', '#7d5a86', '#3d7a5a'][Math.floor(r() * 4)];
      c.globalAlpha = 0.8;
      c.fillRect(x + 6, y + hy - 26, hg - 12, 16);
      c.globalAlpha = 1;
    }
  }
}

// --- Üç boyutlu parçalar ---
function dikeyMonitor(K, grup, x, z, ekranCiz) {
  const t = K.tuvalDoku(216, 384, ekranCiz);
  K.atilacak.push(t.doku);
  const mal = new K.THREE.MeshBasicMaterial({ map: t.doku, toneMapped: false });
  K.atilacak.push(mal);
  const m = K.monitorKur(grup, x, 0.78, z, 0.35, mal, 0.36, 0.6);
  return m;
}

function lastikOrdek(K, grup, x, y, z) {
  const sari = malzeme('ordekSari', () => new K.THREE.MeshStandardMaterial({ color: 0xffd34d, roughness: 0.4 }));
  K.ekle(K.kureGeo(0.045, 14), sari, x, y + 0.04, z, grup).scale.set(1.15, 0.85, 1);
  K.ekle(K.kureGeo(0.028, 12), sari, x, y + 0.095, z - 0.025, grup);
  K.ekle(K.kureGeo(0.012, 8), malzeme('ordekGaga', () => new K.THREE.MeshStandardMaterial({ color: 0xf08a24, roughness: 0.5 })), x, y + 0.092, z - 0.055, grup).scale.set(1.2, 0.6, 1.4);
}

function kure(K, grup, x, z) {
  const { THREE } = K;
  const t = K.tuvalDoku(512, 256, (c, G, Y) => {
    c.fillStyle = '#2b4a6b';
    c.fillRect(0, 0, G, Y);
    const hx = G / 32, hy = Y / 14;
    c.fillStyle = '#d9cbb0';
    HARITA.forEach((s, j) => [...s].forEach((h, i) => { if (h === '#') c.fillRect(i * hx, j * hy, hx + 1, hy + 1); }));
  });
  K.atilacak.push(t.doku);
  const pirinc = malzeme('pirinc', () => new THREE.MeshStandardMaterial({ color: 0xc9a05a, metalness: 1, roughness: 0.3, envMapIntensity: 0.8 }));
  const g = new THREE.Group();
  g.position.set(x, 0, z);
  K.silindir(0.2, 0.24, 0.04, pirinc, 0, 0.02, 0, g);
  K.silindir(0.018, 0.022, 0.78, pirinc, 0, 0.41, 0, g, { seg: 10 });
  const kureMesh = new THREE.Mesh(new THREE.SphereGeometry(0.24, 32, 20), new THREE.MeshStandardMaterial({ map: t.doku, roughness: 0.55 }));
  kureMesh.position.y = 1.03;
  kureMesh.rotation.z = 0.41;
  kureMesh.rotation.y = 1.2;
  g.add(kureMesh);
  K.ekle(new THREE.TorusGeometry(0.265, 0.008, 6, 40, Math.PI * 1.4), pirinc, 0, 1.03, 0, g, { rz: 0.41 - 0.6, golge: false });
  grup.add(g);
}

function evrakDolabi(K, grup, x, z, ry) {
  const { THREE } = K;
  const lake = malzeme('kremLake', () => new THREE.MeshStandardMaterial({ color: 0xe9dfd0, roughness: 0.38, envMapIntensity: 0.45 }));
  const pirinc = malzeme('pirinc', () => new THREE.MeshStandardMaterial({ color: 0xc9a05a, metalness: 1, roughness: 0.3, envMapIntensity: 0.8 }));
  const g = new THREE.Group();
  g.position.set(x, 0, z);
  g.rotation.y = ry;
  K.yumusak(0.5, 1.05, 0.6, lake, 0, 0.525, 0, g, { r: 0.015 });
  for (let i = 0; i < 3; i++) {
    K.yumusak(0.44, 0.005, 0.005, K.mal.siyah, 0, 0.36 + i * 0.33, 0.302, g, { r: 0.002, golge: false });
    K.yumusak(0.14, 0.02, 0.025, pirinc, 0, 0.22 + i * 0.33, 0.31, g, { r: 0.008, golge: false });
  }
  // Yazıcı
  K.yumusak(0.44, 0.2, 0.36, malzeme('yaziciGri', () => new THREE.MeshStandardMaterial({ color: 0xd6d3cf, roughness: 0.5 })), 0, 1.15, 0, g, { r: 0.03 });
  K.yumusak(0.3, 0.012, 0.14, K.mal.beyaz, 0, 1.26, 0.12, g, { r: 0.004, golge: false });
  K.yumusak(0.05, 0.012, 0.03, K.isikli(0x34d399, 2), 0.15, 1.252, 0.17, g, { r: 0.004, golge: false });
  grup.add(g);
}

function testDolabi(K, grup, x, z, ry, renk) {
  const { THREE } = K;
  const ceviz = malzeme('cevizKaplama', () => K.pbr('natural_walnut_veneer', 1.2, 0.6, { color: 0xc8a27f, roughness: 0.42, envMapIntensity: 0.6 }));
  const g = new THREE.Group();
  g.position.set(x, 0, z);
  g.rotation.y = ry;
  K.yumusak(1.3, 0.72, 0.45, ceviz, 0, 0.36, 0, g, { r: 0.015 });
  // Telefon ve tabletler: eğik standlarda, ekranlarında test sonuçları
  const cihaz = (px, w, h, tohum) => {
    const t = K.tuvalDoku(96, Math.round((96 * h) / w), (c, G, Y) => {
      c.fillStyle = '#0d1020';
      c.fillRect(0, 0, G, Y);
      const r = K.rastgele(tohum);
      for (let i = 0; i < 7; i++) {
        c.fillStyle = r() < 0.8 ? '#34d399' : '#f87171';
        c.fillRect(10, 14 + i * (Y - 24) / 7, 8, 8);
        c.fillStyle = 'rgba(220, 225, 240, 0.6)';
        c.fillRect(24, 16 + i * (Y - 24) / 7, 30 + r() * 30, 4);
      }
    });
    K.atilacak.push(t.doku);
    const m = new THREE.Group();
    m.position.set(px, 0.73, 0.02);
    m.rotation.x = -0.3;
    K.yumusak(w + 0.012, h + 0.012, 0.012, K.mal.siyah, 0, h / 2 + 0.01, 0, m, { r: 0.006 });
    const ekr = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ map: t.doku, toneMapped: false }));
    ekr.position.set(0, h / 2 + 0.01, 0.0065);
    m.add(ekr);
    g.add(m);
  };
  cihaz(-0.45, 0.075, 0.15, 3);
  cihaz(-0.3, 0.075, 0.15, 4);
  cihaz(-0.06, 0.22, 0.16, 5);
  cihaz(0.2, 0.075, 0.15, 6);
  cihaz(0.42, 0.16, 0.22, 7);
  K.yumusak(1.2, 0.015, 0.02, K.isikli(renk, 1.2), 0, 0.71, 0.23, g, { r: 0.004, golge: false, al: false });
  grup.add(g);
}

// Duvar saati: pirinç çerçeve, krem kadran, akrep ve yelkovan
function duvarSaati(K, grup, o, z, y) {
  const { THREE } = K;
  const t = K.tuvalDoku(256, 256, (c, G) => {
    c.fillStyle = '#f7f2e8';
    c.beginPath();
    c.arc(G / 2, G / 2, G / 2, 0, 7);
    c.fill();
    c.fillStyle = '#2f3a4f';
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * Math.PI * 2;
      c.fillRect(G / 2 + Math.sin(a) * 100 - 3, G / 2 - Math.cos(a) * 100 - 3, 6, 6);
    }
    c.strokeStyle = '#2f3a4f';
    c.lineCap = 'round';
    c.lineWidth = 9;
    c.beginPath(); c.moveTo(G / 2, G / 2); c.lineTo(G / 2 + 46, G / 2 - 30); c.stroke();
    c.lineWidth = 6;
    c.beginPath(); c.moveTo(G / 2, G / 2); c.lineTo(G / 2 - 14, G / 2 - 88); c.stroke();
  });
  K.atilacak.push(t.doku);
  const g = new THREE.Group();
  g.position.set(o.m * (o.yg - 0.13), y, z);
  g.rotation.y = -o.m * Math.PI / 2;
  K.ekle(new THREE.TorusGeometry(0.17, 0.018, 8, 32), malzeme('pirinc', () => new THREE.MeshStandardMaterial({ color: 0xc9a05a, metalness: 1, roughness: 0.3, envMapIntensity: 0.8 })), 0, 0, 0.01, g, { golge: false });
  const kadran = new THREE.Mesh(new THREE.CircleGeometry(0.165, 32), new THREE.MeshStandardMaterial({ map: t.doku, roughness: 0.6 }));
  kadran.position.z = 0.012;
  g.add(kadran);
  grup.add(g);
}

// Rolün odasını döşer. o: { m, yg, yd, renk (css), aksanRenk (sayı), sira }
export function rolDekoru(K, grup, rol, o) {
  const { m, yg, yd } = o;
  const r = K.rastgele(o.sira * 31 + 7);
  const bx = -m * (yg - 0.6);                                        // pencere köşesinin x'i (−m duvarı tarafı)
  const ceviz = malzeme('cevizKaplama', () => K.pbr('natural_walnut_veneer', 1.2, 0.6, { color: 0xc8a27f, roughness: 0.42, envMapIntensity: 0.6 }));
  const lila = malzeme('kadifeKoltuk', () => kumas(K, 'velour_velvet', 2, 2, 0xb99ad6, { roughness: 0.82, envMapIntensity: 0.3 }));
  const orgu = malzeme('orguYastik', () => kumas(K, 'wool_boucle', 1.4, 1.4, 0xf4ede2));

  if (rol === 'kod') {
    duvarPanosu(K, grup, o, { gen: 1.7, yuk: 0.98, z: 1.15, ciz: (c, G, Y) => beyazTahta(c, G, Y, o.renk) });
    K.yumusak(1.4, 0.03, 0.05, K.mal.alu, m * (yg - 0.16), 0.97, 1.15, grup, { r: 0.008 });          // kalem rafı
    dikeyMonitor(K, grup, -0.8, 0.14, (c, G, Y) => {
      c.fillStyle = '#0a0e22';
      c.fillRect(0, 0, G, Y);
      for (let i = 0; i < 26; i++) {
        c.fillStyle = ['#7dd3fc', '#c4b5fd', '#86efac', '#e5e7eb'][Math.floor(r() * 4)];
        c.globalAlpha = 0.75;
        c.fillRect(12 + Math.floor(r() * 3) * 14, 14 + i * 14, 40 + r() * 120, 6);
      }
    });
    lastikOrdek(K, grup, 0.58, 0.78, -0.05);
  } else if (rol === 'inceleme') {
    duvarPanosu(K, grup, o, { gen: 1.7, yuk: 0.98, z: 1.15, ciz: (c, G, Y) => mantarPano(c, G, Y, r) });
    tubKoltuk(K, grup, bx + m * 0.15, -yd + 1.0, m * 0.6, lila, ceviz, orgu);
    K.lambaKur(grup, -m * (yg - 0.35), -yd + 0.4);
    K.model('side_table_01', bx + m * 0.85, 0, -yd + 0.55, grup, { yukseklik: 0.45 });
    kitapYigini(K, grup, bx + m * 0.85, 0.45, -yd + 0.55, 0.3, [0xefe6d8, 0x7d5a86, 0xd9cbb8]);
    saksiliBitki(K, grup, 'pachira_aquatica_01', m * (yg - 0.55), yd - 0.75, 1.15, { r: 0.22, yuk: 0.4 });
    kitapYigini(K, grup, 0.62, 0.78, -0.1, 0.5, [0xfbfaf6, 0xfbfaf6, 0xe9e1d3]);                    // çıktı yığını
  } else if (rol === 'test') {
    duvarPanosu(K, grup, o, { gen: 1.7, yuk: 0.98, z: 1.15, ciz: (c, G, Y) => kanban(c, G, Y, r) });
    testDolabi(K, grup, -m * (yg - 0.36), -yd + 1.15, m * Math.PI / 2, o.aksanRenk);
  } else if (rol === 'arastirma') {
    duvarPanosu(K, grup, o, { gen: 1.9, yuk: 0.95, z: 1.1, ciz: (c, G, Y) => dunyaHaritasi(c, G, Y, o.renk) });
    kure(K, grup, m * (yg - 0.6), yd - 0.75);
    kitapYigini(K, grup, 0.62, 0.78, -0.05, 0.3, [0x7d5a86, 0x2f3a4f, 0xc9a05a, 0xefe6d8]);
  } else if (rol === 'rapor') {
    [0, 1, 2].forEach((tur, i) => duvarPanosu(K, grup, o, { gen: 0.62, yuk: 0.46, z: 0.72 + i * 0.7, y: 1.55, cozG: 384, ciz: (c, G, Y) => grafik(c, G, Y, tur, o.renk, r) }));
    evrakDolabi(K, grup, -m * (yg - 0.38), -yd + 0.75, m * Math.PI / 2);
    saksiliBitki(K, grup, 'calathea_orbifolia_01', m * (yg - 0.55), yd - 0.75, 0.75, { r: 0.22, yuk: 0.38, renk: 0xd9cbb8 });
  } else if (rol === 'asistan') {
    duvarPanosu(K, grup, o, { gen: 1.3, yuk: 1.0, z: 1.25, ciz: (c, G, Y) => takvim(c, G, Y, o.renk, r) });
    duvarSaati(K, grup, o, 0.25, 1.75);
    tubKoltuk(K, grup, bx + m * 0.2, -yd + 1.05, m * 0.7, lila, ceviz, orgu);
    K.model('side_table_01', bx + m * 0.9, 0, -yd + 0.55, grup, { yukseklik: 0.45 });
    ortanca(K, grup, bx + m * 0.9, 0.45, -yd + 0.55, 0.75, o.sira + 11);
    ortanca(K, grup, 0.62, 0.78, -0.02, 0.7, o.sira + 13);
    saksiliBitki(K, grup, 'pachira_aquatica_01', m * (yg - 0.55), yd - 0.75, 1.1, { r: 0.22, yuk: 0.4 });
  }
}
