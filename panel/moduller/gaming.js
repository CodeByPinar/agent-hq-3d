// Gaming odası: üst katta, koridorun ucunda; çalışma odalarından dolu bir duvarla ayrılır.
// Sıcak loft dilinde oyun salonu: parke zemin, ceviz çıtalı TV duvarı, üç oyuncu istasyonu (çift monitör, kadife
// oyuncu koltuğu, kasa, kulaklık), kadife kanepe ve bukle armut koltuklar. Işıklar pastel mor-pembe arasında yavaşça döner.
import { zeminKapla, tiklamaAlani, camDuvar, tabela, duvarEkrani, ekranMalzemesi, kapiTabelasi, malzeme } from './ortak.js';
import { kumas, yunHali, sarmasik, modernKanepe, saksiliBitki, puf } from './dekor.js';

// Pastel döngü: mor → pembe → mor (üçgen dalga; gökkuşağı yerine sıcak loft paleti)
const pastelTon = (f) => 0.72 + 0.2 * (1 - Math.abs(2 * (((f % 1) + 1) % 1) - 1));

// Yarış koltuğu tarzı oyuncu koltuğu (yerel +z yönüne bakar)
function oyuncuKoltugu(K, ebeveyn, x, z, ry, serit) {
  const { yumusak, silindir, ekle, kureGeo, mal } = K;
  const g = new K.THREE.Group();
  g.position.set(x, 0, z);
  g.rotation.y = ry;
  for (let i = 0; i < 5; i++) {
    const a = (i / 5) * Math.PI * 2;
    const kol = yumusak(0.05, 0.03, 0.3, mal.siyah, Math.sin(a) * 0.15, 0.075, Math.cos(a) * 0.15, g, { r: 0.012 });
    kol.rotation.y = a;
    ekle(kureGeo(0.03, 10), mal.siyah, Math.sin(a) * 0.3, 0.03, Math.cos(a) * 0.3, g);
  }
  silindir(0.028, 0.035, 0.3, mal.alu, 0, 0.24, 0, g);
  const govde = malzeme('oyuncuKadife', () => kumas(K, 'velour_velvet', 1.5, 1.5, 0xd9cbb8, { roughness: 0.82, envMapIntensity: 0.3 }));
  yumusak(0.52, 0.1, 0.5, govde, 0, 0.47, 0.02, g, { r: 0.04 });
  for (const s of [-1, 1]) yumusak(0.07, 0.09, 0.44, serit, s * 0.25, 0.53, 0.03, g, { r: 0.03 });      // yan destekler
  const sirt = new K.THREE.Group();
  sirt.position.set(0, 0.52, -0.24);
  sirt.rotation.x = -0.12;
  yumusak(0.46, 0.86, 0.1, govde, 0, 0.45, 0, sirt, { r: 0.045 });
  for (const s of [-1, 1]) {
    yumusak(0.08, 0.5, 0.13, serit, s * 0.24, 0.3, 0.03, sirt, { r: 0.035 });                           // bel kanatları
    yumusak(0.09, 0.26, 0.13, serit, s * 0.22, 0.74, 0.03, sirt, { r: 0.035 });                         // omuz kanatları
  }
  yumusak(0.2, 0.12, 0.06, serit, 0, 0.74, 0.07, sirt, { r: 0.025 });                                   // baş yastığı
  g.add(sirt);
  for (const s of [-1, 1]) {
    yumusak(0.03, 0.2, 0.04, mal.siyah, s * 0.31, 0.58, 0, g, { r: 0.01 });
    yumusak(0.07, 0.03, 0.26, mal.plastik, s * 0.31, 0.69, 0.02, g, { r: 0.014 });
  }
  ebeveyn.add(g);
}

