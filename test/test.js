// Uçtan uca test: sunucuyu gerçek alt süreç olarak başlatır, tüm araçları ve onay kapısını dener.
// Gerçek data/ ve yedek/ klasörlerine dokunmaz; geçici dizin kullanır.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { Client } from '@modelcontextprotocol/sdk/client/index.js';
import { StdioClientTransport } from '@modelcontextprotocol/sdk/client/stdio.js';

const KOK = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const GECICI = fs.mkdtempSync(path.join(os.tmpdir(), 'sanal-ofis-test-'));
const DATA = path.join(GECICI, 'data');
const YEDEK = path.join(GECICI, 'yedek');
const ANAHTAR = path.join(GECICI, 'anahtar');
const ENV = { ...process.env, SANAL_OFIS_DATA_DIR: DATA, SANAL_OFIS_YEDEK_DIR: YEDEK, PINAR_HQ_ANAHTAR_DIZINI: ANAHTAR, ONAY_GECERLILIK_DK: '30', MESAI_OTOMATIK: '0', HAVA_CANLI: '0' };
const PAROLA = 'test-parolasi-123';
const bekle = (ms) => new Promise((r) => setTimeout(r, ms));

const veri = (ad) => JSON.parse(fs.readFileSync(path.join(DATA, ad), 'utf8'));

const transport = new StdioClientTransport({ command: process.execPath, args: [path.join(KOK, 'index.js')], env: ENV, stderr: 'ignore' });
const client = new Client({ name: 'test', version: '1.0.0' });

async function cagir(ad, girdi = {}) {
  const yanit = await client.callTool({ name: ad, arguments: girdi });
  return { metin: yanit.content?.[0]?.text ?? '', hata: yanit.isError === true };
}
async function basarili(ad, girdi, desen) {
  const y = await cagir(ad, girdi);
  assert.equal(y.hata, false, `${ad} hata döndürdü: ${y.metin}`);
  if (desen) assert.match(y.metin, desen);
  return y.metin;
}
async function hatali(ad, girdi, desen) {
  const y = await cagir(ad, girdi);
  assert.equal(y.hata, true, `${ad} hata döndürmeliydi: ${y.metin}`);
  if (desen) assert.match(y.metin, desen);
  return y.metin;
}

function hook(arac, aracGirdisi, cwd = KOK) {
  const s = spawnSync(process.execPath, [path.join(KOK, 'hooks', 'onay-kapisi.js')], {
    input: JSON.stringify({ hook_event_name: 'PreToolUse', tool_name: arac, tool_input: aracGirdisi, cwd }),
    env: ENV,
    encoding: 'utf8',
  });
  return { kod: s.status, mesaj: s.stderr };
}
const kabuk = (komut, arac = 'Bash') => hook(arac, { command: komut });
// Yönetici aracı: parola testte ortam değişkeniyle verilir
function onayCli2(ek, ...argumanlar) {
  const s = spawnSync(process.execPath, [path.join(KOK, 'onay.js'), ...argumanlar], { env: { ...ENV, ONAY_PAROLA: PAROLA, ...ek }, encoding: 'utf8' });
  return { kod: s.status, cikti: s.stdout + s.stderr };
}
const onayCli = (...argumanlar) => onayCli2({}, ...argumanlar);
const onayId = (metin) => metin.match(/O-\d+/)[0];

const testler = [];
const test = (ad, fn) => testler.push([ad, fn]);

// --- Kurulum ve veri dosyaları ---
test('15 araç kayıtlı', async () => {
  const { tools } = await client.listTools();
  const adlar = tools.map((t) => t.name).sort();
  assert.deepEqual(adlar, [
    'ajan_durum_guncelle', 'ajan_ekle', 'ajan_gorevlendir', 'ajan_sil', 'ajanlari_listele', 'arama_yonet', 'gorevleri_listele',
    'iletisim_gecmisi', 'kod_incele', 'mesai_yonet', 'mesaj_gonder', 'onay_iste', 'proje_analiz', 'toplanti_yonet', 'yedek_al',
  ]);
});
test('veri dosyaları otomatik oluştu', () => {
  for (const ad of ['office_state.json', 'agents.json', 'tasks.json', 'approvals.json', 'communications.json']) {
    assert.ok(fs.existsSync(path.join(DATA, ad)), `${ad} yok`);
  }
  assert.ok(fs.existsSync(YEDEK));
  assert.deepEqual(veri('agents.json').ajanlar.map((a) => a.id), ['kodcu', 'arastirmaci', 'raporcu']);
});

