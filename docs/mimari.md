# Mimari — Veeam 12 Backup Dashboard
Tarih: 2026-09-16   Durum: ONAYLI

## 1. Özet ve Kısıtlar
Bu sistem, 10.10.0.7 sunucusundaki Veeam Backup & Replication 12 PostgreSQL veritabanından yedekleme metriklerini, job/session geçmişini, korunan sanal makineleri (VMs), repository doluluklarını ve hata loglarını toplayıp modern bir web paneli ve TV/NOC wallboard arayüzü ile sunar.

### Kısıtlar
- **Sıfır Yazma Prensibi:** Veeam PostgreSQL veritabanı operasyonel ortamdır. Tüm sorgular salt-okunur (`SET TRANSACTION READ ONLY` / `SELECT`) olmalıdır.
- **Düşük Bağlantı Havuzu:** Veeam DB üzerinde gereksiz bağlantı birikmesini önlemek için max 5 bağlantı havuzu kullanılır.
- **Ağ İzolasyonu:** Yalnızca izin verilen intranet/VPN veya yetkili ağlardan erişilir.

---

## 2. Bileşen Diyagramı ve Sorumluluklar

```mermaid
graph TD
    subgraph "İstemci Katmanı (Browser / NOC Wallboard)"
        UI[Next.js React UI / Tailwind / Lucide]
        WB[Wallboard Tam Ekran Modu]
        Theme[Dark / Light Tema Yöneticisi]
    end

    subgraph "Uygulama Katmanı (Next.js Full-Stack)"
        API[Next.js API Routes / Route Handlers]
        Auth[Yetkilendirme & Rate Limiting]
        Cache[In-Memory TTL Cache 30s]
        Service[Veeam Service Katmanı]
        Repo[Veeam PostgreSQL Repository Katmanı]
    end

    subgraph "Veritabanı Katmanı (Veeam v12 Server)"
        VDB[(Veeam 12 PostgreSQL 10.10.0.7:5432)]
        JobsTable[(bjobs / bjob_sessions)]
        VMsTable[(bobjects / bbackup_points)]
        ReposTable[(backup_repositories)]
    end

    UI --> API
    WB --> API
    API --> Auth
    Auth --> Cache
    Cache --> Service
    Service --> Repo
    Repo -- "Read-Only SELECT" --> VDB
```

### Sorumluluklar
- **Next.js UI & Wallboard:** KPI kartları, trend grafikleri, interaktif tablolar, durum filtreleri, session log drawer'ı ve TV modu render eder.
- **In-Memory Cache (TTL: 30s):** Veeam veritabanına gelen tekrarlı istekleri önler, API yanıt sürelerini <50ms seviyesine çeker.
- **Veeam Repository & Service:** Veeam v12 PostgreSQL şemasına özel optimize SQL sorgularını çalıştırır, ham veriyi normalize edilmiş TypeScript modellerine dönüştürür.
- **Health Check & Connection Manager:** PostgreSQL bağlantı havuzunu ve sunucu erişilebilirliğini denetler.

---

## 3. Veri Modeli ve Veeam v12 PostgreSQL Şeması

Veeam Backup & Replication 12 PostgreSQL veritabanındaki temel varlıklar ve dashboard için okunan alanlar:

### 3.1. Jobs (Yedekleme Görevleri)
- **Kaynak Tablolar:** `bjobs`, `bjob_types`, `bjob_options`
- **Alanlar:**
  - `id` (UUID): Job tekil kimliği
  - `name` (VARCHAR): Görev adı (örn: "Daily Prod VMs Backup", "SQL Logs Copy")
  - `type` (INTEGER / VARCHAR): Görev türü (VMware Backup, Hyper-V, Agent, Backup Copy, Replication)
  - `description` (TEXT): Görev açıklaması
  - `is_active` (BOOLEAN): Aktiflik durumu
  - `schedule_enabled` (BOOLEAN): Zamanlama durumu

### 3.2. Job Sessions (Çalışma Oturumları)
- **Kaynak Tablolar:** `bjob_sessions`, `backup_job_sessions`
- **Alanlar:**
  - `id` (UUID): Session kimliği
  - `job_id` (UUID): İlişkili job ID
  - `creation_time` (TIMESTAMP UTC): Başlangıç zamanı
  - `end_time` (TIMESTAMP UTC): Bitiş zamanı
  - `result` (INTEGER): Sonuç (0: Success, 1: Warning, 2: Failed, -1: In Progress)
  - `state` (INTEGER): Oturum durumu (Stopped, Running, Paused)
  - `total_size_bytes` (BIGINT): Toplam işlenen veri boyutu
  - `data_size_bytes` (BIGINT): Transfer edilen / yedeklenen net boyut
  - `duration_seconds` (INTEGER): Süre
  - `progress_percent` (INTEGER): Canlı ilerleme yüzdesi (varsa)
  - `log_details` (TEXT / XML / JSON): Hata/uyarı log mesajı ve session özeti