export function gamingOdasiKur(K, grup, a, sabit) {
  const { THREE, mal, blok, yumusak, silindir, ekle, model, noktaIsik } = K;
  const yuk = sabit.BOLME_Y, cz = (a.z0 + a.z1) / 2;
  const rgb = [];                                    // renkleri dönen malzemeler: { mal, faz }
  const rgbMal = (faz, guc = 2.4) => {
    const m = K.isikli(0xc9a0ff, guc * 0.6);
    rgb.push({ mal: m, faz });
    return m;
  };

  const ceviz = malzeme('cevizKaplama', () => K.pbr('natural_walnut_veneer', 1.2, 0.6, { color: 0xc8a27f, roughness: 0.42, envMapIntensity: 0.6 }));
  const lila = malzeme('kadifeKoltuk', () => kumas(K, 'velour_velvet', 2, 2, 0xb99ad6, { roughness: 0.82, envMapIntensity: 0.3 }));
  const murdum = malzeme('murdumKadife', () => kumas(K, 'velour_velvet', 3, 3, 0x7d5a86, { roughness: 0.8, envMapIntensity: 0.35 }));
  const orgu = malzeme('orguYastik', () => kumas(K, 'wool_boucle', 1.4, 1.4, 0xf4ede2));

  // Zemin: sıcak parke (yansımalı)
  zeminKapla(K, grup, mal.ahsapUst, a);

  // --- Duvarlar: sol dolu duvar (çalışma odalarından ayırır), koridor ucunda kapı, önde cam cephe ---
  const duvarZ1 = a.z0 + sabit.ODA_D;
  blok(0.16, yuk, duvarZ1 - a.z0, mal.siva, a.x0, yuk / 2, (a.z0 + duvarZ1) / 2, grup);
  const sx = a.x0 + 0.085;
  blok(0.02, 0.03, duvarZ1 - a.z0 - 0.1, rgbMal(0), sx, 0.06, (a.z0 + duvarZ1) / 2, grup, { golge: false, al: false });
  blok(0.02, 0.03, duvarZ1 - a.z0 - 0.1, rgbMal(0.33), sx, yuk - 0.05, (a.z0 + duvarZ1) / 2, grup, { golge: false, al: false });
  camDuvar(K, grup, 'z', duvarZ1, a.z1, a.x0, yuk, { merkez: (duvarZ1 + a.z1) / 2, gen: 1.6, isik: rgbMal(0.5, 3) });
  camDuvar(K, grup, 'x', a.x0, a.x1 - 0.1, a.z1, yuk, { merkez: a.x0 + 2.2, gen: 1.5, isik: rgbMal(0.66, 3) });
  blok(a.x1 - a.x0 - 0.3, 0.03, 0.03, rgbMal(0.8), (a.x0 + a.x1) / 2, 0.05, a.z1 - 0.08, grup, { golge: false, al: false });

  // --- Oyun ekranları: paylaşılan iki canlı tuval ---
  const oyun = [ekranMalzemesi(K, 384, 216), ekranMalzemesi(K, 384, 216)];
  function oyunCiz(t) {
    // 0: yarış oyunu, 1: uzay nişancısı
    let c = oyun[0].ctx;
    const G = 384, Y = 216;
    const gok = c.createLinearGradient(0, 0, 0, Y * 0.55);
    gok.addColorStop(0, '#1b0b3a');
    gok.addColorStop(1, '#ff4d8d');
    c.fillStyle = gok;
    c.fillRect(0, 0, G, Y * 0.55);
    c.fillStyle = '#ffd166';
    c.beginPath();
    c.arc(G / 2, Y * 0.55, 34, Math.PI, 0);
    c.fill();
    c.fillStyle = '#12091f';
    c.fillRect(0, Y * 0.55, G, Y);
    const kay = Math.sin(t * 0.7) * 50;
    for (let i = 0; i < 10; i++) {                         // perspektifli yol şeritleri
      const p = ((i / 10 + t * 0.6) % 1) ** 2;
      const y = Y * 0.55 + p * Y * 0.45, w = 8 + p * 190;
      c.fillStyle = i % 2 ? '#2a1a4a' : '#3b2466';
      c.fillRect(G / 2 - w + kay * (1 - p), y, w * 2, 3 + p * 9);
      c.fillStyle = '#22d3ee';
      c.fillRect(G / 2 - w + kay * (1 - p) - 3, y, 3, 3 + p * 9);
      c.fillRect(G / 2 + w + kay * (1 - p), y, 3, 3 + p * 9);
    }
    c.fillStyle = '#f43f5e';
    c.fillRect(G / 2 - 26 + Math.sin(t * 2) * 14, Y - 44, 52, 24);
    c.fillStyle = '#fff';
    c.font = '700 18px system-ui, sans-serif';
    c.fillText(`${180 + Math.round(Math.sin(t) * 40)} km/s`, 12, 24);
    oyun[0].doku.needsUpdate = true;

    c = oyun[1].ctx;
    c.fillStyle = '#04061a';
    c.fillRect(0, 0, G, Y);
    const r = K.rastgele(5);
    for (let i = 0; i < 60; i++) {
      const x = r() * G, hiz = 20 + r() * 90;
      c.fillStyle = `rgba(200, 220, 255, ${0.3 + r() * 0.7})`;
      c.fillRect(x, (r() * Y + t * hiz) % Y, 2, 2 + hiz / 40);
    }
    for (let i = 0; i < 5; i++) {
      c.fillStyle = ['#a78bfa', '#f472b6', '#34d399'][i % 3];
      c.fillRect(40 + i * 64 + Math.sin(t * 1.5 + i) * 18, 30 + (i % 2) * 26, 30, 16);
    }
    const gx = G / 2 + Math.sin(t * 1.2) * 120;
    c.fillStyle = '#38bdf8';
    c.beginPath();
    c.moveTo(gx, Y - 46);
    c.lineTo(gx - 16, Y - 16);
    c.lineTo(gx + 16, Y - 16);
    c.fill();
    c.fillStyle = '#fde047';
    c.fillRect(gx - 2, Y - 46 - ((t * 240) % 130), 4, 12);
    c.fillStyle = '#fff';
    c.font = '700 18px system-ui, sans-serif';
    c.fillText(`SKOR ${String(Math.floor(t * 37) % 100000).padStart(5, '0')}`, 12, 24);
    oyun[1].doku.needsUpdate = true;
  }
  oyunCiz(0);

  // --- Üç oyuncu istasyonu: arka pencereye bakar, ekranlar odaya dönüktür ---
  const kasaYan = malzeme('kasaYan', () => {
    const d = K.tuvalDoku(128, 256, (c, w, h) => {
      c.fillStyle = '#05060c';
      c.fillRect(0, 0, w, h);
      for (const [y, renk] of [[60, '#c9a0ff'], [140, '#f0a6c8'], [215, '#ffc489']]) {
        c.strokeStyle = renk;
        c.lineWidth = 7;
        c.beginPath();
        c.arc(64, y, 30, 0, 7);
        c.stroke();
        c.lineWidth = 2;
        for (let i = 0; i < 7; i++) { c.beginPath(); c.moveTo(64, y); c.lineTo(64 + Math.cos(i * 0.9) * 28, y + Math.sin(i * 0.9) * 28); c.stroke(); }
      }
    }).doku;
    return new THREE.MeshStandardMaterial({ color: 0x0a0c16, emissive: 0xffffff, emissiveMap: d, emissiveIntensity: 1.1, roughness: 0.2, metalness: 0.5 });
  });
  const renkler = [0xb99ad6, 0xd9a6a0, 0xa9b79a];          // lila, gül kurusu, adaçayı
  [1.7, 3.75, 5.8].forEach((dx, i) => {
    const ist = new THREE.Group();
    ist.position.set(a.x0 + dx, 0, a.z0 + 0.95);
    ist.rotation.y = Math.PI;                               // kullanıcı tarafı +z (oda içi)
    K.masaKur(ist, rgbMal(i * 0.3 + 0.1));
    K.monitorKur(ist, -0.33, 0.78, 0.22, -0.2, oyun[i % 2].mal);
    K.monitorKur(ist, 0.33, 0.78, 0.22, 0.2, oyun[(i + 1) % 2].mal);
    // Kasa: cam yan panelde RGB fanlar
    yumusak(0.22, 0.46, 0.44, mal.siyah, -0.78, 1.01, 0.1, ist, { r: 0.015 });
    const yan = new THREE.Mesh(K.onbellek('kasaYan', () => new THREE.PlaneGeometry(0.4, 0.42)), kasaYan);
    yan.position.set(-0.668, 1.01, 0.1);
    yan.rotation.y = Math.PI / 2;
    ist.add(yan);
    // Kulaklık ve standı
    const serit = malzeme(`seritKadife${i}`, () => kumas(K, 'velour_velvet', 1.2, 1.2, renkler[i], { roughness: 0.8, envMapIntensity: 0.3 }));
    silindir(0.05, 0.06, 0.012, mal.metal, 0.8, 0.786, 0.2, ist);
    silindir(0.008, 0.008, 0.24, mal.alu, 0.8, 0.9, 0.2, ist, { seg: 8 });
    ekle(K.onbellek('kulaklikBant', () => new THREE.TorusGeometry(0.085, 0.012, 8, 20, Math.PI)), mal.siyah, 0.8, 1.0, 0.2, ist);
    for (const s of [-1, 1]) silindir(0.04, 0.04, 0.03, serit, 0.8 + s * 0.085, 0.98, 0.2, ist, { seg: 16, rz: Math.PI / 2 });
    oyuncuKoltugu(K, ist, 0, -0.85, 0.15 - i * 0.15, serit);
    grup.add(ist);
  });

  // --- Konsol köşesi: ceviz çıtalı duvarda büyük ekran, altında ceviz medya dolabı; karşısında kadife kanepe ---
  const tvZ = a.z0 + 3.7;
  const citaG = 3.3;
  blok(0.03, yuk - 0.1, citaG, malzeme('citaArka', () => new THREE.MeshStandardMaterial({ color: 0x3a2c24, roughness: 0.8 })), a.x0 + 0.095, (yuk - 0.1) / 2, tvZ, grup, { golge: false });
  for (let i = 0; i < 22; i++) blok(0.035, yuk - 0.1, 0.09, ceviz, a.x0 + 0.125, (yuk - 0.1) / 2, tvZ - citaG / 2 + 0.075 + i * (citaG - 0.15) / 21, grup, { golge: false });
  duvarEkrani(K, grup, a.x0 + 0.16, 1.38, tvZ, Math.PI / 2, 2.3, 1.3, oyun[1].mal);
  blok(0.02, 0.02, citaG - 0.1, rgbMal(0.2, 2.6), a.x0 + 0.15, yuk - 0.12, tvZ, grup, { golge: false, al: false });
  yumusak(0.44, 0.42, 2.3, ceviz, a.x0 + 0.37, 0.23, tvZ, grup, { r: 0.02 });
  yumusak(0.4, 0.02, 2.26, mal.siyah, a.x0 + 0.37, 0.1, tvZ, grup, { r: 0.006, golge: false });
  model('gaming_console', a.x0 + 0.37, 0.44, tvZ - 0.6, grup, { genislik: 0.3, ry: Math.PI / 2 });
  model('gamepad', a.x0 + 0.39, 0.44, tvZ + 0.1, grup, { genislik: 0.16, ry: 0.6 });
  model('gamepad', a.x0 + 0.41, 0.44, tvZ + 0.42, grup, { genislik: 0.16, ry: -0.4 });
  sarmasik(K, grup, a.x0 + 0.37, 0.44, tvZ + 0.92, 0.38, 71);
  yunHali(K, grup, 3.2, 2.8, a.x0 + 2.2, tvZ, 0xd8cbb8, '#a58fc0', 29);
  modernKanepe(K, grup, a.x0 + 3.3, tvZ, -Math.PI / 2, murdum, ceviz, [[orgu, -0.7, 0.12], [lila, 0.68, -0.1]]);
  // Armut koltuklar: bukle ve lila kadife
  for (const [bx, bz, mlz] of [[1.3, 1.45, orgu], [1.4, -1.5, lila]]) {
    const armut = ekle(K.kureGeo(0.42, 24), mlz, a.x0 + bx, 0.27, tvZ + bz, grup);
    armut.scale.set(1, 0.66, 1);
  }
  puf(K, grup, a.x0 + 2.2, tvZ + 0.05, 0.3, 0.38, malzeme('kremKadife', () => kumas(K, 'velour_velvet', 1.5, 1.5, 0xeae1d3, { roughness: 0.85, envMapIntensity: 0.3 })));

  // --- Oyun rafları, ışıklı yazı ve altıgen paneller (sol duvar) ---
  const raf = model('wooden_display_shelves_01', a.x0 + 0.3, 0, a.z0 + 1.0, grup, { yukseklik: 1.75, ry: 0 });
  if (raf) for (const [yy, t] of [[0.44, 60], [0.86, 61], [1.28, 62]]) K.kitapDizisi(grup, a.x0 + 0.3, yy, a.z0 + 0.62, t);
  const yazi = tabela(K, grup, 1.6, 0.36, 768, 172, (c, G, Y) => {
    c.textAlign = 'center';
    c.textBaseline = 'middle';
    c.font = '600 96px "Segoe UI", system-ui, sans-serif';
    c.letterSpacing = '18px';
    c.shadowColor = '#c9a0ff';
    c.shadowBlur = 18;
    c.fillStyle = '#fff3e4';
    c.fillText('GAME ZONE', G / 2, Y / 2 + 4);
  }, 1.1);
  yazi.nesne.position.set(a.x0 + 0.165, 2.27, tvZ);
  yazi.nesne.rotation.y = Math.PI / 2;
  const altigen = K.onbellek('altigen', () => new THREE.CylinderGeometry(0.17, 0.17, 0.025, 6));
  [[0, 0], [0.3, 0.17], [0.6, 0], [0.3, -0.17], [0.9, 0.17], [0.6, 0.34], [0, 0.34]].forEach(([dz, dy], i) => {
    ekle(altigen, rgbMal(i * 0.14, 1.3), a.x0 + 0.095, 1.75 + dy, a.z0 + 1.6 + dz, grup, { rz: Math.PI / 2, golge: false, al: false });
  });
  // Pencere köşesinde saksılı bitki
  saksiliBitki(K, grup, 'pachira_aquatica_01', a.x1 - 0.55, a.z0 + 2.4, 1.2, { r: 0.24, yuk: 0.44, ry: 1 });

  // --- Enerjik aydınlatma: üç renkli, yavaşça dönen ışıklar ---
  noktaIsik(0xffdcb4, 7, 9, a.x0 + 3.2, 2.3, cz, grup);                // sıcak genel ışık
  const isiklar = [
    noktaIsik(0xc9a0ff, 4, 9, a.x0 + 3.4, 2.1, a.z0 + 2.1, grup),
  ];

  kapiTabelasi(K, grup, { x: a.x0, y: 2.3, z: (duvarZ1 + a.z1) / 2, ry: Math.PI / 2, baslik: 'Oyun Odası', alt: '1-G · sosyal alan', renk: '#b593e8', gen: 1.5 });
  kapiTabelasi(K, grup, { x: a.x0 + 2.2, y: 2.3, z: a.z1, baslik: 'Oyun Odası', alt: '1-G · sosyal alan', renk: '#c9a05a', gen: 1.4 });

  let sonCizim = 0;

  return {
    alan: tiklamaAlani(K, grup, a, 2.3, 'gaming'),
    // Karakterler için: oyuncu istasyonları ve kanepe (yollar engel ızgarasından bulunur)
    oturma: [
      { x: a.x0 + 1.7, z: a.z0 + 1.8, ry: Math.PI, yuk: 0.6, mod: 'oyun' },
      { x: a.x0 + 3.75, z: a.z0 + 1.8, ry: Math.PI, yuk: 0.6, mod: 'oyun' },
      { x: a.x0 + 5.8, z: a.z0 + 1.8, ry: Math.PI, yuk: 0.6, mod: 'oyun' },
      { x: a.x0 + 3.25, z: tvZ + 0.45, ry: -Math.PI / 2, yuk: 0.52 },
      { x: a.x0 + 3.25, z: tvZ - 0.45, ry: -Math.PI / 2, yuk: 0.52 },
    ],
    guncelle(t, hareket) {
      const z = hareket ? t * 0.06 : 0;
      for (const e of rgb) e.mal.emissive.setHSL(pastelTon(z + e.faz), 0.7, 0.66);
      isiklar.forEach((l, i) => l.color.setHSL(pastelTon(z * 0.7 + i * 0.5), 0.6, 0.72));
      if (hareket && t - sonCizim > 0.12) {
        sonCizim = t;
        oyunCiz(t);
      }
    },
  };
}
