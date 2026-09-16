# Veeam 12 Backup Dashboard & NOC Wallboard

Modern, yüksek performanslı, **Sıfır Yazma Garantili (Zero-Write Policy / %100 Read-Only)** Veeam Backup & Replication 12 (`PostgreSQL 15/16`, `10.10.0.7:5432`) gerçek zamanlı izleme, SLA takip ve NOC Wallboard sistemi.

---

## 🎯 Temel Özellikler ve Mimarî İlkeler

- **Sıfır Yazma Garantisi (%100 Read-Only):** Operasyonel Veeam PostgreSQL veritabanında kesinlikle `INSERT`, `UPDATE`, `DELETE`, `DROP`, `ALTER`, `TRUNCATE`, `CREATE`, `GRANT`, `REVOKE` çalıştırmaz. Tüm oturumlar `SET SESSION CHARACTERISTICS AS TRANSACTION READ ONLY;` güvencesi altındadır ve SQL sorguları regex süzgeciyle (`validateReadOnlySql`) sınırda denetlenir.
- **Düşük Bağlantı Havuzu (Connection Throttling):** Veeam veritabanı yükünü asgaride tutmak için bağlantı havuzu en fazla 5 bağlantı ile sınırlandırılmıştır (`VEEAM_DB_POOL_MAX=5`).
- **In-Memory TTL Önbellek (30s):** Çoklu istemcilerin ve NOC TV ekranlarının sorgu yükünü veritabanına yansıtmadan RAM üzerinden <10ms içinde karşılar (`MemoryCache`).
- **NOC / Wallboard TV Modu (`/wallboard`):** Büyük ekran TV'ler için özel tasarlanmış yüksek kontrastlı koyu tema, uzaktan okunabilir dev KPI sayaçları, canlı dijital saat (`HH:mm:ss`), 10 saniyelik otomatik geri sayım döngüsü ve tam ekran (`F11`) desteği.
- **İş ve Oturum Detay Çekmecesi (Session Drawer):** Tıklanabilir satırlarla sağdan kayarak açılan görev dökümü, darboğaz (Bottleneck) analizi ve maskelenmiş işlem logları.
- **RPO (Recovery Point Objective) Takibi:** Sunucu ve sanal makinelerin son yedekleme zamanına göre RPO ihlal tespiti (`OK: <24s`, `WARNING: 24-48s`, `CRITICAL: >48s`).
- **Depolama Alanları & Eşik Alarmları:** SOBR ve doğrudan bağlı depoların kapasite grafikleri, `>%85` (Uyarı) ve `>%95` (Kritik) doluluk uyarıları.
- **Dark / Light Tema Desteği:** `next-themes` ile sistem tercihine duyarlı veya manuel değiştirilebilir pürüzsüz tema motoru.
- **5-Durum UX Standardı:** Her sayfada ve tabloda *Loading (Skeleton)*, *Empty (Boş)*, *Error (Yeniden Dene)*, *Partial (Kısmi Veri)* ve *Success (Başarılı)* durumları eksiksiz yönetilir.
- **Log & PII Sanitization:** Parola, token, yerel IP blokları (`10.x`, `192.168.x`, `172.16-31.x`), Active Directory domain kullanıcıları (`DOMAIN\user`) ve e-postalar otomatik maskelenir.
- **Konteyner ve Güvenlik:** Multi-stage Node.js Alpine tabanlı, non-root kullanıcı (`nextjs:nodejs`, UID 1001) ile izole edilmiş Next.js Standalone mimarisi.

---

## 🖥️ Sayfa ve Modül Mimarisi

| Sayfa | Rota | Açıklama ve Özellikler |
|---|---|---|
| **Genel Bakış (Dashboard)** | `/` | 4 Temel KPI, SLA Uyum Donut Grafiği, 24s/7g Saatlik Başarı Trendi, Depolama Özeti ve Son Alarmlar. |
| **Yedekleme İşleri (Jobs)** | `/jobs` | Sayfalanmış iş listesi, durum (`success`, `warning`, `failed`, `running`) ve arama filtreleri, Session Detail Drawer. |
| **Korunan İş Yükleri (Workloads)** | `/workloads` | Sanal makineler (VMware, Hyper-V) ve fiziksel sunucular, RPO ihlal filtreleri, platform rozetleri. |
| **Depolama Havuzları (Repositories)** | `/repositories` | SOBR ve disk depoları, doluluk oranları, progress barlar ve >%85 / >%95 kapasite alarmları. |
| **NOC TV Wallboard** | `/wallboard` | TV ekranları için menüsüz tam ekran mod, canlı saat, otomatik yenileme sayacı ve yüksek kontrast. |
| **Sistem & Sağlık (Settings)** | `/settings` | DB bağlantı havuzu durumu, önbellek metrikleri (Hit/Miss/Ratio), SLA ve güvenlik ayarları özeti. |

---

## 🚀 Hızlı Başlangıç

### 1. Docker Compose ile Başlatma (Önerilen)

```bash
# 1. Depoyu klonlayın
git clone https://github.com/NoktaBilisim/veeam.git
cd veeam

# 2. Ortam dosyasını şablondan oluşturun
cp .env.example .env

# 3. .env dosyasındaki veritabanı parolasını ve ayarları düzenleyin
# nano .env

# 4. Konteyneri derleyin ve arka planda çalıştırın
docker compose up -d --build

# 5. Durumu ve sağlık kontrolünü inceleyin
docker compose ps
curl -s http://localhost:3000/api/v1/health | jq .
```

Arayüze veya API'ye erişim: **`http://localhost:3000`**  
NOC Wallboard ekranı: **`http://localhost:3000/wallboard`**

