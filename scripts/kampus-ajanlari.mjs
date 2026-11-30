#!/usr/bin/env node
// Kampüsün başlangıç kadrosunu ekler: 22 uzman ajan, her biri kendi departmanında.
// Tekrar çalıştırılabilir: kimliği zaten kayıtlı olan ajan atlanır; mevcut ajanlara hiç dokunulmaz.
// Adı mevcut bir ajanla çakışan kayıt eklenmez (ör. "Deniz", "Deniz Kaya" ile çakıştığı için bulut ajanının adı "Bulut").
//   node scripts/kampus-ajanlari.mjs            -> ekler
//   node scripts/kampus-ajanlari.mjs --deneme   -> yalnızca ne yapılacağını yazar
import fs from 'node:fs';
import path from 'node:path';
import { oku, hazirla } from '../src/depo.js';
import { ajanEkle, departmanAdi, adCakismasi, departmanDolu } from '../src/ajan-durum.js';
import { DOSYALAR, YEDEK_DIR } from '../src/yollar.js';
import { tarihDamgasi } from '../src/yardimci.js';

export const KAMPUS_KADROSU = [
  { id: 'php-api', ad: 'Atlas', unvan: 'Backend Ekip Lideri · PHP ve API', departman: 'backend', ekip_rolu: 'lider', karakter: 'erkek',
    gorev: 'PHP ile REST ve GraphQL API geliştirme, servis mimarisi ve backend ekibinin teknik liderliği', yetenekler: ['php', 'laravel', 'rest api', 'graphql'] },
  { id: 'dotnet', ad: 'Mert', unvan: 'Kıdemli .NET Geliştirici', departman: 'backend', karakter: 'erkek',
    gorev: '.NET ve C# ile kurumsal servis ve uygulama geliştirme', yetenekler: ['c#', '.net', 'asp.net core', 'entity framework'] },
  { id: 'go-node', ad: 'Nova', unvan: 'Backend Geliştirici · Go ve Node.js', departman: 'backend', karakter: 'kadin',
    gorev: 'Go ve Node.js ile yüksek performanslı mikroservis geliştirme', yetenekler: ['go', 'node.js', 'mikroservis', 'grpc'] },
  { id: 'react-next', ad: 'Mira', unvan: 'Frontend Ekip Lideri · React ve Next.js', departman: 'frontend', ekip_rolu: 'lider', karakter: 'kadin',
    gorev: 'React ve Next.js ile web arayüzü geliştirme, frontend ekibinin teknik liderliği', yetenekler: ['react', 'next.js', 'ssr', 'web performansı'] },
  { id: 'typescript-ui', ad: 'Ece', unvan: 'Frontend Geliştirici · TypeScript ve UI', departman: 'frontend', karakter: 'kadin',
    gorev: 'TypeScript ile arayüz bileşenleri ve tasarım sistemi geliştirme', yetenekler: ['typescript', 'ui bileşenleri', 'erişilebilirlik', 'css'] },
  { id: 'fullstack', ad: 'Arda', unvan: 'Full Stack Geliştirici', departman: 'fullstack', karakter: 'erkek',
    gorev: 'Uçtan uca uygulama geliştirme: veritabanından arayüze', yetenekler: ['node.js', 'react', 'postgresql', 'docker'] },
  { id: 'mobil', ad: 'Lina', unvan: 'Mobil Uygulama Geliştirici', departman: 'mobil', karakter: 'kadin',
    gorev: 'Android ve iOS uygulamaları geliştirme ve mağaza yayınına hazırlama', yetenekler: ['kotlin', 'swift', 'react native', 'mobil test'] },
  { id: 'uiux', ad: 'Vera', unvan: 'UI/UX Tasarımcısı', departman: 'uiux', karakter: 'kadin',
    gorev: 'Arayüz tasarımı ve deneyim tasarımı: akışlar, prototipler ve kullanıcı testleri', yetenekler: ['figma', 'prototip', 'kullanıcı araştırması', 'tasarım sistemi'] },
  { id: 'qa-otomasyon', ad: 'Bora', unvan: 'QA ve Test Otomasyon Uzmanı', departman: 'qa', karakter: 'erkek',
    gorev: 'Test otomasyonu, regresyon testleri ve kalite güvence süreçleri', yetenekler: ['playwright', 'test otomasyonu', 'regresyon', 'ci testleri'] },
  { id: 'devops', ad: 'Kerem', unvan: 'DevOps Ekip Lideri', departman: 'devops', ekip_rolu: 'lider', karakter: 'erkek',
    gorev: 'Docker ve CI/CD boru hatları, sürüm otomasyonu ve DevOps ekibinin liderliği', yetenekler: ['docker', 'ci/cd', 'github actions', 'terraform'] },
  { id: 'cloud', ad: 'Bulut', unvan: 'Bulut ve Kubernetes Mühendisi', departman: 'devops', karakter: 'kadin',
    gorev: 'Bulut altyapısı ve Kubernetes küme yönetimi', yetenekler: ['kubernetes', 'aws', 'azure', 'helm'] },
  { id: 'siber-analiz', ad: 'Shadow', unvan: 'Siber Güvenlik Analisti', departman: 'siber', karakter: 'android',
    gorev: 'Güvenlik analizi, zafiyet değerlendirmesi ve güvenlik operasyonları', yetenekler: ['zafiyet analizi', 'siem', 'sertleştirme', 'olay analizi'] },
  { id: 'ag-yonetimi', ad: 'Kaan', unvan: 'Ağ ve Sistem Yöneticisi', departman: 'ag-sistem', karakter: 'erkek',
    gorev: 'Cisco ağ yönetimi, sistem altyapısı ve sunucu bakımı', yetenekler: ['cisco', 'vlan', 'linux', 'windows server'] },
  { id: 'it-destek', ad: 'Emir', unvan: 'IT Destek Uzmanı', departman: 'it-destek', karakter: 'erkek',
    gorev: 'Personel teknik desteği, cihaz kurulumu ve yardım masası', yetenekler: ['yardım masası', 'donanım', 'hesap yönetimi', 'envanter'] },
  { id: 'proje-yonetimi', ad: 'Selin', unvan: 'Proje Yöneticisi', departman: 'proje', karakter: 'kadin',
    gorev: 'Sprint planlama, proje takibi ve paydaş raporlaması', yetenekler: ['scrum', 'sprint planlama', 'risk yönetimi', 'raporlama'] },
  { id: 'soc', ad: 'Raven', unvan: 'SOC Analisti', departman: 'soc', karakter: 'kadin',
    gorev: 'Güvenlik izleme, alarm triyajı ve olay müdahalesi', yetenekler: ['siem', 'izleme', 'olay müdahalesi', 'tehdit avı'] },
  { id: 'pentest', ad: 'Ghost', unvan: 'Sızma Testi Uzmanı', departman: 'pentest', karakter: 'android',
    gorev: 'Yetkili sızma testleri ve güvenlik doğrulaması; yalnızca yazılı yetki ve tanımlı kapsamla', yetenekler: ['sızma testi', 'web güvenliği', 'kapsam yönetimi', 'raporlama'] },
  { id: 'sanallastirma', ad: 'Onur', unvan: 'Sanallaştırma Uzmanı', departman: 'sanallastirma', karakter: 'erkek',
    gorev: 'Proxmox, VMware ve Hyper-V ile sanallaştırma altyapısı yönetimi', yetenekler: ['proxmox', 'vmware', 'hyper-v', 'yedekleme'] },
  { id: 'arge', ad: 'Ada', unvan: 'Ar-Ge Uzmanı', departman: 'arge', karakter: 'kadin',
    gorev: 'Yeni teknoloji araştırmaları, denemeler ve kavram kanıtı prototipleri', yetenekler: ['teknoloji araştırması', 'prototip', 'kavram kanıtı', 'trend izleme'] },
  { id: 'yapay-zeka', ad: 'Orion', unvan: 'Yapay Zekâ Mühendisi', departman: 'ai-lab', karakter: 'android',
    gorev: 'Yapay zekâ ve makine öğrenmesi: model geliştirme, eğitim ve değerlendirme', yetenekler: ['python', 'pytorch', 'mlops', 'llm'] },
  { id: 'veri-analizi', ad: 'Defne', unvan: 'Veri Analisti', departman: 'veri', karakter: 'kadin',
    gorev: 'Veri analizi, gösterge panoları ve raporlama', yetenekler: ['sql', 'python', 'power bi', 'istatistik'] },
  { id: 'donanim', ad: 'Eren', unvan: 'Donanım Test Mühendisi', departman: 'donanim', karakter: 'erkek',
    gorev: 'Bilgisayar ve cihaz donanım testleri, arıza analizi', yetenekler: ['donanım testi', 'arıza analizi', 'ölçüm', 'envanter'] },
];

