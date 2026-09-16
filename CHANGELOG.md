# Değişiklik Günlüğü (CHANGELOG)

Bu projedeki tüm önemli değişiklikler bu dosyada belgelenmektedir.
Biçim [Keep a Changelog](https://keepachangelog.com/en/1.0.0/) standardına dayanmakta olup, [SemVer](https://semver.org/spec/v2.0.0.html) sürümleme kurallarına uygundur.

---

## [1.0.0] - 2026-09-16

### Eklendi (Added)
- **Veeam v12 PostgreSQL Read-Only Katmanı (P-1):**
  - `node-postgres` tabanlı havuz yöneticisi (`src/lib/db/client.ts`), max 5 bağlantı ve 5000ms zaman aşımı koruması.
  - `SET SESSION CHARACTERISTICS AS TRANSACTION READ ONLY;` oturum düzeyi koruma.
  - Veeam v12 CTE sorguları (`bjobs`, `bjob_sessions`, `btask_sessions`, `bbackup_objects`, `bbackup_points`, `backup_repositories`).
  - Veritabanı kesintileri için dayanıklı mock veri seti ve otomatik fallback (`src/lib/db/mock-data.ts`).
- **In-Memory Önbellek Motoru (P-1):**
  - `MemoryCache` sınıfı (`src/lib/cache/memory-cache.ts`), 30 saniyelik TTL, otomatik süresi dolan kayıt temizliği ve hit/miss/hitRatio telemetri istatistikleri.
- **RESTful API Rotaları (P-2):**
  - `GET /api/v1/overview`: 24 saatlik KPI özeti, SLA uyumluluğu (%99.0 hedef), saatlik başarı trendi ve son alarmlar.
  - `GET /api/v1/jobs`: Sayfalama (`page`, `limit`), durum filtresi (`success`, `warning`, `failed`, `running`) ve arama destekli iş oturumu listesi.
  - `GET /api/v1/sessions/:id`: Katı UUID doğrulamalı oturum ayrıntıları, görev (task) listesi ve log ayrıştırması.
  - `GET /api/v1/workloads`: Korunan sanal makineler/sunucular, RPO ihlal tespiti (`OK`, `WARNING`, `CRITICAL`) ve platform filtreleme.
  - `GET /api/v1/repositories`: Yedekleme havuzları, toplam/boş kapasite, kullanım yüzdeleri ve doluluk alarmları (`>85%`, `>95%`).
  - `GET /api/v1/health`: Liveness ve readiness sağlık kontrolü, DB gecikmesi ve önbellek metrikleri.
- **Güvenlik ve Kimlik Doğrulama Middleware'i (P-2):**
  - `src/middleware.ts`: IP bazlı 100 req/dakika hız sınırlaması (Rate Limiting) ve `429 Too Many Requests` yanıtı.
  - Wallboard TV ekranları için `X-Display-Token`, URL sorgu parametreleri (`?token=...`, `?display_token=...`) ve `Bearer` token desteği.
  - Yöneticiler için HTTP Basic Authentication (`AUTH_USER`, `AUTH_PASSWORD`).
- **PII & Log Maskeleme Modülü:**
  - `src/lib/sanitizer.ts`: Parola, token, yerel IP blokları (`10.x.x.x`, `192.168.x.x`, `172.16-31.x.x`), Active Directory domain hesapları (`DOMAIN\user`) ve e-postaların otomatik maskelenmesi.
- **Test ve Kalite Altyapısı (P-2):**
  - Vitest test paketi: 7 test dosyası, 60 birim ve API entegrasyon testi (%100 başarı).
  - TypeScript strict tip denetimi ve Zod ortam değişkeni (`src/lib/env.ts`) doğrulaması.
- **Dokümantasyon & DevOps:**
  - Multi-stage Dockerfile ve non-root (`nextjs:nodejs`, UID 1001) `docker-compose.yml` yapılandırması.
  - Kapsamlı operasyon ve sorun giderme kılavuzu (`docs/runbook.md`).
  - Kapsamlı API referans dokümanı (`docs/api.md`).
  - Proje mimari ve kabul kriterleri dokümanları (`docs/mimari.md`, `docs/gereksinimler.md`).

### Güvenlik (Security)
- SQL regex doğrulayıcısı (`validateReadOnlySql`) ile olası `INSERT`, `UPDATE`, `DELETE`, `DROP`, `ALTER`, `TRUNCATE`, `CREATE`, `GRANT`, `REVOKE` komutları sınırda engellendi.
- `VEEAM_DB_SSL_REJECT_UNAUTHORIZED=true` ile TLS sertifika doğrulama güvenliği sağlandı.
- `/api/v1/health` uç noktasındaki iç ağ IP ve port ifşası kaldırıldı.
- Standart güvenlik başlıkları (CSP, HSTS, `X-Frame-Options: DENY`, `X-Content-Type-Options: nosniff`, `Referrer-Policy`) eklendi.