---

### 2. Yerel Geliştirme Ortamı

```bash
# 1. Bağımlılıkları yükleyin
npm install

# 2. Tip denetimi ve testleri koşun
npm run type-check
npm run test:run

# 3. Geliştirme sunucusunu başlatın
npm run dev
```

---

## ⚙️ Ortam Değişkenleri Yapılandırması (`.env`)

Uygulama açılışında `src/lib/env.ts` dosyasındaki Zod şeması tüm parametreleri doğrular.

| Değişken | Tip | Varsayılan | Açıklama |
|---|---|---|---|
| `VEEAM_DB_HOST` | String | `10.10.0.7` | Veeam PostgreSQL sunucu IP adresi |
| `VEEAM_DB_PORT` | Number | `5432` | PostgreSQL port numarası |
| `VEEAM_DB_NAME` | String | `VeeamBackup` | Veeam veritabanı adı |
| `VEEAM_DB_USER` | String | `veeam_readonly` | Salt-okunur PostgreSQL kullanıcısı |
| `VEEAM_DB_PASSWORD` | String | - | Veritabanı kullanıcısı parolası |
| `VEEAM_DB_SSL` | Boolean | `false` | Veritabanı TLS/SSL bağlantı tercihi |
| `VEEAM_DB_SSL_REJECT_UNAUTHORIZED` | Boolean | `true` | TLS sertifika doğrulama zorunluluğu |
| `VEEAM_DB_POOL_MAX` | Number | `5` | Maksimum DB havuz boyutu (1-20) |
| `VEEAM_DB_TIMEOUT_MS` | Number | `5000` | DB sorgu zaman aşımı (ms) |
| `MOCK_DATA_FALLBACK` | Boolean | `false` | DB erişilemediğinde mock veri kullanımı |
| `CACHE_TTL_SECONDS` | Number | `30` | In-memory önbellek geçerlilik süresi (sn) |
| `AUTO_REFRESH_DEFAULT_SECONDS` | Number | `30` | UI otomatik yenileme periyodu (sn) |
| `SLA_TARGET_PERCENT` | Number | `99.0` | Hedef SLA başarı yüzdesi (0-100) |
| `AUTH_ENABLED` | Boolean | `false` | Temel auth ve token koruması aktif mi? |
| `AUTH_USER` | String | `admin` | Temel auth kullanıcı adı |
| `AUTH_PASSWORD` | String | - | Temel auth parolası |
| `DISPLAY_TOKEN` | String | - | Wallboard TV modu salt-okunur belirteci |
| `PORT` | Number | `3000` | HTTP servis portu |
| `NODE_ENV` | Enum | `production` | `development` \| `production` \| `test` |

---

## 📡 REST API Uç Noktaları

Tüm API uç noktaları için detaylı parametre, şema ve yanıt örnekleri [`docs/api.md`](docs/api.md) dosyasında belgelenmiştir.

| Endpoint | Method | Açıklama | Önbellek |
|---|---|---|---|
| `/api/v1/overview` | `GET` | 24 saatlik KPI özeti, SLA durumu, saatlik başarı trendi ve alarmlar | 30s |
| `/api/v1/jobs` | `GET` | Sayfalanmış, filtrelenebilir (`status`, `search`) iş oturumu listesi | 30s |
| `/api/v1/sessions/:id` | `GET` | UUID doğrulamalı oturum detayları, görev (task) listesi ve loglar | 30s |
| `/api/v1/workloads` | `GET` | Korunan iş yükleri (VM/sunucu), RPO ihlal tespiti ve platform filtreleme | 30s |
| `/api/v1/repositories` | `GET` | Yedekleme havuzları, depolama kapasiteleri ve doluluk alarmları | 30s |
| `/api/v1/health` | `GET` | Liveness/readiness sağlık kontrolü, DB gecikmesi ve önbellek metrikleri | 0s |

---

## 🧪 Test ve Kalite Güvencesi

Proje %100 test kapsamına ve katı tip kontrolüne sahiptir:

```bash
# Birim ve API testlerini çalıştırın (60 test, %100 Pass)
npm run test:run

# Testleri izleme (watch) modunda çalıştırın
npm run test:watch

# TypeScript strict tip kontrolü
npm run type-check

# ESLint statik analiz
npm run lint

# Production derlemesini doğrulayın
npm run build
```

---

## 🛡️ Güvenlik ve Uyumluluk

1. **Intranet DoS Koruması:** IP bazlı kayan pencere algoritmasıyla dakikada maksimum 100 istek sınırı (`429 Too Many Requests`).
2. **Çoklu Auth:** Basic Auth, Bearer Token, `X-Display-Token` ve URL display token (`?token=...`) desteği.
3. **Güvenlik Başlıkları:** CSP, HSTS, `X-Frame-Options: DENY`, `X-Content-Type-Options: nosniff`, `Referrer-Policy`.
4. **Veritabanı Güvenliği:** Parametrik SQL bağlama (`$1..$4`), `validateReadOnlySql` regex süzgeci ve Read-Only işlem zorunluluğu.
5. **PII Maskeleme:** Parolalar, tokenlar, Active Directory hesapları (`DOMAIN\user`) ve RFC1918 dahili IP adresleri loglarda otomatik maskelenir.
6. **Ayrıntılı Runbook:** Kurulum, Nginx SSL reverse proxy, yedekleme ve acil durum senaryoları için [`docs/runbook.md`](docs/runbook.md) dosyasını inceleyin.

---

## 📄 Lisans
Bu proje özel kullanım için geliştirilmiştir. Tüm hakları saklıdır.