### 3.3. Protected Workloads (Yedeklenen VM & Host'lar)
- **Kaynak Tablolar:** `bobjects`, `bbackup_objects`, `bbackup_points`
- **Alanlar:**
  - `id` (UUID): Obje kimliği
  - `name` (VARCHAR): VM veya sunucu adı (örn: `srv-app-01`, `srv-db-02`)
  - `type` (VARCHAR): VirtualMachine, PhysicalMachine, CloudInstance
  - `job_name` (VARCHAR): Yedekleyen ana job
  - `last_backup_time` (TIMESTAMP UTC): Son başarılı yedek zamanı (RPO takibi)
  - `restore_point_count` (INTEGER): Mevcut geri yükleme noktası sayısı
  - `total_size_bytes` (BIGINT): Obje disk boyutu
  - `status` (VARCHAR): `PROTECTED` (<24 saat), `WARNING` (24-48 saat), `CRITICAL` (>48 saat veya yedeksiz)

### 3.4. Backup Repositories (Depolama Alanları)
- **Kaynak Tablolar:** `backup_repositories`, `brepositories`
- **Alanlar:**
  - `id` (UUID): Repository kimliği
  - `name` (VARCHAR): Depolama adı (örn: "Default Backup Repository", "NAS-Immutable-Repo")
  - `path` (VARCHAR): Depolama yolu (örn: `E:\VeeamBackup`, `nfs://storage/backups`)
  - `capacity_bytes` (BIGINT): Toplam kapasite
  - `free_space_bytes` (BIGINT): Kalan boş alan
  - `used_space_bytes` (BIGINT): Kullanılan alan
  - `usage_percent` (FLOAT): Doluluk yüzdesi
  - `is_sobr` (BOOLEAN): Scale-out Backup Repository parçası mı?

### 3.5. Veritabanı Sorgu Kataloğu ve Detaylar
Tüm optimize edilmiş SQL şablonları, PostgreSQL `veeam_readonly` güvenlik scripti, bağlantı havuzu ayarları ve mock veritabanı seed scripti `docs/db-notlari.md` dosyasında belgelenmiştir.

---

## 4. API Sözleşmesi

Tüm uçlar `/api/v1` ön ekiyle başlar ve JSON yanıt döner.

### 4.1. `GET /api/v1/overview`
Genel KPI özetini döner (Son 24 saat, 7 gün, 30 gün).
- **Girdi:** `?range=24h` (24h | 7d | 30d)
- **Çıktı Şeması:**
```json
{
  "summary": {
    "totalJobs": 45,
    "activeJobs": 3,
    "successfulSessions": 42,
    "warningSessions": 2,
    "failedSessions": 1,
    "successRatePercent": 93.3,
    "slaTargetPercent": 99.0,
    "protectedWorkloadsCount": 184,
    "unprotectedWorkloadsCount": 2,
    "totalBackupStorageBytes": 128994848392000,
    "usedBackupStorageBytes": 89443212400000,
    "freeBackupStorageBytes": 39551635992000,
    "storageUsagePercent": 69.3
  },
  "recentAlerts": [
    {
      "id": "sess-uuid-1",
      "jobName": "DB Daily Backup",
      "severity": "ERROR",
      "message": "Error: Guest processing error: VSS writer failed",
      "timestamp": "2026-09-16T14:30:00Z"
    }
  ],
  "hourlyTrend": [
    { "hour": "00:00", "success": 4, "warning": 0, "failed": 0 },
    { "hour": "01:00", "success": 6, "warning": 1, "failed": 0 }
  ]
}
```

### 4.2. `GET /api/v1/jobs`
Tüm job listesini ve son session durumlarını döner.
- **Girdi (Query):** `?status=all|success|warning|failed|running&search=prod&page=1&limit=20`
- **Çıktı Şeması:**
```json
{
  "data": [
    {
      "id": "job-uuid-1",
      "name": "Prod_Core_VMs",
      "type": "VMware Backup",
      "status": "Success",
      "lastRunStart": "2026-09-16T02:00:00Z",
      "lastRunEnd": "2026-09-16T02:45:00Z",
      "durationSeconds": 2700,
      "dataSizeBytes": 450971566080,
      "processedSizeBytes": 1205971566080,
      "avgSpeedBps": 167026500,
      "nextRun": "2026-09-17T02:00:00Z",
      "lastSessionId": "sess-uuid-123"
    }
  ],
  "pagination": { "page": 1, "limit": 20, "total": 45, "totalPages": 3 }
}
```