const deneme = process.argv.includes('--deneme');
// Deneme modu hiçbir şey yazmaz: veri dosyası yoksa boş kadro varsayılır (hazirla/oku eksik dosyaları oluşturur)
let kayitlar;
if (deneme) kayitlar = fs.existsSync(DOSYALAR.ajanlar) ? JSON.parse(fs.readFileSync(DOSYALAR.ajanlar, 'utf8')).ajanlar : [];
else {
  hazirla();
  kayitlar = oku('ajanlar').ajanlar;
}
const mevcut = new Set(kayitlar.map((a) => a.id));
let eklenen = 0, atlanan = 0;
const hatalar = [];
// Yazmadan önce: ad çakışması ve departman kapasitesi sırayla denetlenir (deneme modunda da aynı denetim yapılır)
const plan = [...kayitlar];
const eklenecek = [];
for (const a of KAMPUS_KADROSU) {
  if (mevcut.has(a.id)) { atlanan++; continue; }
  const cakisan = adCakismasi(a.ad, plan);
  const dolu = departmanDolu(a.departman, plan);
  if (cakisan) { hatalar.push(`${a.id}: "${a.ad}" adı ${cakisan.id} (${cakisan.ad}) ile çakışıyor`); continue; }
  if (dolu) { hatalar.push(`${a.id}: ${dolu}`); continue; }
  plan.push({ ...a, calisma_alani: 'kampus' });
  eklenecek.push(a);
}
if (deneme) for (const a of eklenecek) console.log(`+ ${a.id} (${a.ad}) → ${departmanAdi(a.departman)}`);
else if (eklenecek.length) {
  // Kural: değişmeden önce yedek (yedek/agents.json.<YYYYMMDD-HHMM>)
  fs.mkdirSync(YEDEK_DIR, { recursive: true });
  let hedef = path.join(YEDEK_DIR, `${path.basename(DOSYALAR.ajanlar)}.${tarihDamgasi()}`);
  for (let n = 2; fs.existsSync(hedef); n++) hedef = path.join(YEDEK_DIR, `${path.basename(DOSYALAR.ajanlar)}.${tarihDamgasi()}-${n}`);
  fs.copyFileSync(DOSYALAR.ajanlar, hedef);
  console.log(`Yedek: ${hedef}`);
}
for (const a of deneme ? [] : eklenecek) {
  try {
    ajanEkle({ ...a, calisma_alani: 'kampus', ekip_rolu: a.ekip_rolu ?? 'uzman' });
    eklenen++;
  } catch (e) {
    hatalar.push(`${a.id}: ${e.message}`);
  }
}
if (deneme) eklenen = eklenecek.length;
console.log(`${deneme ? 'Deneme: ' : ''}${eklenen} ajan ${deneme ? 'eklenecek' : 'eklendi'}, ${atlanan} zaten kayıtlı (atlandı).`);
for (const h of hatalar) console.log(`  ✗ ${h}`);
process.exit(hatalar.length ? 1 : 0);
