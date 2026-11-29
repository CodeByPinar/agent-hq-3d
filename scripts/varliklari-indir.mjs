#!/usr/bin/env node
// 3B panelin kullandığı modelleri, dokuları ve ortam haritasını panel/varliklar/ altına indirir.
// Kaynaklar: Poly Haven (CC0) ve three.js örnek modelleri. Var olan dosyalar yeniden indirilmez.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const HEDEF = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', 'panel', 'varliklar');
const THREE_SURUM = 'r160';

const MODELLER = [
  'modern_arm_chair_01', 'sofa_03', 'mid_century_lounge_chair', 'coffee_table_round_01', 'side_table_01',
  'potted_plant_01', 'potted_plant_02', 'potted_plant_04',
  'steel_frame_shelves_03', 'book_encyclopedia_set_01', 'desk_lamp_arm_01', 'ceramic_vase_01', 'CoffeeCart_01',
  // İki katlı loft: yönetici odası, toplantı, gaming ve mola odaları
  'anthurium_botany_01', 'Sofa_01', 'sofa_02', 'ArmChair_01', 'Ottoman_01', 'modern_coffee_table_01',
  'wooden_display_shelves_01', 'modern_wooden_cabinet', 'television_02', 'gaming_console', 'gamepad',
  'classic_laptop', 'bar_chair_round_01', 'throw_pillows_01',
  // Sıcak iç mimari: tavan lambası, vazolar, iri yapraklı bitkiler, hasır sepet
  'modern_ceiling_lamp_01', 'ceramic_vase_02', 'ceramic_vase_03', 'calathea_orbifolia_01', 'pachira_aquatica_01', 'wicker_basket_01',
];
const DOKULAR = [
  'laminate_floor_02', 'smooth_concrete_floor', 'grey_plaster_02',
  // Halı (yün bukle), kedi yatağı (peluş), kadife döşeme, parke, ceviz kaplama, sıva, mermer
  'wool_boucle', 'curly_teddy_natural', 'velour_velvet', 'rectangular_parquet', 'natural_walnut_veneer', 'plastered_wall', 'marble_01',
];
const DOKU_HARITALARI = { Diffuse: 'diff', nor_gl: 'nor', Rough: 'rough' };
// Ortam haritaları: gece şehir (yansımalar için) ve sıcak tonlu stüdyo (iç mekân malzemeleri için)
const HDRILER = { 'ortam.hdr': 'modern_buildings_night', 'ortam_sicak.hdr': 'brown_photostudio_02' };
// [kaydedilecek ad, three.js sürümü ya da commit, depodaki ad]. Erkek: readyplayer.me avatarı (three.js
// "Mixamo'dan readyplayer.me'ye animasyon aktarımı" örneği, commit 09f1c61)
const KARAKTERLER = [
  ['Michelle.glb', THREE_SURUM, 'Michelle.glb'],
  ['Xbot.glb', THREE_SURUM, 'Xbot.glb'],
  ['Erkek.glb', '09f1c619c3d4589685f50ad19026b5fc72efd426', 'readyplayer.me.glb'],
];

async function indir(url, hedef) {
  if (fs.existsSync(hedef) && fs.statSync(hedef).size > 0) return false;
  const yanit = await fetch(url);
  if (!yanit.ok) throw new Error(`${yanit.status} ${url}`);
  fs.mkdirSync(path.dirname(hedef), { recursive: true });
  fs.writeFileSync(hedef, Buffer.from(await yanit.arrayBuffer()));
  return true;
}
const dosyalar = (ad) => fetch(`https://api.polyhaven.com/files/${ad}`).then((r) => {
  if (!r.ok) throw new Error(`${r.status} files/${ad}`);
  return r.json();
});

let yeni = 0;
const hatalar = [];
async function dene(ad, fn) {
  try {
    await fn();
    console.log(`  ✓ ${ad}`);
  } catch (e) {
    hatalar.push(ad);
    console.log(`  ✗ ${ad}: ${e.message}`);
  }
}

for (const ad of MODELLER) {
  await dene(`model ${ad}`, async () => {
    const g = (await dosyalar(ad)).gltf['1k'].gltf;
    const klasor = path.join(HEDEF, 'modeller', ad);
    if (await indir(g.url, path.join(klasor, `${ad}.gltf`))) yeni++;
    for (const [goreli, bilgi] of Object.entries(g.include || {})) {
      if (await indir(bilgi.url, path.join(klasor, goreli))) yeni++;
    }
  });
}
for (const ad of DOKULAR) {
  await dene(`doku ${ad}`, async () => {
    const f = await dosyalar(ad);
    for (const [anahtar, kisa] of Object.entries(DOKU_HARITALARI)) {
      if (await indir(f[anahtar]['1k'].jpg.url, path.join(HEDEF, 'dokular', `${ad}_${kisa}.jpg`))) yeni++;
    }
  });
}
for (const [dosya, ad] of Object.entries(HDRILER)) {
  await dene(`ortam ${ad}`, async () => {
    const f = await dosyalar(ad);
    if (await indir(f.hdri['1k'].hdr.url, path.join(HEDEF, dosya))) yeni++;
  });
}
for (const [ad, surum, kaynak] of KARAKTERLER) {
  await dene(`karakter ${ad}`, async () => {
    const url = `https://raw.githubusercontent.com/mrdoob/three.js/${surum}/examples/models/gltf/${kaynak}`;
    if (await indir(url, path.join(HEDEF, 'karakterler', ad))) yeni++;
  });
}

console.log(`\n${yeni} yeni dosya indirildi.${hatalar.length ? ` ${hatalar.length} varlık indirilemedi.` : ''}`);
process.exit(hatalar.length ? 1 : 0);