### 4.3. `GET /api/v1/sessions/:id`
Belirli bir session'ın detaylı log dökümünü ve task loglarını döner.
- **Çıktı Şeması:**
```json
{
  "id": "sess-uuid-123",
  "jobId": "job-uuid-1",
  "jobName": "Prod_Core_VMs",
  "result": "Warning",
  "startTime": "2026-09-16T02:00:00Z",
  "endTime": "2026-09-16T02:45:00Z",
  "durationSeconds": 2700,
  "totalObjects": 12,
  "successfulObjects": 11,
  "warningObjects": 1,
  "failedObjects": 0,
  "log": "Job finished with warning. VM 'srv-app-03' truncate logs warning.",
  "taskSessions": [
    {
      "objectName": "srv-app-03",
      "status": "Warning",
      "durationSeconds": 340,
      "transferSizeBytes": 42949672960,
      "details": "VSS warning: Transaction log truncation was skipped."
    }
  ]
}
```

### 4.4. `GET /api/v1/vms` (Protected Workloads)
Korunan sanal makineler ve son RPO durumları.
- **Girdi:** `?rpoViolation=true|false&search=srv&page=1&limit=50`
- **Çıktı:** List of protected objects, last backup date, restore point count, RPO status (OK, WARNING, SLA_BREACH).

### 4.5. `GET /api/v1/repositories`
Backup Repository doluluk ve kapasite metrikleri.
- **Çıktı:** Array of repositories with capacity, used, free, usage percent, health status.

### 4.6. `GET /api/v1/health`
Sistem sağlık kontrolü ve Veeam DB latency.
- **Çıktı:** `{ "status": "UP", "dbConnected": true, "dbLatencyMs": 8, "uptimeSeconds": 14200, "cacheHitRatio": 0.88 }`

---

## 5. Güvenlik Tasarımı

1. **DB Rolü ve Read-Only Veritabanı Oturumu:**
   - PostgreSQL üzerinde kullanıcı yalnızca `SELECT` yetkisiyle tanımlanır:
     ```sql
     CREATE USER veeam_readonly WITH PASSWORD 'GucluSifre123!';
     GRANT CONNECT ON DATABASE "VeeamBackup" TO veeam_readonly;
     GRANT USAGE ON SCHEMA public TO veeam_readonly;
     GRANT SELECT ON ALL TABLES IN SCHEMA public TO veeam_readonly;
     ```
   - Uygulama PostgreSQL bağlantısını açtığında otomatik `SET SESSION CHARACTERISTICS AS TRANSACTION READ ONLY;` komutu uygular.
   - Hiçbir `INSERT / UPDATE / DELETE / DROP / ALTER` çalıştırılamaz.
2. **SQL Injection Koruması:**
   - Ham string birleştirme (`"SELECT ... WHERE id = '" + id + "'`) kesinlikle yasaktır.
   - Tüm sorgular `$1, $2, ...` parametrik binding ile node-postgres (`pg`) üzerinden çalıştırılır.
3. **Log Sanitization & Maskeleme:**
   - Session loglarındaki hassas bilgiler (domain kullanıcı adları, iç IP'ler, token'lar) istemciye dönmeden önce regex filtresi ile maskelenir.
4. **Hata Mesajı İzolasyonu:**
   - API yanıtlarında ham veritabanı hata mesajları (stack trace, DB sürümü vb.) dışarı verilmez; genel hata mesajı dönülür, detaylı hata yalnızca sunucu loguna (Pino/Winston) yazılır.
5. **Kimlik ve Çevre Değişkenleri:**
   - `.env` dosyasında `VEEAM_DB_HOST`, `VEEAM_DB_PORT`, `VEEAM_DB_NAME`, `VEEAM_DB_USER`, `VEEAM_DB_PASSWORD`, `VEEAM_DB_SSL` saklanır.
   - `env.ts` dosyasında Zod ile tip ve format doğrulaması yapılır, hatalı veya eksik env durumunda uygulama güvenli şekilde başlama aşamasında durdurulur.
6. **Güvenlik Başlıkları & Rate Limiting:**
   - Next.js `middleware.ts` veya `next.config.js` üzerinden `X-Frame-Options`, `Content-Security-Policy`, `X-Content-Type-Options: nosniff`, `Referrer-Policy: strict-origin-when-cross-origin` tanımlanır.
   - Intranet DoS / aşırı yük koruması için IP bazlı 100 req/min rate limit uygulanır.

