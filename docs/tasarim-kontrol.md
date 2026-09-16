# Tasarım Kontrol Listesi — Veeam 12 Backup Dashboard
Tarih: 2026-09-16

Bu liste `tasarim-kontrol-listesi.md` şablonuna göre her madde için karar verilerek hazırlanmıştır.

## 1. Kimlik ve Erişim
- [x] **Kimlik doğrulama yöntemi:** Kapsamda (İlk fazda intranet / environment bazlı basic auth veya pin koruması, sonraki fazda NextAuth / LDAP / SSO).
- [x] **Şifre politikası / Brute-force:** Kapsamda (Rate limiting API seviyesinde).
- [x] **Yetkilendirme modeli:** Kapsamda (Read-only Viewer ve Admin rolleri).
- [x] **Oturum yönetimi:** Kapsamda (JWT / Cookie oturum süresi).
- [x] **Davet / KVKK silme:** Kapsam dışı (Dashboard yalnızca altyapı metriklerini izler, son kullanıcı PII barındırmaz).
- [x] **Servis hesapları / DB kullanıcısı:** Kapsamda (Veeam PostgreSQL için kısıtlı `SELECT-only` read-only veritabanı kullanıcısı ve rotasyon desteği).

## 2. Veri Modeli
- [x] **Veeam DB Kaynağı:** Kapsamda (Veeam v12 PostgreSQL şeması salt-okunur olarak doğrudan veya repository pattern ile sorgulanır).
- [x] **Dashboard Yerel Deposu:** Kapsamda (Kullanıcı tercihleri, wallboard ayarları, widget yerleşimi için SQLite veya in-memory config).
- [x] **Tarih/Saat:** Kapsamda (Tüm tarihler veritabanında UTC, arayüzde yerel timezone ve relative time [örn. "2 saat önce"] ile sunulur).
- [x] **İndeks ve Sorgu Güvenliği:** Kapsamda (Yalnızca indexlenmiş ID, creation_time ve status alanlarına göre WHERE koşulu yazılır).
- [x] **Audit Log:** Kapsamda (Dashboard üzerindeki admin aksiyonları loglanır).

## 3. API ve Entegrasyon
- [x] **API Sözleşmesi:** Kapsamda (`/api/v1/overview`, `/api/v1/jobs`, `/api/v1/sessions`, `/api/v1/vms`, `/api/v1/repositories`, `/api/v1/health`).
- [x] **Hata Formatı:** Kapsamda (Standart RFC 7807 problem details JSON formatı: `{ error: string, code: string, timestamp: string }`).
- [x] **Sayfalama & Filtreleme:** Kapsamda (Limit/offset, search debounce, status filter).
- [x] **Timeout & Retry:** Kapsamda (PostgreSQL bağlantı timeout: 5s, sorgu timeout: 10s, exponential backoff reconnect).
- [x] **CORS & Rate Limiting:** Kapsamda (Strict CORS, 100 req/min rate limit).

## 4. Güvenlik
- [x] **Tehdit Modeli:** Kapsamda (Veeam DB'ye yazma engelleme, DB kimlik bilgilerinin sızdırılmaması, SQL Injection önleme).
- [x] **Girdi Doğrulama:** Kapsamda (Zod şemaları ile tüm query params ve payload'ların sınırda doğrulanması).
- [x] **Gizli Bilgi Yönetimi:** Kapsamda (`.env` ile güvenli bağlantı parametreleri, gizli bilgilerin loglanmaması).
- [x] **Güvenlik Başlıkları:** Kapsamda (CSP, HSTS, X-Frame-Options, X-Content-Type-Options).

## 5. Kullanıcı Deneyimi ve Arayüz
- [x] **5 Durum Yönetimi:** Kapsamda (Yükleniyor / Boş / Hata / Kısmi Veri / Başarılı durumları tüm bileşenlerde ele alınır).
- [x] **Wallboard / TV Modu:** Kapsamda (Tek tıkla fullscreen, yüksek kontrast, otomatik kaydırma/döngü, canlı yenileme).
- [x] **Responsive Tasarım:** Kapsamda (Desktop, Tablet, Mobil ve Büyük Ekran TV uyumu).
- [x] **Tema Desteği:** Kapsamda (Dark mode varsayılan, Light mode desteği).
- [x] **Erişilebilirlik (a11y):** Kapsamda (WCAG 2.1 AA kontrast, klavye kısayolları).

## 6. Performans ve Ölçek
- [x] **Önbellekleme (Cache):** Kapsamda (Veeam DB sorgularında 15-30s in-memory TTL önbellek, Veeam DB yükünü %90 azaltır).
- [x] **Bağlantı Havuzu (Connection Pool):** Kapsamda (Max 5-10 bağlantı ile hafif pg pool).
- [x] **Arama & Sayfalama Performansı:** Kapsamda (1000+ VM listesinde sanallaştırılmış liste veya sayfalı yükleme).

## 7. Operasyon ve Gözlemlenebilirlik
- [x] **Yapılandırılmış Log:** Kapsamda (JSON structured logging, Pino / Winston).
- [x] **Health Check:** Kapsamda (`/api/v1/health` endpoint'i ile DB bağlantı durumu, gecikme ve uptime takibi).
- [x] **Dağıtım (Deploy):** Kapsamda (Docker & Docker Compose hazır şablon, Node.js runtime).
- [x] **Runbook:** Kapsamda (`docs/runbook.md` ile bağlantı sorunları ve operasyonel müdahale kılavuzu).

## 8. Uyumluluk ve Hukuk
- [x] **Lisans & Güvenlik:** Kapsamda (Sadece Veeam açık DB şemalarından salt-okunur okuma, proprietary binary modifikasyonu yok).

## 9. Proje Yönetimi
- [x] **Kapsam Dışı Listesi:** Belirlendi.
- [x] **Kabul Kriterleri (AC-1..AC-14):** Ölçülebilir şekilde dokümante edildi.
- [x] **DoD Uyumu:** Belirlendi.