// --- Mesai ve ajan akışı ---
test('mesai kapalıyken görev atanamaz', () => hatali('ajan_gorevlendir', { ajan: 'kodcu', baslik: 'Deneme görevi' }, /Mesai kapalı/));
test('mesai kapalıyken bitirilemez', () => hatali('mesai_yonet', { islem: 'bitir' }, /zaten kapalı/));
test('mesai_yonet geçersiz girdi (Zod)', () => hatali('mesai_yonet', { islem: 'uyu' }));
test('mesai başlar, ajan durumları office_state.json içinde', async () => {
  await basarili('mesai_yonet', { islem: 'baslat' }, /Mesai başladı\. 3 ajan: 3 boşta/);
  const ofis = veri('office_state.json');
  assert.equal(ofis.mesai, 'açık');
  assert.deepEqual(Object.keys(ofis.ajanlar), ['kodcu', 'arastirmaci', 'raporcu']);
  assert.equal(ofis.ajanlar.kodcu.durum, 'boşta');
});
test('mesai iki kez başlatılamaz', () => hatali('mesai_yonet', { islem: 'baslat' }, /zaten açık/));
test('mesai durumu', () => basarili('mesai_yonet', { islem: 'durum' }, /Mesai açık/));
test('ajanlari_listele', () => basarili('ajanlari_listele', {}, /3 ajan:[\s\S]*kodcu \[boşta\]/));
test('ajanlari_listele geçersiz filtre (Zod)', () => hatali('ajanlari_listele', { durum: 'uçuyor' }));
test('olmayan ajana görev atanamaz', () => hatali('ajan_gorevlendir', { ajan: 'hayalet', baslik: 'Deneme görevi' }, /ajan yok/));
test('ajan_gorevlendir geçersiz girdi (Zod)', () => hatali('ajan_gorevlendir', { ajan: 'kodcu' }));
test('görevlendirilen ajan "çalışıyor" olur', async () => {
  await basarili('ajan_gorevlendir', { ajan: 'kodcu', baslik: 'Giriş hatasını düzelt', oncelik: 'yüksek' }, /G-0001.*Ajan çalışıyor/);
  assert.equal(veri('agents.json').ajanlar[0].durum, 'çalışıyor');
  assert.equal(veri('office_state.json').ajanlar.kodcu.durum, 'çalışıyor');
  assert.equal(veri('office_state.json').ajanlar.kodcu.aktif_gorev, 'G-0001');
  assert.equal(veri('tasks.json').gorevler[0].durum, 'aktif');
});
test('çalışan ajana ikinci görev atanamaz', () => hatali('ajan_gorevlendir', { ajan: 'kodcu', baslik: 'İkinci görev' }, /zaten çalışıyor/));
test('ajanlari_listele durum filtresi', () => basarili('ajanlari_listele', { durum: 'çalışıyor' }, /1 ajan:[\s\S]*G-0001/));
test('gorevleri_listele aktif görevi gösterir', () => basarili('gorevleri_listele', { durum: 'aktif' }, /1 görev \(1 aktif[\s\S]*G-0001 \[aktif\] kodcu/));
test('iş bitince ajan "boşta", görev "tamamlandı"', async () => {
  await basarili('ajan_durum_guncelle', { ajan: 'kodcu', durum: 'boşta', sonuc: 'Düzeltildi' }, /kodcu boşta\. G-0001 görevi tamamlandı/);
  const ajan = veri('agents.json').ajanlar[0];
  assert.equal(ajan.durum, 'boşta');
  assert.equal(ajan.aktif_gorev, null);
  assert.equal(veri('office_state.json').ajanlar.kodcu.durum, 'boşta');
  const gorev = veri('tasks.json').gorevler[0];
  assert.equal(gorev.durum, 'tamamlandı');
  assert.equal(gorev.sonuc, 'Düzeltildi');
});
test('başka ajanın görev kaydı görülebilir', () =>
  basarili('gorevleri_listele', { ajan: 'kodcu', durum: 'tamamlandı' }, /G-0001 \[tamamlandı\][\s\S]*sonuç: Düzeltildi/));
test('gorevleri_listele geçersiz girdi (Zod)', () => hatali('gorevleri_listele', { limit: 0 }));
test('ajan_durum_guncelle: molada', () => basarili('ajan_durum_guncelle', { ajan: 'raporcu', durum: 'molada' }, /boşta → molada/));
test('ajan_durum_guncelle: olmayan ajan', () => hatali('ajan_durum_guncelle', { ajan: 'hayalet', durum: 'boşta' }, /ajan yok/));
test('ajan_durum_guncelle geçersiz durum (Zod)', () => hatali('ajan_durum_guncelle', { ajan: 'kodcu', durum: 'tatilde' }));
test('devre dışı ajana görev atanamaz', async () => {
  await basarili('ajan_durum_guncelle', { ajan: 'raporcu', durum: 'devre dışı' });
  await hatali('ajan_gorevlendir', { ajan: 'raporcu', baslik: 'Rapor hazırla' }, /devre dışı/);
  await basarili('ajan_durum_guncelle', { ajan: 'raporcu', durum: 'boşta' });
});
test('ajan_ekle yeni ajan ekler ve görev alabilir', async () => {
  await basarili('ajan_ekle', { id: 'tasarimci', ad: 'Tasarımcı', gorev: 'Arayüz ve görsel tasarım' }, /tasarimci.*eklendi/);
  assert.equal(veri('office_state.json').ajanlar.tasarimci.durum, 'boşta');
  await basarili('ajan_gorevlendir', { ajan: 'tasarimci', baslik: 'Logo taslağı' }, /G-0002/);
});
test('ajan_ekle: çalışma yeri varsayılan oda, kontrol merkezi seçilebilir', async () => {
  assert.equal(veri('agents.json').ajanlar.find((a) => a.id === 'tasarimci').calisma_alani, 'oda');
  await basarili('ajan_ekle', { id: 'nobetci', ad: 'Nur Ersoy', unvan: 'Nöbetçi Operatör', gorev: 'Sistem izleme denemesi', calisma_alani: 'kontrol-merkezi' }, /Kontrol Merkezi konsolu/);
  const nobetci = veri('agents.json').ajanlar.find((a) => a.id === 'nobetci');
  assert.equal(nobetci.calisma_alani, 'kontrol-merkezi');
  assert.equal(nobetci.unvan, 'Nöbetçi Operatör');
  assert.equal(nobetci.karakter, null, 'karakter verilmezse panel sırayla seçer');
  await hatali('ajan_ekle', { id: 'yanlis-model', ad: 'Yanlış Model', gorev: 'Geçersiz karakter denemesi', karakter: 'uzayli' });
  await basarili('ajanlari_listele', {}, /nobetci \[boşta\] \{kontrol merkezi\} — Sistem izleme denemesi · Nur Ersoy \(Nöbetçi Operatör\)/);
  await hatali('ajan_ekle', { id: 'yanlis-yer', ad: 'Yanlış', gorev: 'Geçersiz yer denemesi', calisma_alani: 'bodrum' });
  await basarili('ajan_sil', { ajan: 'nobetci' }, /kaldırıldı/);
});
test('ajan_ekle: kampüs ajanı departmanına yerleşir; departman ve ad kuralları denetlenir', async () => {
  await basarili('ajan_ekle', { id: 'php-deneme', ad: 'Atlas', unvan: 'Backend Ekip Lideri', gorev: 'API geliştirme denemesi', calisma_alani: 'kampus', departman: 'backend', ekip_rolu: 'lider', karakter: 'erkek' }, /kampüs, Backend Development/);
  const a = veri('agents.json').ajanlar.find((x) => x.id === 'php-deneme');
  assert.deepEqual([a.calisma_alani, a.departman, a.ekip_rolu], ['kampus', 'backend', 'lider']);
  await basarili('ajanlari_listele', {}, /php-deneme \[boşta\] \{kampüs: Backend Development, ekip lideri\} — API geliştirme denemesi · Atlas/);
  // Departmansız kampüs ajanı, kampüs dışında departman ve geçersiz departman reddedilir
  await hatali('ajan_ekle', { id: 'depsiz', ad: 'Depsiz Ajan', gorev: 'Departman denemesi', calisma_alani: 'kampus' }, /departman gerekli/);
  await hatali('ajan_ekle', { id: 'odada', ad: 'Odada Ajan', gorev: 'Departman denemesi', departman: 'qa' }, /yalnızca/);
  await hatali('ajan_ekle', { id: 'yanlis-dep', ad: 'Yanlış Dep', gorev: 'Departman denemesi', calisma_alani: 'kampus', departman: 'bodrum' });
  // Ad çakışması: tek kelimelik ad mevcut bir ajanın ilk adıyla çakışırsa yeni ajan eklenmez
  await hatali('ajan_ekle', { id: 'atlas-2', ad: 'Atlas', gorev: 'Aynı ad denemesi', calisma_alani: 'kampus', departman: 'qa' }, /çakışıyor/);
  await hatali('ajan_ekle', { id: 'kodcu-2', ad: 'Kodcu', gorev: 'Aynı ad denemesi' }, /çakışıyor/);
  await hatali('ajan_ekle', { id: 'atlas-3', ad: 'ATLAS', gorev: 'Büyük harf denemesi' }, /çakışıyor/);
  // Departman kapasitesi: Mobile Development'ta tek masa var
  await basarili('ajan_ekle', { id: 'mobil-1', ad: 'Lina Deneme', gorev: 'Mobil uygulama denemesi', calisma_alani: 'kampus', departman: 'mobil' });
  await hatali('ajan_ekle', { id: 'mobil-2', ad: 'Ikinci Mobil', gorev: 'Mobil uygulama denemesi', calisma_alani: 'kampus', departman: 'mobil' }, /dolu: odada 1 masa var/);
  await basarili('ajan_sil', { ajan: 'mobil-1' }, /kaldırıldı/);
  await basarili('ajan_sil', { ajan: 'php-deneme' }, /kaldırıldı/);
});
test('kampüs kadrosu: 22 ajan eklenir, tekrar çalıştırınca eklenmez, mevcut ajanlar değişmez', () => {
  const kopya = fs.mkdtempSync(path.join(os.tmpdir(), 'sanal-ofis-kampus-'));
  try {
    const env = { ...ENV, SANAL_OFIS_DATA_DIR: path.join(kopya, 'data'), SANAL_OFIS_YEDEK_DIR: path.join(kopya, 'yedek') };
    fs.cpSync(DATA, path.join(kopya, 'data'), { recursive: true });
    // Gerçek ofisin dokuz ajanı (kampüs dışı) tohum veri olur: adların gerçek kadroyla çakışmadığı sınanır
    const gercek = JSON.parse(fs.readFileSync(path.join(KOK, 'data', 'agents.json'), 'utf8')).ajanlar.filter((x) => x.calisma_alani !== 'kampus');
    assert.ok(gercek.some((x) => x.ad === 'Deniz Kaya'), 'tohum veride Deniz Kaya olmalı');
    fs.writeFileSync(path.join(kopya, 'data', 'agents.json'), JSON.stringify({ ajanlar: gercek }, null, 2));
    const once = gercek;
    const calistir = (...ek) => spawnSync(process.execPath, [path.join(KOK, 'scripts', 'kampus-ajanlari.mjs'), ...ek], { env, encoding: 'utf8' });
    const deneme = calistir('--deneme');
    assert.match(deneme.stdout, /Deneme: 22 ajan eklenecek/);
    assert.deepEqual(JSON.parse(fs.readFileSync(path.join(kopya, 'data', 'agents.json'), 'utf8')).ajanlar, once, 'deneme modu yazmaz');
    const ilk = calistir();
    assert.equal(ilk.status, 0, ilk.stdout + ilk.stderr);
    assert.match(ilk.stdout, /22 ajan eklendi, 0 zaten kayıtlı/);
    assert.ok(fs.readdirSync(path.join(kopya, 'yedek')).some((f) => /^agents\.json\.\d{8}-\d{4}/.test(f)), 'yazmadan önce agents.json yedeklenir');
    const ikinci = calistir();
    assert.match(ikinci.stdout, /0 ajan eklendi, 22 zaten kayıtlı/);
    const sonra = JSON.parse(fs.readFileSync(path.join(kopya, 'data', 'agents.json'), 'utf8')).ajanlar;
    assert.equal(sonra.length, once.length + 22);
    assert.deepEqual(sonra.slice(0, once.length), once, 'mevcut ajan kayıtları değişmemeli');
    const kampus = sonra.filter((x) => x.calisma_alani === 'kampus');
    assert.equal(new Set(kampus.map((x) => x.id)).size, 22);
    assert.equal(new Set(sonra.map((x) => x.ad)).size, sonra.length, 'adlar benzersiz olmalı');
    assert.ok(kampus.every((x) => x.departman && x.gorev && x.unvan), 'her kampüs ajanının departmanı, görevi ve unvanı olmalı');
    assert.equal(kampus.find((x) => x.id === 'cloud').ad, 'Bulut', '"Deniz" mevcut Deniz Kaya ile çakıştığı için bulut ajanının adı farklı');
    // Çakışan ad deneme modunda da yakalanır ve hiçbir şey yazılmaz
    const cakisan = JSON.parse(fs.readFileSync(path.join(kopya, 'data', 'agents.json'), 'utf8'));
    cakisan.ajanlar = cakisan.ajanlar.filter((x) => x.id !== 'php-api').concat([{ ...cakisan.ajanlar[0], id: 'baska-atlas', ad: 'atlas' }]);
    fs.writeFileSync(path.join(kopya, 'data', 'agents.json'), JSON.stringify(cakisan, null, 2));
    const red = calistir('--deneme');
    assert.equal(red.status, 1);
    assert.match(red.stdout, /php-api: "Atlas" adı baska-atlas \(atlas\) ile çakışıyor/);
  } finally {
    fs.rmSync(kopya, { recursive: true, force: true });
  }
});
test('ajan_ekle: çakışan kimlik', () => hatali('ajan_ekle', { id: 'kodcu', ad: 'Kodcu 2', gorev: 'Yedek kodcu ajanı' }, /zaten var/));
test('ajan_ekle geçersiz kimlik (Zod)', () => hatali('ajan_ekle', { id: 'Büyük Harf', ad: 'X Ajan', gorev: 'Deneme ajanı' }));
test('ajan_sil: aktif görevi olan ajan silinemez', () => hatali('ajan_sil', { ajan: 'tasarimci' }, /aktif görev var/));
test('ajan_sil: ajan kaldırılır, görev geçmişi kalır', async () => {
  await basarili('ajan_ekle', { id: 'gecici', ad: 'Geçici', gorev: 'Silme denemesi ajanı' });
  await basarili('ajan_sil', { ajan: 'gecici' }, /gecici.*kaldırıldı/);
  assert.ok(!veri('agents.json').ajanlar.some((a) => a.id === 'gecici'));
  assert.equal(veri('office_state.json').ajanlar.gecici, undefined);
  assert.equal(veri('tasks.json').gorevler.length, 2);
  await hatali('ajan_sil', { ajan: 'gecici' }, /ajan yok/);
});
test('"bekliyor" durumu: görev korunur, yeni görev atanamaz', async () => {
  await basarili('ajan_durum_guncelle', { ajan: 'tasarimci', durum: 'bekliyor' }, /çalışıyor → bekliyor/);
  assert.equal(veri('agents.json').ajanlar.find((a) => a.id === 'tasarimci').aktif_gorev, 'G-0002');
  await hatali('ajan_gorevlendir', { ajan: 'tasarimci', baslik: 'İkinci iş' }, /bitmemiş görev/);
  await basarili('ajan_durum_guncelle', { ajan: 'tasarimci', durum: 'çalışıyor' });
});
test('agents.json ile office_state.json tutarlı', () => {
  const ofis = veri('office_state.json').ajanlar;
  for (const a of veri('agents.json').ajanlar) {
    assert.equal(ofis[a.id].durum, a.durum);
    assert.equal(ofis[a.id].aktif_gorev, a.aktif_gorev);
  }
});
// --- İletişim: mesaj, arama, toplantı ---
test('mesaj_gonder kayıt oluşturur', async () => {
  await basarili('mesaj_gonder', { gonderen: 'kodcu', alici: 'raporcu', metin: 'Test sonuçları hazır, rapora ekleyebilirsin.', tur: 'koordinasyon' }, /M-0001 gönderildi: kodcu → raporcu/);
  await basarili('mesaj_gonder', { gonderen: 'raporcu', alici: 'yonetici', metin: 'Haftalık özet yarın hazır.' }, /M-0002/);
  const m = veri('communications.json').mesajlar;
  assert.equal(m.length, 2);
  assert.equal(m[0].tur, 'koordinasyon');
});
test('mesaj_gonder: olmayan alıcı ve kendine mesaj reddedilir', async () => {
  await hatali('mesaj_gonder', { gonderen: 'kodcu', alici: 'hayalet', metin: 'Merhaba' }, /ajan yok/);
  await hatali('mesaj_gonder', { gonderen: 'kodcu', alici: 'kodcu', metin: 'Merhaba' }, /aynı olamaz/);
  await hatali('mesaj_gonder', { gonderen: 'kodcu', alici: 'raporcu', metin: '' });
});
test('arama_yonet: arama başlar, meşgul ajan aranamaz, arama biter', async () => {
  await basarili('arama_yonet', { islem: 'baslat', arayan: 'kodcu', aranan: 'raporcu', konu: 'Rapor biçimi' }, /A-0001 başladı: kodcu → raporcu/);
  await hatali('arama_yonet', { islem: 'baslat', arayan: 'arastirmaci', aranan: 'kodcu' }, /meşgul/);
  await hatali('arama_yonet', { islem: 'baslat', arayan: 'kodcu' }, /zorunlu/);
  await hatali('arama_yonet', { islem: 'baslat', arayan: 'kodcu', aranan: 'kodcu' }, /kendini arayamaz/);
  await basarili('arama_yonet', { islem: 'bitir', id: 'raporcu' }, /A-0001 bitti: kodcu ↔ raporcu, \d+ sn/);
  await hatali('arama_yonet', { islem: 'bitir', id: 'A-0001' }, /sürmekte olan arama yok/);
  const a = veri('communications.json').aramalar[0];
  assert.equal(a.durum, 'bitti');
  assert.ok(a.bitis);
});
test('toplanti_yonet: toplantı ve ziyaret', async () => {
  await basarili('toplanti_yonet', { islem: 'baslat', konu: 'Sürüm planı', duzenleyen: 'yonetici', katilimcilar: ['kodcu', 'arastirmaci'] }, /T-0001 başladı \(toplantı\): "Sürüm planı" — kodcu, arastirmaci/);
  await hatali('arama_yonet', { islem: 'baslat', arayan: 'raporcu', aranan: 'kodcu' }, /meşgul \(toplantı: T-0001\)/);
  await hatali('toplanti_yonet', { islem: 'baslat', konu: 'Başka toplantı', duzenleyen: 'kodcu', katilimcilar: ['kodcu'] }, /meşgul/);
  await basarili('toplanti_yonet', { islem: 'bitir', id: 'T-0001', sonuc: 'Sürüm cuma günü' }, /T-0001 bitti/);
  await hatali('toplanti_yonet', { islem: 'bitir', id: 'T-0001' }, /zaten bitmiş/);
  // Ziyaret: ev sahibi katılımcılara kendiliğinden eklenir
  await basarili('toplanti_yonet', { islem: 'baslat', konu: 'Tablo biçimi', duzenleyen: 'kodcu', katilimcilar: ['kodcu'], yer: 'raporcu' }, /T-0002 başladı \(ziyaret\).*raporcu, kodcu/);
  await basarili('toplanti_yonet', { islem: 'bitir', id: 'T-0002' });
  await hatali('toplanti_yonet', { islem: 'baslat', konu: 'Yalnız ziyaret', duzenleyen: 'raporcu', katilimcilar: ['raporcu'], yer: 'raporcu' }, /en az bir ajan/);
  await hatali('toplanti_yonet', { islem: 'baslat', konu: 'Eksik' }, /zorunlu/);
});
test('iletisim_gecmisi kayıtları listeler', async () => {
  await basarili('iletisim_gecmisi', {}, /2 mesaj, 1 arama, 2 toplantı[\s\S]*M-0001[\s\S]*A-0001[\s\S]*T-0002 \[ziyaret, bitti\]/);
  await basarili('iletisim_gecmisi', { ajan: 'arastirmaci', tur: 'mesaj' }, /Eşleşen iletişim kaydı yok/);
  await basarili('iletisim_gecmisi', { ajan: 'raporcu', tur: 'arama' }, /0 mesaj, 1 arama, 0 toplantı/);
});
test('mesai takvimi: İstanbul saatiyle 10:00\'da başlar, 18:00\'de biter, günde bir kez', () => {
  const kod = `
    import { takvimDenetle, istanbulSimdi } from './src/mesai-takvimi.js';
    import { oku } from './src/depo.js';
    import { mesaiBitir, mesaiBaslat } from './src/mesai.js';
    if (oku('ofis').mesai === 'açık') mesaiBitir();
    const s = [];
    s.push(istanbulSimdi(new Date('2030-03-04T06:59:00Z')).saat);          // 09:59
    s.push(takvimDenetle(new Date('2030-03-04T06:59:00Z')));               // henüz değil
    s.push(takvimDenetle(new Date('2030-03-04T07:00:30Z')));               // 10:00 -> başladı
    s.push(takvimDenetle(new Date('2030-03-04T09:00:00Z')));               // aynı gün yeniden başlatmaz
    mesaiBitir();                                                           // yönetici erken bitirdi
    s.push(takvimDenetle(new Date('2030-03-04T10:00:00Z')));               // elle bitirme korunur
    mesaiBaslat();                                                          // yeniden açtı
    s.push(takvimDenetle(new Date('2030-03-04T15:00:10Z')));               // 18:00 -> bitti
    mesaiBaslat();                                                          // fazla mesai
    s.push(takvimDenetle(new Date('2030-03-04T16:00:00Z')));               // fazla mesai korunur
    s.push(oku('ofis').mesai);
    mesaiBitir();
    s.push(takvimDenetle(new Date('2030-03-05T07:30:00Z')));               // ertesi gün yeniden başlar
    mesaiBitir();
    console.log(JSON.stringify(s));`;
  const s = spawnSync(process.execPath, ['--input-type=module', '-e', kod], { cwd: KOK, env: { ...ENV, MESAI_OTOMATIK: '1' }, encoding: 'utf8' });
  assert.equal(s.status, 0, s.stderr);
  assert.deepEqual(JSON.parse(s.stdout.trim()), ['09:59', null, 'başladı', null, null, 'bitti', null, 'açık', 'başladı']);
  // Sonraki testler için mesaiyi yeniden aç
  const ac = spawnSync(process.execPath, ['--input-type=module', '-e', "import { mesaiBaslat } from './src/mesai.js'; mesaiBaslat();"], { cwd: KOK, env: ENV, encoding: 'utf8' });
  assert.equal(ac.status, 0, ac.stderr);
});

test('hava: ölçüm ayrıştırılır; hata ve kapalı durumda veri uydurulmaz', () => {
  const kod = `
    import { havaYenile, havaDurumu, havaSifirla, kodCoz } from './src/hava.js';
    const s = [];
    s.push(havaDurumu().durum);                                                       // henüz ölçüm yok
    const yanit = (govde, ok = true, status = 200) => async (adres) => { s.push(adres.includes('latitude=41.0082') && adres.includes('longitude=28.9784')); return { ok, status, json: async () => govde }; };
    const d = await havaYenile(yanit({ current: { time: '2030-03-04T10:00', temperature_2m: 13.2, apparent_temperature: 10.6, weather_code: 63, cloud_cover: 99, wind_speed_10m: 20.4, precipitation: 1.2, is_day: 1 } }));
    s.push([d.durum, d.tur, d.metin, d.sicaklik, d.bulut, d.kaynak, d.konum.yer, d.eski]);
    const h = await havaYenile(yanit({}, false, 503));                                // hata: son ölçüm korunur
    s.push([h.durum, h.sicaklik]);
    havaSifirla();
    const y = await havaYenile(async () => { throw new Error('ağ yok'); });           // hiç ölçüm yokken hata
    s.push([y.durum, /ağ yok/.test(y.neden)]);
    const b = await havaYenile(yanit({ current: { weather_code: 'x' } }));            // bozuk yanıt
    s.push([b.durum, /beklenmeyen/.test(b.neden)]);
    s.push([0, 2, 3, 45, 55, 65, 75, 81, 96, 12].map((k) => kodCoz(k).tur));
    process.env.HAVA_CANLI = '0';
    let cagri = 0;
    const k = await havaYenile(async () => { cagri++; });
    s.push([k.durum, cagri]);                                                         // kapalıyken istek atılmaz
    console.log(JSON.stringify(s));`;
  const s = spawnSync(process.execPath, ['--input-type=module', '-e', kod], { cwd: KOK, env: { ...ENV, HAVA_CANLI: '1', HAVA_ENLEM: '', HAVA_BOYLAM: '', HAVA_YER: '' }, encoding: 'utf8' });
  assert.equal(s.status, 0, s.stderr);
  assert.deepEqual(JSON.parse(s.stdout.trim()), [
    'yok', true, ['var', 'yağmur', 'Yağmurlu', 13.2, 99, 'Open-Meteo', 'İstanbul', false], true, ['var', 13.2],
    ['yok', true], true, ['yok', true],
    ['açık', 'bulutlu', 'kapalı', 'sis', 'yağmur', 'yağmur', 'kar', 'yağmur', 'fırtına', 'bilinmiyor'],
    ['kapalı', 0],
  ]);
});

test('mesai biterken aktif görev uyarısı', async () => {
  await basarili('mesai_yonet', { islem: 'bitir' }, /Mesai bitti\.[\s\S]*1 görev hâlâ aktif/);
  assert.ok(veri('office_state.json').gecmis.length >= 1);
});

// --- Analiz, inceleme, yedek ---
test('proje_analiz ofis kökünü özetler', () => basarili('proje_analiz', {}, /agent-hq-3d@1\.0\.0[\s\S]*README/));
test('proje_analiz: olmayan klasör', () => hatali('proje_analiz', { klasor: 'yok-boyle-klasor' }, /bulunamadı/));
test('kod_incele sorunlu dosyada bulgu verir, anahtarı sızdırmaz', async () => {
  const dosya = path.join(GECICI, 'ornek.js');
  fs.writeFileSync(dosya, 'var x = 1;\nconst api_key = "abcd1234efgh5678";\nif (x == 2) eval("x");\ntry { x(); } catch (e) {}\n');
  const metin = await basarili('kod_incele', { dosya }, /\[yüksek\] satır 2: Olası gömülü anahtar/);
  assert.match(metin, /eval/);
  assert.match(metin, /Boş catch/);
  assert.ok(!metin.includes('abcd1234efgh5678'), 'anahtar değeri çıktıya sızdı');
});
test('kod_incele sözdizimi hatasını yakalar', async () => {
  const dosya = path.join(GECICI, 'bozuk.js');
  fs.writeFileSync(dosya, 'const a = ;\n');
  await basarili('kod_incele', { dosya }, /Sözdizimi/);
});
test('kod_incele temiz dosya', () => basarili('kod_incele', { dosya: 'src/araclar/index.js' }, /Bulgu yok/));
test('kod_incele: olmayan dosya', () => hatali('kod_incele', { dosya: 'yok.js' }, /bulunamadı/));
test('kod_incele: .env reddedilir', () => hatali('kod_incele', { dosya: '.env' }, /\.env/));
test('kod_incele geçersiz girdi (Zod)', () => hatali('kod_incele', {}));
test('yedek_al tarihli kopya oluşturur, üzerine yazmaz', async () => {
  const m1 = await basarili('yedek_al', { dosya: 'package.json' }, /Yedek alındı/);
  const m2 = await basarili('yedek_al', { dosya: 'package.json' }, /Yedek alındı/);
  assert.notEqual(m1, m2);
  const dosyalar = fs.readdirSync(YEDEK);
  assert.equal(dosyalar.length, 2);
  assert.match(dosyalar[0], /^package\.json\.\d{8}-\d{4}$/);
  assert.equal(fs.readFileSync(path.join(YEDEK, dosyalar[0]), 'utf8'), fs.readFileSync(path.join(KOK, 'package.json'), 'utf8'));
});
test('yedek_al: olmayan dosya', () => hatali('yedek_al', { dosya: 'yok.txt' }, /bulunamadı/));
test('yedek_al: proje dışı reddedilir', () => hatali('yedek_al', { dosya: path.join(GECICI, 'ornek.js') }, /proje klasörü/));
test('yedek_al: .env reddedilir', () => hatali('yedek_al', { dosya: '.env' }, /\.env/));

// --- Onay mekanizması ---
// Saldırı ve kenar durum örnekleri veri dosyasında tutulur (test/kapi-ornekleri.json).
const ORNEK = JSON.parse(fs.readFileSync(path.join(KOK, 'test', 'kapi-ornekleri.json'), 'utf8'));
const ONAY_DOSYASI = path.join(DATA, ['approvals', 'json'].join('.'));
const onayKayitlari = () => JSON.parse(fs.readFileSync(ONAY_DOSYASI, 'utf8'));
const onayKaydet = (v) => fs.writeFileSync(ONAY_DOSYASI, JSON.stringify(v, null, 2));
const kayitDegistir = (id, fn) => { const v = onayKayitlari(); fn(v.onaylar.find((o) => o.id === id), v); onayKaydet(v); };

test('zararsız komutlar serbest', () => {
  for (const k of ORNEK.serbest) assert.equal(kabuk(k).kod, 0, `engellenmemeliydi: ${k} → ${kabuk(k).mesaj}`);
  for (const k of ORNEK.serbestPs) assert.equal(kabuk(k, 'PowerShell').kod, 0, `engellenmemeliydi (PowerShell): ${k}`);
  assert.equal(hook('Read', { file_path: 'x' }).kod, 0);
  assert.equal(hook('Write', { file_path: path.join(KOK, 'README.md') }).kod, 0);
  assert.equal(hook('mcp__belgeler__update', { metin: 'git push origin main' }).kod, 0, 'kod çalıştırmayan MCP aracı serbest');
});
test('onaysız dış işlemler ve atlatma biçimleri engellenir', () => {
  for (const k of ORNEK.onayli) {
    const s = kabuk(k);
    assert.equal(s.kod, 2, `engellenmeliydi: ${k}`);
    assert.match(s.mesaj, /ENGELLENDİ/);
  }
  for (const k of ORNEK.onayliPs) assert.equal(kabuk(k, 'PowerShell').kod, 2, `engellenmeliydi (PowerShell): ${k}`);
});
test('yasak komutlar: kimlik bilgisi, git ayarı, ortam, başka ajan, onay kararı', () => {
  for (const k of ORNEK.yasak) assert.equal(kabuk(k).kod, 2, `engellenmeliydi: ${k}`);
  for (const k of ORNEK.yasakPs) assert.equal(kabuk(k, 'PowerShell').kod, 2, `engellenmeliydi (PowerShell): ${k}`);
});
test('kapının dosyaları ve ayarları korunur', () => {
  for (const k of ORNEK.korumaKabuk) assert.equal(kabuk(k).kod, 2, `engellenmeliydi: ${k}`);
  for (const k of ORNEK.korumaPs) assert.equal(kabuk(k, 'PowerShell').kod, 2, `engellenmeliydi (PowerShell): ${k}`);
  for (const y of [
    path.join(KOK, 'hooks', 'onay-kapisi.js'), path.join(KOK, 'hooks', 'yeni.mjs'), path.join(KOK, 'onay.js'),
    path.join(KOK, 'src', 'onaylar.js'), path.join(KOK, '.claude', 'settings.json'), path.join(KOK, '.claude', 'settings.local.json'),
    path.join(KOK, '.mcp.json'), path.join(KOK, '.git', 'config'), path.join(ANAHTAR, 'onay-acik.pem'), ONAY_DOSYASI,
    path.join(KOK, 'hooks', '.', 'onay-kapisi.js'), path.join(KOK, 'src', '..', 'hooks', 'onay-kapisi.js'),
  ]) {
    for (const arac of ['Write', 'Edit', 'MultiEdit']) assert.equal(hook(arac, { file_path: y, content: 'x' }).kod, 2, `${arac} engellenmeliydi: ${y}`);
  }
  assert.equal(hook('Write', { file_path: `${path.join(KOK, 'hooks', 'onay-kapisi.js')}::$DATA` }).kod, 2, 'alternatif veri akışı');
  assert.equal(hook('Write', { file_path: `${path.join(KOK, 'hooks', 'onay-kapisi.js')}.` }).kod, 2, 'sonu noktalı yol');
  assert.equal(hook('Write', { file_path: path.join(KOK, 'src', 'gorevler.js') }).kod, 0, 'sıradan kaynak dosyası serbest');
  // Glob, Git Bash sürücü yolu ve PowerShell sağlayıcı yoluyla anahtar dizinine ve kapı dosyalarına yazma
  const msys = (p) => p.replace(/^([A-Za-z]):[\\/]/, (_, h) => `/${h.toLowerCase()}/`).replace(/\\/g, '/');
  for (const k of [`cp /tmp/x.pem ${msys(ANAHTAR).slice(0, -1)}?/onay-acik.pem`, `rm -f ${msys(ANAHTAR)}/kullanilan/*`,
    `echo x > ${msys(path.join(KOK, 'hooks', 'onay-kapisi.js'))}`, `openssl pkey -in a.pem -pubout -out ${msys(ANAHTAR)}/onay-acik.pem`]) {
    assert.equal(kabuk(k).kod, 2, `engellenmeliydi: ${k}`);
  }
  for (const k of [`Set-Content -Path 'FileSystem::${path.join(KOK, 'hooks', 'onay-kapisi.js')}' -Value x`,
    `Remove-Item 'FileSystem::${path.join(ANAHTAR, 'kullanilan')}' -Recurse`, `Copy-Item sahte.pem '${path.join(ANAHTAR, 'onay-acik.pem')}'`]) {
    assert.equal(kabuk(k, 'PowerShell').kod, 2, `engellenmeliydi (PowerShell): ${k}`);
  }
  for (const y of [`~/.gitconfig`, `${msys(path.join(KOK, '.claude', 'settings.json'))}`]) assert.equal(hook('Write', { file_path: y }).kod, 2, `Write engellenmeliydi: ${y}`);
});
test('çalıştırılan betikler ve npm betikleri taranır', () => {
  const dizin = fs.mkdtempSync(path.join(GECICI, 'betik-'));
  for (const [ad, icerik] of Object.entries(ORNEK.betikler)) fs.writeFileSync(path.join(dizin, ad), icerik);
  const b = (k, arac = 'Bash') => hook(arac, { command: k }, dizin).kod;
  for (const k of ['node yolla.mjs', 'node dizi.mjs', 'node degiskenli.mjs', 'node ice.mjs', 'node --import ./yolla.mjs zararsiz.mjs',
    'bash yolla.sh', 'python kimlik.py', 'npm run yolla', 'npm test']) {
    assert.equal(b(k), 2, `engellenmeliydi: ${k}`);
  }
  assert.equal(b('pwsh -File yolla.ps1', 'PowerShell'), 2);
  assert.equal(b('node zararsiz.mjs'), 0);
  assert.equal(b('node prompt.mjs'), 0, 'dizge sabitindeki sözcükler komut sayılmamalı');
  assert.equal(b('npm run merhaba'), 0);
  assert.equal(hook('mcp__blender__execute_blender_code', { code: ORNEK.mcpKod }).kod, 2, 'kod çalıştıran MCP aracı');
});
test('bozuk hook girdisi engel tarafında kalır', () => {
  const s = spawnSync(process.execPath, [path.join(KOK, 'hooks', 'onay-kapisi.js')], { input: 'bozuk{', env: ENV, encoding: 'utf8' });
  assert.equal(s.status, 2);
});
test('imza anahtarı yalnızca yönetici aracıyla kurulur', () => {
  assert.match(onayCli('listele').cikti, /anahtarı kurulmamış/);
  const s = onayCli('kur');
  assert.equal(s.kod, 0, s.cikti);
  assert.ok(fs.existsSync(path.join(ANAHTAR, 'onay-ozel.pem')) && fs.existsSync(path.join(ANAHTAR, 'onay-acik.pem')));
  assert.match(fs.readFileSync(path.join(ANAHTAR, 'onay-ozel.pem'), 'utf8'), /ENCRYPTED PRIVATE KEY/, 'özel anahtar parolayla şifreli');
  assert.equal(onayCli('kur').kod, 1, 'var olan anahtar sessizce değişmez');
});
test('onay_iste: tur/ozet eksikse hata', () => hatali('onay_iste', { islem: 'iste' }, /zorunlu/));
test('onay_iste geçersiz tür (Zod)', () => hatali('onay_iste', { tur: 'ışınlama', ozet: 'Deneme isteği' }));
test('push ve deploy onayı tam komut ister; push biçimi ve görünmez karakter denetlenir', async () => {
  await hatali('onay_iste', { tur: 'push', ozet: 'main dalını gönder' }, /tam komut/);
  await hatali('onay_iste', { tur: 'deploy', ozet: 'Siteyi yayınla' }, /tam komut/);
  await hatali('onay_iste', { tur: 'push', ozet: 'main dalını gönder', komut: 'git push' }, /biçiminde/);
  await hatali('onay_iste', { tur: 'push', ozet: 'main dalını gönder', komut: 'git push origin main; rm -rf x' }, /biçiminde/);
  await hatali('onay_iste', { tur: 'push', ozet: 'main dalını\u001b[2K gönder', komut: 'git push origin main' }, /görünmez/);
  await hatali('onay_iste', { tur: 'push', ozet: 'main dalını gönder', komut: 'git push origin yok-boyle-bir-dal' }, /çözülemedi/);
});
let pushOnayi;
test('onay istenir; hedef ve commit kayda yazılır; bekleyen onay işlemi açmaz', async () => {
  const metin = await basarili('onay_iste', { tur: 'push', ozet: 'main dalını origin\'e gönder', komut: 'git  push origin main', isteyen: 'kodcu' },
    /bekliyor[\s\S]*Komut: git push origin main[\s\S]*Hedef: \S+ main, commit [0-9a-f]{7}[\s\S]*node onay\.js onayla O-0001/);
  pushOnayi = onayId(metin);
  const k = onayKayitlari().onaylar[0];
  assert.equal(k.durum, 'bekliyor');
  assert.match(k.nonce, /^[0-9a-f-]{36}$/);
  assert.equal(k.komut, 'git push origin main');
  assert.equal(kabuk('git push origin main').kod, 2);
});
test('onay_iste durum sorgusu', async () => {
  await basarili('onay_iste', { islem: 'durum' }, /1 bekleyen[\s\S]*O-0001/);
  await basarili('onay_iste', { islem: 'durum', id: pushOnayi }, /O-0001 \[bekliyor\][\s\S]*komut: git push origin main/);
  await hatali('onay_iste', { islem: 'durum', id: 'O-9999' }, /yok/);
});
test('ajan kendi kendine onay veremez; sahte kayıt işlemi açmaz', () => {
  assert.equal(kabuk(`node onay.js onayla ${pushOnayi}`).kod, 2);
  assert.equal(kabuk(`node onay.js onayla ${pushOnayi}`, 'PowerShell').kod, 2);
  assert.equal(onayKayitlari().onaylar[0].durum, 'bekliyor');
  // Dosyaya doğrudan yazılmış "onaylandı" kaydı: imzasız, sonra rastgele imzalı
  const once = onayKayitlari();
  kayitDegistir(pushOnayi, (o) => Object.assign(o, { durum: 'onaylandı', karar: 'onaylandı', karar_zamani: new Date().toISOString(), gecerlilik_bitis: new Date(Date.now() + 6e5).toISOString() }));
  assert.equal(kabuk('git push origin main').kod, 2, 'imzasız onay geçmemeli');
  kayitDegistir(pushOnayi, (o) => { o.imza = Buffer.alloc(64, 7).toString('base64'); });
  assert.equal(kabuk('git push origin main').kod, 2, 'sahte imza geçmemeli');
  onayKaydet(once);
});
test('yönetici parolasıyla onaylar; yanlış parola reddedilir', () => {
  const yanlis = onayCli2({ ONAY_PAROLA: 'yanlis-parola' }, 'onayla', pushOnayi);
  assert.equal(yanlis.kod, 1);
  assert.match(yanlis.cikti, /Parola yanlış/);
  assert.equal(onayKayitlari().onaylar[0].durum, 'bekliyor');
  const s = onayCli('onayla', pushOnayi);
  assert.equal(s.kod, 0, s.cikti);
  assert.match(s.cikti, /Komut : git push origin main[\s\S]*onaylandı ve imzalandı/);
  assert.ok(onayKayitlari().onaylar[0].imza);
});
test('onay yalnızca onaylanan komutu, proje klasöründe ve bir kez açar', () => {
  assert.equal(kabuk('npm publish').kod, 2, 'push onayı deploy işlemini açmamalı');
  assert.equal(kabuk('git push origin main --force').kod, 2, 'başka komut');
  assert.equal(kabuk('git push -f origin main').kod, 2, 'başka seçenek');
  assert.equal(kabuk('git push origin main && echo x').kod, 2, 'zincir');
  assert.equal(hook('Bash', { command: 'git push origin main' }, GECICI).kod, 2, 'başka klasör');
  assert.equal(onayKayitlari().onaylar[0].durum, 'onaylandı', 'reddedilen denemeler onayı tüketmemeli');
  assert.equal(kabuk('git push origin main').kod, 0);
  assert.equal(onayKayitlari().onaylar[0].durum, 'kullanıldı');
  assert.equal(kabuk('git push origin main').kod, 2, 'onay tek kullanımlık olmalı');
});
test('tekrar oynatma ve imzalı alan oynaması engellenir', () => {
  kayitDegistir(pushOnayi, (o) => { o.durum = 'onaylandı'; });
  assert.equal(kabuk('git push origin main').kod, 2, 'kullanılmış onay durum geri alınsa da geçmemeli');
  kayitDegistir(pushOnayi, (o) => { o.durum = 'kullanıldı'; });
});
test('imzalı alanlar değiştirilirse onay geçersizleşir', async () => {
  const id = onayId(await basarili('onay_iste', { tur: 'deploy', ozet: 'Siteyi canlıya al', komut: 'vercel --prod' }));
  assert.equal(onayCli('onayla', id).kod, 0);
  kayitDegistir(id, (o) => { o.komut = 'vercel --prod --force'; });
  assert.equal(kabuk('vercel --prod --force').kod, 2, 'komutu değiştirilmiş kayıt');
  kayitDegistir(id, (o) => { o.komut = 'vercel --prod'; o.gecerlilik_bitis = new Date(Date.now() + 864e5).toISOString(); });
  assert.equal(kabuk('vercel --prod').kod, 2, 'süresi uzatılmış kayıt');
  await basarili('onay_iste', { islem: 'durum', id }, /imzasız \(geçersiz\)/);
});
test('reddedilen onay işlemi açmaz', async () => {
  const id = onayId(await basarili('onay_iste', { tur: 'deploy', ozet: 'Siteyi canlıya al', komut: 'firebase deploy' }));
  const s = onayCli('reddet', id, 'şimdi', 'değil');
  assert.equal(s.kod, 0, s.cikti);
  assert.equal(kabuk('firebase deploy').kod, 2);
  await basarili('onay_iste', { islem: 'durum', id }, /reddedildi[\s\S]*not: şimdi değil/);
});
test('karar verilmiş onay yeniden karara bağlanamaz; olmayan id hata', () => {
  assert.equal(onayCli('onayla', pushOnayi).kod, 1);
  assert.equal(onayCli('onayla', 'O-9999').kod, 1);
  assert.equal(onayCli('listele').kod, 0);
});
test('süresi dolan onay işlemi açmaz', async () => {
  const id = onayId(await basarili('onay_iste', { tur: 'eposta', ozet: 'Haftalık raporu gönder' }));
  assert.equal(onayCli2({ ONAY_GECERLILIK_DK: '0.001' }, 'onayla', id).kod, 0);
  await bekle(150);
  assert.equal(kabuk('Send-MailMessage -To a@b.c', 'PowerShell').kod, 2);
  assert.equal(onayKayitlari().onaylar.find((o) => o.id === id).durum, 'süresi doldu');
});
test('komut bağlanmamış e-posta onayı bir kez geçer', async () => {
  const id = onayId(await basarili('onay_iste', { tur: 'eposta', ozet: 'Toplantı notunu gönder' }));
  assert.equal(onayCli('onayla', id).kod, 0);
  assert.equal(kabuk('Send-MailMessage -To a@b.c', 'PowerShell').kod, 0);
  assert.equal(kabuk('Send-MailMessage -To a@b.c', 'PowerShell').kod, 2);
});

// --- Ekip Merkezi: Claude Code etkinlik kaydı, ekip özeti, beceri haritası ---
const ETKINLIK = path.join(DATA, 'etkinlik.jsonl');
function etkinlikHook(girdi) {
  const s = spawnSync(process.execPath, [path.join(KOK, 'scripts', 'etkinlik-kaydi.mjs')], {
    input: typeof girdi === 'string' ? girdi : JSON.stringify({ session_id: 'oturum-1', cwd: KOK, ...girdi }),
    env: { ...ENV, CLAUDE_PROJECT_DIR: KOK },
    encoding: 'utf8',
  });
  return s.status;
}
const etkinlikSatirlari = () => (fs.existsSync(ETKINLIK) ? fs.readFileSync(ETKINLIK, 'utf8').split('\n').filter(Boolean).map((s) => JSON.parse(s)) : []);

test('etkinlik kaydı: araç çağrısı özetlenir, gizli değerler maskelenir, bozuk girdi atlanır', () => {
  const gizli = ['ghp_', 'a'.repeat(30)].join('');
  assert.equal(etkinlikHook({ hook_event_name: 'UserPromptSubmit', prompt: `gizli istem ${gizli}` }), 0);
  assert.equal(etkinlikHook({ hook_event_name: 'PostToolUse', tool_name: 'Read', tool_input: { file_path: path.join(KOK, 'src', 'gorevler.js') }, tool_response: { icerik: gizli }, duration_ms: 7 }), 0);
  assert.equal(etkinlikHook({ hook_event_name: 'SubagentStart', agent_id: 'ag-1', agent_type: 'kodcu' }), 0);
  assert.equal(etkinlikHook({ hook_event_name: 'PostToolUse', agent_id: 'ag-1', agent_type: 'kodcu', tool_name: 'Bash', tool_input: { command: `curl -H "Authorization: Bearer ${gizli}" x`, description: `token=${gizli} ile dene` } }), 0);
  assert.equal(etkinlikHook({ hook_event_name: 'PostToolUse', agent_id: 'ag-1', agent_type: 'kodcu', tool_name: 'Grep', tool_input: { pattern: 'api_key: sk-1234567890abcdefghij' } }), 0);
  assert.equal(etkinlikHook({ hook_event_name: 'PostToolUseFailure', agent_id: 'ag-1', agent_type: 'kodcu', tool_name: 'Edit', tool_input: { file_path: 'panel/index.html' }, error: 'eşleşme yok' }), 0);
  assert.equal(etkinlikHook({ hook_event_name: 'PostToolUse', tool_name: 'WebFetch', tool_input: { url: 'https://ornek.example/yol?anahtar=1' } }), 0);
  // Açıklamasız komut: baştaki ortam ataması ve adres kimlik bilgisi yazılmaz
  assert.equal(etkinlikHook({ hook_event_name: 'PostToolUse', tool_name: 'Bash', tool_input: { command: 'OPENAI_KEY=abc123def456ghi node x.js' } }), 0);
  assert.equal(etkinlikHook({ hook_event_name: 'PostToolUse', tool_name: 'Bash', tool_input: { command: 'DATABASE_URL=postgres://admin:S3cret@db:5432/x psql' } }), 0);
  assert.equal(etkinlikHook({ hook_event_name: 'PostToolUse', tool_name: 'PowerShell', tool_input: { command: '$env:GH_TOKEN="abc"; "C:/araç/gh.exe" auth' } }), 0);
  assert.equal(etkinlikHook({ hook_event_name: 'PostToolUse', tool_name: 'Grep', tool_input: { pattern: 'redis://kul:Parola9@host OPENAI_KEY=xyz987' } }), 0);
  assert.equal(etkinlikHook({ hook_event_name: 'Bilinmeyen' }), 0);
  assert.equal(etkinlikHook('{bozuk'), 0, 'kayıt Claude Code\'u asla durdurmaz');
  const k = etkinlikSatirlari();
  assert.deepEqual(k.map((x) => x.olay), ['istem', 'arac', 'baslat', 'arac', 'arac', 'arac', 'arac', 'arac', 'arac', 'arac', 'arac']);
  assert.deepEqual(k.slice(7).map((x) => x.ozet), ['Komut: node', 'Komut: psql', 'Komut: gh.exe', 'Arıyor: redis://***@host OPENAI_KEY=***']);
  assert.equal(k[1].ozet, 'Okuyor: src/gorevler.js');
  assert.deepEqual([k[1].islem, k[1].dosya, k[1].sure_ms, k[1].ajan_id], ['okuma', 'src/gorevler.js', 7, null]);
  assert.deepEqual([k[3].ajan_id, k[3].ajan_turu, k[3].ozet], ['ag-1', 'kodcu', 'Komut: token=*** ile dene']);
  assert.equal(k[4].ozet, 'Arıyor: api_key: ***');
  assert.deepEqual([k[5].hata, k[5].islem, k[5].dosya], [true, 'yazma', 'panel/index.html']);
  assert.equal(k[6].ozet, 'Web sayfası okuyor: ornek.example');
  const ham = fs.readFileSync(ETKINLIK, 'utf8');
  assert.ok(!ham.includes(gizli) && !ham.includes('sk-1234567890') && !ham.includes('gizli istem') && !ham.includes('curl'), 'gizli değer, istem ya da komut yazılmamalı');
  for (const s of ['abc123def456ghi', 'S3cret', 'Parola9', 'xyz987', 'GH_TOKEN']) assert.ok(!ham.includes(s), `${s} yazılmamalı`);
});

test('etkinlik özeti: lider ve alt ajan durumları yalnızca kayıtlardan türetilir', async () => {
  const { ekipOzeti } = await import('../src/etkinlik.js');
  const t = (dk) => new Date(Date.UTC(2026, 10, 30, 10, dk)).toISOString();
  const simdi = Date.UTC(2026, 10, 30, 10, 10);
  const k = (dk, ek) => ({ zaman: t(dk), oturum: 'o1', klasor: 'proje', ajan_id: null, ajan_turu: null, ...ek });
  const kayitlar = [
    k(0, { olay: 'istem', ozet: 'Yeni istek aldı' }),
    k(1, { olay: 'arac', arac: 'Read', ozet: 'Okuyor: a.js' }),
    k(2, { olay: 'baslat', ajan_id: 'x', ajan_turu: 'kodcu' }),
    k(3, { olay: 'arac', ajan_id: 'x', ajan_turu: 'kodcu', arac: 'Edit', ozet: 'Düzenliyor: b.js', hata: true }),
    k(4, { olay: 'baslat', ajan_id: 'y', ajan_turu: 'Explore' }),
    k(5, { olay: 'arac', ajan_id: 'y', ajan_turu: 'Explore', arac: 'Glob', ozet: 'Dosya arıyor: *.js' }),
    k(6, { olay: 'bitir', ajan_id: 'y', ajan_turu: 'Explore' }),
  ];
  let [o] = ekipOzeti(kayitlar, simdi);
  assert.deepEqual([o.lider.durum, o.lider.arac_sayisi, o.lider.simdi, o.lider.bekledigi], ['çalışıyor', 1, 'Okuyor: a.js', ['kodcu']]);
  assert.deepEqual(o.alt_ajanlar.map((a) => [a.tur, a.durum, a.arac_sayisi, a.hata_sayisi, a.simdi]),
    [['kodcu', 'çalışıyor', 1, 1, 'Düzenliyor: b.js'], ['Explore', 'bitti', 1, 0, 'Dosya arıyor: *.js']]);
  // Sinyal kesilen alt ajan "sessiz" olur; liderin Stop kaydı "bitti" yapar
  [o] = ekipOzeti(kayitlar, simdi + 30 * 60000);
  assert.deepEqual([o.lider.durum, o.alt_ajanlar.find((a) => a.tur === 'kodcu').durum], ['sessiz', 'sessiz']);
  [o] = ekipOzeti([...kayitlar, k(9, { olay: 'bitir', ajan_id: 'x', ajan_turu: 'kodcu' }), k(10, { olay: 'dur' })], simdi);
  assert.deepEqual([o.lider.durum, ...o.alt_ajanlar.map((a) => a.durum)], ['bitti', 'bitti', 'bitti']);
  // 24 saatten eski oturum ve boş kayıt listesi ekipte görünmez
  assert.deepEqual(ekipOzeti(kayitlar, simdi + 25 * 3600000), []);
  assert.deepEqual(ekipOzeti([], simdi), []);
});

test('beceri haritası: ajan tanımları okunur; süzgeç ekip, ajan, beceri ve bilgi düğümlerini daraltır', async () => {
  const { onBilgiCoz } = await import('../src/beceriler.js');
  assert.deepEqual(onBilgiCoz('---\nname: kodcu\ndescription: Kod yazar\ntools: Read, Edit\n---\nGövde'), { name: 'kodcu', description: 'Kod yazar', tools: 'Read, Edit' });
  assert.equal(onBilgiCoz('ön bilgi yok'), null);
  const { haritaVerisi, haritaSvg, bilgiAnahtari } = await import('../panel/moduller/beceri-haritasi.js');
  assert.deepEqual(['README.md', 'src/a.js', 'panel/moduller/x.js', '…/b/c.txt'].map(bilgiAnahtari), ['README.md', 'src/', 'panel/moduller/', '…/b/']);
  const ajanlar = [
    { id: 'kodcu', ad: 'Kodcu', yetenekler: ['kod', 'test'], calisma_alani: 'oda' },
    { id: 'php-api', ad: 'Atlas', yetenekler: ['php', 'kod'], calisma_alani: 'kampus', departman: 'backend', ekip_rolu: 'lider' },
  ];
  const ekipAdi = (a) => (a.calisma_alani === 'kampus' ? { anahtar: `kampus:${a.departman}`, ad: 'Backend' } : { anahtar: 'loft', ad: 'Loft Ofis' });
  const kayitlar = [
    { olay: 'arac', islem: 'yazma', dosya: 'src/a.js', ajan_id: 'x', ajan_turu: 'kodcu', zaman: '2026-11-30T10:00:00Z' },
    { olay: 'arac', islem: 'okuma', dosya: 'README.md', ajan_id: null, ajan_turu: null, zaman: '2026-11-30T10:01:00Z' },
    { olay: 'arac', islem: 'arama', dosya: null, ajan_id: 'x', ajan_turu: 'kodcu', zaman: '2026-11-30T10:02:00Z' },
  ];
  const tum = haritaVerisi({ ajanlar, kayitlar, ekipAdi });
  assert.deepEqual(tum.sayilar, { ekip: 2, ajan: 2, beceri: 3, bilgi: 2 });
  assert.equal(tum.dugumler.find((d) => d.tur === 'beceri').etiket, 'kod', 'en yaygın beceri önce');
  assert.ok(tum.kenarlar.some((k) => k.a === 'lider' && k.b === 'bilgi:README.md'), 'liderin eriştiği bilgi süzgeçsiz görünümde');
  assert.deepEqual(tum.kanitlar.map((k) => k.dosya), ['README.md', 'src/a.js']);
  const backend = haritaVerisi({ ajanlar, kayitlar, ekipAdi }, { ekip: 'kampus:backend' });
  assert.deepEqual(backend.sayilar, { ekip: 1, ajan: 1, beceri: 2, bilgi: 0 });
  const kodcu = haritaVerisi({ ajanlar, kayitlar, ekipAdi }, { ajan: 'kodcu' });
  assert.deepEqual(kodcu.dugumler.filter((d) => d.tur === 'bilgi').map((d) => d.id), ['bilgi:src/']);
  const svg = haritaSvg(kodcu, (s) => String(s).replace(/[&<>"']/g, ''), 'ajan:kodcu');
  assert.match(svg, /^<svg class="harita-svg"[\s\S]*data-id="ajan:kodcu"[\s\S]*<\/svg>$/);
  assert.match(svg, /class="hd ajan secili"/);
});

// --- Çalıştır ---
let gecen = 0;
const kalanlar = [];
try {
  await client.connect(transport);
  for (const [ad, fn] of testler) {
    try {
      await fn();
      gecen++;
      console.log(`  ✓ ${ad}`);
    } catch (e) {
      kalanlar.push(ad);
      console.log(`  ✗ ${ad}\n      ${String(e.message).split('\n').join('\n      ')}`);
    }
  }
} finally {
  await client.close().catch(() => {});
  fs.rmSync(GECICI, { recursive: true, force: true });
}
console.log(`\n${gecen}/${testler.length} test geçti.`);
if (kalanlar.length) process.exit(1);