---

## 6. Dosya ve Klasör Planı

```
/Users/mennan/Projeler/VEEAM/
├── docs/
│   ├── gereksinimler.md
│   ├── mimari.md
│   ├── tasarim-kontrol.md
│   ├── runbook.md
│   └── adr/
│       └── 0001-stack-and-architecture.md
├── src/
│   ├── app/
│   │   ├── layout.tsx              # Root Layout, ThemeProvider, ToastProvider
│   │   ├── page.tsx                # Ana Dashboard (KPI, Durum Özeti, Trendler)
│   │   ├── jobs/
│   │   │   └── page.tsx            # Yedekleme Görevleri Listesi ve Filtreleme
│   │   ├── workloads/
│   │   │   └── page.tsx            # Korunan VM / Sunucu Listesi (RPO Takibi)
│   │   ├── repositories/
│   │   │   └── page.tsx            # Depolama Alanları & Doluluk Grafikleri
│   │   ├── wallboard/
│   │   │   └── page.tsx            # TV / NOC Tam Ekran Canlı İzleme Modu
│   │   ├── settings/
│   │   │   └── page.tsx            # Yenileme Sıklığı, SLA Hedefleri & DB Durumu
│   │   └── api/
│   │       └── v1/
│   │           ├── overview/route.ts
│   │           ├── jobs/route.ts
│   │           ├── sessions/[id]/route.ts
│   │           ├── workloads/route.ts
│   │           ├── repositories/route.ts
│   │           └── health/route.ts
│   ├── components/
│   │   ├── layout/
│   │   │   ├── Sidebar.tsx
│   │   │   ├── Header.tsx
│   │   │   └── WallboardHeader.tsx
│   │   ├── dashboard/
│   │   │   ├── KpiCard.tsx
│   │   │   ├── StatusPieChart.tsx
│   │   │   ├── BackupTrendChart.tsx
│   │   │   ├── StorageOverviewCard.tsx
│   │   │   └── RecentAlertsList.tsx
│   │   ├── jobs/
│   │   │   ├── JobTable.tsx
│   │   │   ├── JobStatusBadge.tsx
│   │   │   └── SessionDetailDrawer.tsx
│   │   ├── workloads/
│   │   │   └── WorkloadTable.tsx
│   │   ├── repositories/
│   │   │   └── RepositoryGrid.tsx
│   │   └── ui/                     # Temel UI bileşenleri (Button, Card, Modal, Input, Badge vb.)
│   ├── lib/
│   │   ├── db/
│   │   │   ├── client.ts           # pg Pool bağlantı yöneticisi
│   │   │   ├── veeam-queries.ts    # Optimize edilmiş Veeam v12 SQL sorguları
│   │   │   └── mock-data.ts        # Geliştirme / test / fallback mock veri seti
│   │   ├── cache/
│   │   │   └── memory-cache.ts     # In-memory TTL cache motoru
│   │   ├── env.ts                  # Zod tabanlı .env doğrulayıcı
│   │   └── utils.ts                # Formatlayıcılar (bytes, duration, date, SLA)
│   └── types/
│       └── veeam.ts                # TypeScript tip tanımları (Job, Session, VM, Repo, KPI)
├── public/
├── tests/
│   ├── unit/
│   │   ├── calculations.test.ts
│   │   ├── cache.test.ts
│   │   └── queries.test.ts
│   └── api/
│       └── endpoints.test.ts
├── Dockerfile
├── docker-compose.yml
├── package.json
├── tsconfig.json
├── tailwind.config.ts
└── README.md
```

---

## 7. Performans ve Ölçek Kararları
- **In-Memory TTL Cache (30s):** Veeam DB sorguları 30 saniye süreyle RAM'de tutulur. Aynı anda 50 kullanıcı veya 10 wallboard ekranı dashboard'u açsa bile Veeam DB'ye 30 saniyede yalnızca 1 sorgu gider.
- **Smart Query Fallback:** Veritabanına ulaşılamadığı veya bağlantı kesildiği durumlarda kullanıcıya kesinti bildiren açık durum ekranı gösterilir.
- **Debounced Search:** Arama kutularında 300ms debounce uygulanarak gereksiz API çağrıları engellenir.

---

## 8. Operasyon ve Yapılandırma

### Çevre Değişkenleri (`.env.example`)
```env
# Veeam v12 PostgreSQL Bağlantı Bilgileri
VEEAM_DB_HOST=10.10.0.7
VEEAM_DB_PORT=5432
VEEAM_DB_NAME=VeeamBackup
VEEAM_DB_USER=veeam_readonly
VEEAM_DB_PASSWORD=SecurePassword123!
VEEAM_DB_SSL=false

# Uygulama Ayarları
PORT=3000
NODE_ENV=production
CACHE_TTL_SECONDS=30
AUTO_REFRESH_DEFAULT_SECONDS=30
SLA_TARGET_PERCENT=99.0
```

### Docker & Dağıtım
Tek komutla ayağa kaldırma:
```bash
docker compose up -d --build
```

---

## 9. Test Stratejisi
- **Birim Testler (Vitest):**
  - KPI hesaplama fonksiyonları (AC-1, AC-2)
  - Byte / Süre formatlayıcıları (AC-3, AC-6)
  - RPO ihlal tespit algoritması (AC-5)
  - In-memory cache TTL ve invalidation testleri
- **API & Entegrasyon Testleri:**
  - `/api/v1/overview`, `/jobs`, `/workloads`, `/repositories`, `/health` yanıt şeması ve Zod validasyonu (AC-12)
  - Read-only sorgu doğrulama testi (AC-8)

---

## 10. Görev Paketleri ve Atama

| Paket | İçerik | Atanan Ajan | Bağımlılık | Paralel Yapılabilir mi? |
|---|---|---|---|---|
| **P-1: DB & Service Katmanı** | `src/lib/db/`, `veeam-queries.ts`, `memory-cache.ts`, `env.ts`, tipler | `dba` + `backend-dev` | Yok | Evet |
| **P-2: API Rotaları & Testler** | `/api/v1/*` endpointleri, Zod şemaları, error handling, Vitest | `backend-dev` | P-1 | P-3 ile paralel |
| **P-3: UI Bileşenleri & Sayfalar** | Next.js sayfaları, Layout, KPI kartları, Tablolar, Wallboard, Dark mode | `frontend-dev` | P-1 (Tipler) | P-2 ile paralel |
| **P-4: DevOps & Dokümantasyon** | Dockerfile, docker-compose.yml, README, runbook.md | `devops` + `teknik-yazar` | P-2, P-3 | P-2/P-3 bitince |

---

## 11. Kabul Kriterleri Eşlemesi

| AC No | Başlık / Kriter | Mimari Karşılığı / Bileşen |
|---|---|---|
| **AC-1** | Son 24 saatlik KPI sayıları | `/api/v1/overview` + `KpiCard.tsx` + `veeam-queries.ts` |
| **AC-2** | Başarı oranı % ve SLA karşılaştırması | `src/lib/utils.ts (calculateSuccessRate)` + `StatusPieChart.tsx` |
| **AC-3** | Job listesi tablosu ve filtreleme | `/api/v1/jobs` + `JobTable.tsx` + `JobStatusBadge.tsx` |
| **AC-4** | Hatalı session log modal/drawer | `/api/v1/sessions/:id` + `SessionDetailDrawer.tsx` |
| **AC-5** | Korunan VM listesi & 24h RPO alarmı | `/api/v1/workloads` + `WorkloadTable.tsx` |
| **AC-6** | Repository kapasite barı (%85 turuncu, %95 kırmızı) | `/api/v1/repositories` + `RepositoryGrid.tsx` |
| **AC-7** | 30s/60s otomatik yenileme & manuel buton | `Header.tsx` + SWR/React Query auto-refresh hook |
| **AC-8** | %100 Read-Only SQL sorguları | `client.ts` (`READ ONLY` transaction) + `veeam-queries.ts` |
| **AC-9** | DB bağlantı hatası & graceful recovery | `ErrorState.tsx` + `/api/v1/health` |
| **AC-10**| Dark / Light tema desteği | `next-themes` + Tailwind CSS tokens |
| **AC-11**| Sayfalama & <300ms debounce arama | `Pagination.tsx` + `useDebounce` hook |
| **AC-12**| API yanıt süresi < 500ms | In-Memory Cache (TTL: 30s) + indeksli SQL |
| **AC-13**| Güvenli .env konfigürasyonu | `src/lib/env.ts` (Zod validation) |
| **AC-14**| Wallboard tam ekran TV modu | `src/app/wallboard/page.tsx` + `WallboardHeader.tsx` |

---

## 12. Açık Kararlar ve Gelecek Fazlar
- **Faz 2:** Veeam REST API (v12 ile gelen) entegrasyon seçeneği (Direct DB sorgularına alternatif/tamamlayıcı mod olarak).
- **Faz 3:** E-posta veya Webhook (Telegram / Slack / MS Teams / Discord) üzerinden başarısız job bildirimleri.
- **Faz 4:** Çoklu Veeam Backup sunucusu merkezi izleme desteği.
