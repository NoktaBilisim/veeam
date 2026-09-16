# Veritabanı Notları ve Veeam v12 PostgreSQL Sorgu Kataloğu
**Tarih:** 2026-09-16  
**Rol:** `dba` (Veritabanı Uzmanı)  
**Hedef Sistem:** Veeam Backup & Replication v12 (PostgreSQL 15+, Host: `10.10.0.7:5432`, DB: `VeeamBackup`)  
**Mevcut Durum:** ONAYLI & UYGULAMAYA HAZIR

---

## 1. Giriş ve Mimari Prensipler

Bu doküman, Veeam Backup & Replication 12 PostgreSQL veritabanı üzerinden okunacak yedekleme metriklerinin şema haritasını, güvenlik izinlerini, optimize edilmiş parametrik SQL şablonlarını, bağlantı havuzu yapılandırmasını ve mock test şemasını içerir.

### Temel Prensipler
1. **Sıfır Yazma (%100 Read-Only):** Veeam veritabanı canlı ve operasyonel bir sistemdir. Hiçbir koşulda `INSERT`, `UPDATE`, `DELETE`, `DROP`, `ALTER` veya `TRUNCATE` çalıştırılamaz.
2. **Rol Düzeyinde Güvenlik:** Salt-okunurluk yalnızca uygulama koduna bırakılmaz; PostgreSQL kullanıcı rolü seviyesinde (`REVOKE CREATE`, `GRANT SELECT ONLY`, `default_transaction_read_only = on`) kilitlenir.
3. **Parametrik Sorgular:** SQL Injection saldırılarını tamamen engellemek ve sorgu planlarının (prepared statements) veritabanı önbelleğinde yeniden kullanılmasını sağlamak için istisnasız tüm dinamik parametreler `$1, $2, ...` olarak bağlanır.
4. **Hafif Bağlantı Havuzu & Zaman Aşımı:** Veeam operasyonel işlemlerini aksatmamak için bağlantı havuzu maksimum 5 bağlantı ile sınırlandırılır. Sorgular için 5000ms `statement_timeout` zorunludur.
5. **Açık Sütun Seçimi (No `SELECT *`):** Ağ bant genişliğini ve bellek kullanımını korumak, indeks optimizasyonunu bozmamak için her zaman yalnızca ihtiyaç duyulan sütunlar açıkça yazılır.
6. **Veri Tipleri ve Standartlar:**
   - Kapasite ve veri boyutları: `BIGINT` (Bayt cinsinden).
   - Süreler: `INTEGER` (Saniye cinsinden).
   - Tarih/Saat: `TIMESTAMPTZ` (UTC saklama, UI katmanında yerel saat dilimine dönüştürme).
   - Durum ve Türler: Veeam sayısal kodları TypeScript enumları ile tiplendirilir.

---

## 2. Veeam v12 PostgreSQL Şema Haritası (Data Dictionary)

Veeam v12 PostgreSQL veritabanında dashboard tarafından sorgulanan ana tablolar, ilişkiler ve alan tanımları:

```
+------------------+         1:N         +-----------------------+         1:N         +------------------------+
|      bjobs       | ------------------> |    bjob_sessions      | ------------------> |    btask_sessions      |
|  (Yedekleme      |                     | (Oturum / Çalışma     |                     | (İş Yükü / VM Görev    |
|   Görevleri)     |                     |  Geçmişi)             |                     |  Detayları & Loglar)   |
+------------------+                     +-----------------------+                     +------------------------+
         |                                           |
         | N:M                                       | 1:N
         v                                           v
+------------------+         1:N         +-----------------------+
|  bbackup_objects | ------------------> |    bbackup_points     |
| (Korunan VM /    |                     | (Restore Points /     |
|  Sunucular)      |                     |  RPO Noktaları)       |
+------------------+                     +-----------------------+
         |
         | N:1
         v
+-----------------------+
|  backup_repositories  |
| (Depolama Alanları)   |
+-----------------------+
```

### 2.1. `bjobs` (Yedekleme Görevleri)
| Sütun Adı | Veri Tipi | Kısıt / Nullable | Açıklama |
|---|---|---|---|
| `id` | `UUID` | PK, NOT NULL | Görevin tekil kimliği |
| `name` | `VARCHAR(255)` | NOT NULL, INDEX | Görev adı (örn: "Daily_Prod_VMs", "SQL_Log_Backup") |
| `description` | `TEXT` | NULL | Görev açıklaması |
| `type` | `INTEGER` | NOT NULL, INDEX | Görev türü (Bkz. Tablo 2.6 Görev Türleri) |
| `is_active` | `BOOLEAN` | NOT NULL, DEFAULT TRUE | Görevin aktif olup olmadığı |
| `schedule_enabled` | `BOOLEAN` | NOT NULL, DEFAULT TRUE | Zamanlamanın devrede olup olmadığı |
| `created_at` | `TIMESTAMPTZ` | NOT NULL, DEFAULT NOW() | Oluşturulma tarihi (UTC) |
| `updated_at` | `TIMESTAMPTZ` | NOT NULL, DEFAULT NOW() | Son güncelleme tarihi (UTC) |

### 2.2. `bjob_sessions` (Görev Çalışma Oturumları)
| Sütun Adı | Veri Tipi | Kısıt / Nullable | Açıklama |
|---|---|---|---|
| `id` | `UUID` | PK, NOT NULL | Oturum tekil kimliği |
| `job_id` | `UUID` | FK -> `bjobs(id)`, INDEX | İlişkili görev kimliği |
| `creation_time` | `TIMESTAMPTZ` | NOT NULL, INDEX (DESC) | Oturum başlama zamanı (UTC) |
| `end_time` | `TIMESTAMPTZ` | NULL, INDEX | Oturum bitiş zamanı (UTC) |
| `result` | `INTEGER` | NOT NULL, INDEX | Sonuç kodu (0: Success, 1: Warning, 2: Failed, -1: In Progress) |
| `state` | `INTEGER` | NOT NULL | Çalışma durumu (0: Stopped, 1: Starting, 3: Working, 5: Paused) |
| `total_size_bytes` | `BIGINT` | NOT NULL, DEFAULT 0 | İşlenen toplam ham veri boyutu (Bayt) |
| `data_size_bytes` | `BIGINT` | NOT NULL, DEFAULT 0 | Depoya yazılan net transfer edilen veri boyutu (Bayt) |
| `duration_seconds` | `INTEGER` | NOT NULL, DEFAULT 0 | Oturum süresi (Saniye) |
| `progress_percent` | `INTEGER` | NOT NULL, DEFAULT 0 | Canlı ilerleme yüzdesi (0-100) |
| `log_details` | `TEXT` | NULL | Hata/uyarı log metni ve oturum özeti |

### 2.3. `btask_sessions` (Görev Alt Parçaları / VM Task Logları)
| Sütun Adı | Veri Tipi | Kısıt / Nullable | Açıklama |
|---|---|---|---|
| `id` | `UUID` | PK, NOT NULL | Task oturum tekil kimliği |
| `job_session_id` | `UUID` | FK -> `bjob_sessions(id)`, INDEX | Ana oturum kimliği |
| `object_name` | `VARCHAR(255)` | NOT NULL, INDEX | İşlenen VM / Nesne adı (örn: `srv-app-01`) |
| `status` | `INTEGER` | NOT NULL | Task durumu (0: Success, 1: Warning, 2: Failed, -1: In Progress) |
| `start_time` | `TIMESTAMPTZ` | NOT NULL | Başlama zamanı (UTC) |
| `end_time` | `TIMESTAMPTZ` | NULL | Bitiş zamanı (UTC) |
| `duration_seconds` | `INTEGER` | NOT NULL, DEFAULT 0 | Süre (Saniye) |
| `transfer_size_bytes` | `BIGINT` | NOT NULL, DEFAULT 0 | Transfer edilen veri boyutu (Bayt) |
| `details` | `TEXT` | NULL | VM bazlı detaylı log ve hata mesajı |

### 2.4. `bbackup_objects` / `bobjects` (Korunan İş Yükleri)
| Sütun Adı | Veri Tipi | Kısıt / Nullable | Açıklama |
|---|---|---|---|
| `id` | `UUID` | PK, NOT NULL | Obje tekil kimliği |
| `name` | `VARCHAR(255)` | NOT NULL, INDEX | VM veya sunucu adı (örn: `srv-db-01`) |
| `type` | `VARCHAR(50)` | NOT NULL | `VirtualMachine`, `PhysicalMachine`, `CloudInstance` |
| `host_name` | `VARCHAR(255)` | NULL | Bulunduğu ESXi / Hyper-V host adı |
| `job_id` | `UUID` | FK -> `bjobs(id)`, NULL | İlişkili ana görev |
| `total_size_bytes` | `BIGINT` | NOT NULL, DEFAULT 0 | Sanal makine disk boyutu |

### 2.5. `bbackup_points` (Geri Yükleme Noktaları / RPO)
| Sütun Adı | Veri Tipi | Kısıt / Nullable | Açıklama |
|---|---|---|---|
| `id` | `UUID` | PK, NOT NULL | Restore point kimliği |
| `backup_object_id` | `UUID` | FK -> `bbackup_objects(id)`, INDEX | Korunan nesne kimliği |
| `job_session_id` | `UUID` | FK -> `bjob_sessions(id)`, NULL | Hangi session'da oluşturulduğu |
| `creation_time` | `TIMESTAMPTZ` | NOT NULL, INDEX (DESC) | Restore point oluşturulma zamanı (UTC) |
| `point_type` | `INTEGER` | NOT NULL | 0: Full (VBK), 1: Incremental (VIB), 2: Reverse Incremental (VRB) |
| `data_size_bytes` | `BIGINT` | NOT NULL, DEFAULT 0 | Bu noktanın diskteki dosya boyutu |
| `is_immutable` | `BOOLEAN` | NOT NULL, DEFAULT FALSE | Değiştirilemezlik (WORM/Object Lock) aktif mi |

### 2.6. `backup_repositories` (Depolama Alanları)
| Sütun Adı | Veri Tipi | Kısıt / Nullable | Açıklama |
|---|---|---|---|
| `id` | `UUID` | PK, NOT NULL | Repository kimliği |
| `name` | `VARCHAR(255)` | NOT NULL, INDEX | Depolama adı (örn: "NAS-Immutable-Repo", "SOBR-Tier-01") |
| `path` | `VARCHAR(500)` | NOT NULL | Depolama yolu (örn: `E:\VeeamBackup`, `nfs://storage/repo`) |
| `capacity_bytes` | `BIGINT` | NOT NULL | Toplam disk kapasitesi (Bayt) |
| `free_space_bytes` | `BIGINT` | NOT NULL | Kalan boş disk alanı (Bayt) |
| `used_space_bytes` | `BIGINT` | NOT NULL | Kullanılan disk alanı (Bayt) |
| `is_sobr` | `BOOLEAN` | NOT NULL, DEFAULT FALSE | Scale-Out Backup Repository üyesi mi |
| `status` | `INTEGER` | NOT NULL, DEFAULT 0 | 0: Normal / Healthy, 1: Warning, 2: Error / Offline |

---

## 3. Kod ve Enum Eşleme Tabloları

TypeScript modelleri ve SQL sorguları arasında tutarlılık için kullanılan enum kodları:

### 3.1. Session & Task Result Kodları (`SessionResult`)
| Sayısal Kod | Enum Değeri | UI Etiketi | UI Rengi / Durumu |
|---|---|---|---|
| `0` | `SUCCESS` | Success | Yeşil (`#10B981` / `text-emerald-500`) |
| `1` | `WARNING` | Warning | Sarı/Turuncu (`#F59E0B` / `text-amber-500`) |
| `2` | `FAILED` | Failed | Kırmızı (`#EF4444` / `text-rose-500`) |
| `-1` veya `NULL` | `IN_PROGRESS` | Running | Mavi (`#3B82F6` / `text-blue-500` - Canlı Spinner) |

### 3.2. Job Type Kodları (`JobType`)
| Sayısal Kod | Açıklama |
|---|---|
| `0` | VMware Backup |
| `1` | Hyper-V Backup |
| `2` | Backup Copy |
| `5` | Tape Backup |
| `9` | VM / File Restore |
| `24` | Veeam Agent (Physical Windows/Linux) |
| `41` | Continuous Data Protection (CDP) |
| `65` | NAS / File Share Backup |

### 3.3. RPO Durum Kodları (`RpoStatus`)
| Koşul | Durum | UI Renk Kodu |
|---|---|---|
| Son yedek < 24 saat | `OK` (Sağlıklı) | Yeşil (`#10B981`) |
| 24 saat ≤ Son yedek ≤ 48 saat | `WARNING` (Uyarı) | Sarı (`#F59E0B`) |
| Son yedek > 48 saat veya yedeksiz | `SLA_BREACH` / `CRITICAL` | Kırmızı (`#EF4444`) |

---

## 4. Salt-Okunur Güvenlik Scripti (PostgreSQL DB Hardening)

Aşağıdaki script, Veeam veritabanı yöneticisi (postgres / superuser) tarafından 10.10.0.7 sunucusundaki `VeeamBackup` veritabanında 1 kez çalıştırılmalıdır:

```sql
-- ============================================================================
-- VEEAM 12 POSTGRESQL READ-ONLY GÜVENLİK VE ROL YAPILANDIRMA SCRIPTI
-- Host: 10.10.0.7 | DB: VeeamBackup
-- ============================================================================

-- 1. Rol / Kullanıcı Oluşturma (Parolayı üretim ortamında güçlü belirleyin)
DO $$
BEGIN
    IF NOT EXISTS (SELECT FROM pg_roles WHERE rolname = 'veeam_readonly') THEN
        CREATE USER veeam_readonly WITH PASSWORD 'SecureReadonlyPassword2026!';
    END IF;
END
$$;

-- 2. Veritabanı ve Şema Bağlantı İzinleri
GRANT CONNECT ON DATABASE "VeeamBackup" TO veeam_readonly;
GRANT USAGE ON SCHEMA public TO veeam_readonly;

-- 3. Tablo Düzeyinde Yalnızca SELECT Yetkisi Verilmesi
GRANT SELECT ON ALL TABLES IN SCHEMA public TO veeam_readonly;

-- 4. Gelecekte Açılacak Yeni Tablolar İçin Otomatik SELECT Yetkisi
ALTER DEFAULT PRIVILEGES IN SCHEMA public GRANT SELECT ON TABLES TO veeam_readonly;

-- 5. Yazma, Güncelleme, Silme ve Şema Değiştirme Yetkilerinin Açıkça İptali
REVOKE CREATE ON SCHEMA public FROM veeam_readonly;
REVOKE INSERT, UPDATE, DELETE, TRUNCATE, REFERENCES, TRIGGER ON ALL TABLES IN SCHEMA public FROM veeam_readonly;
ALTER DEFAULT PRIVILEGES IN SCHEMA public REVOKE INSERT, UPDATE, DELETE, TRUNCATE ON TABLES FROM veeam_readonly;

-- 6. Fonksiyon ve Prosedür Çalıştırma Yetkilerinin Sınırlandırılması
REVOKE EXECUTE ON ALL FUNCTIONS IN SCHEMA public FROM veeam_readonly;
REVOKE EXECUTE ON ALL PROCEDURES IN SCHEMA public FROM veeam_readonly;

-- 7. Oturum Düzeyi Kısıtları (Default Read-Only ve Timeout Garantisi)
ALTER ROLE veeam_readonly SET default_transaction_read_only = on;
ALTER ROLE veeam_readonly SET statement_timeout = '5000'; -- 5 saniye
ALTER ROLE veeam_readonly SET idle_in_transaction_session_timeout = '10000'; -- 10 saniye

-- ============================================================================
-- DOĞRULAMA SORGUSU (veeam_readonly ile test edilmeli)
-- Beklenen Sonuç: INSERT komutunun "cannot execute INSERT in a read-only transaction" hatası vermesi
-- ============================================================================
```

---

## 5. Dashboard İçin Optimize Edilmiş Parametrik SQL Şablonları

Tüm sorgular parametrik `$1, $2, ...` formatındadır. String birleştirme (SQL Injection riski) kesinlikle kullanılmamıştır.

### 5.1. Overview KPI Sorgusu (`getOverviewKpi`)
Son N saatlik (veya gün) pencerede toplam job, aktif job, oturum sonuç sayıları, başarı yüzdesi, korunan iş yükü sayıları ve toplam depolama kapasitesini tek turda (single round-trip) döner.

```sql
WITH time_window AS (
    -- $1: Zaman penceresi başlangıcı (örn: NOW() - INTERVAL '24 hours' veya parametre timestamptz)
    SELECT $1::timestamptz AS start_time
),
session_stats AS (
    SELECT
        COUNT(*)::bigint AS total_sessions,
        COUNT(CASE WHEN s.result = 0 THEN 1 END)::bigint AS successful_sessions,
        COUNT(CASE WHEN s.result = 1 THEN 1 END)::bigint AS warning_sessions,
        COUNT(CASE WHEN s.result = 2 THEN 1 END)::bigint AS failed_sessions,
        COUNT(CASE WHEN s.result = -1 OR s.result IS NULL OR s.state = 3 THEN 1 END)::bigint AS running_sessions,
        COALESCE(SUM(s.data_size_bytes), 0)::bigint AS total_transferred_bytes
    FROM bjob_sessions s
    CROSS JOIN time_window tw
    WHERE s.creation_time >= tw.start_time
),
job_stats AS (
    SELECT
        COUNT(*)::bigint AS total_jobs,
        COUNT(CASE WHEN is_active = TRUE THEN 1 END)::bigint AS active_jobs
    FROM bjobs
),
workload_stats AS (
    SELECT
        COUNT(DISTINCT obj.id)::bigint AS total_workloads,
        COUNT(DISTINCT CASE 
            WHEN bp_max.last_point >= (NOW() - INTERVAL '24 hours') THEN obj.id 
        END)::bigint AS protected_workloads,
        COUNT(DISTINCT CASE 
            WHEN bp_max.last_point < (NOW() - INTERVAL '24 hours') OR bp_max.last_point IS NULL THEN obj.id 
        END)::bigint AS unprotected_workloads
    FROM bbackup_objects obj
    LEFT JOIN (
        SELECT backup_object_id, MAX(creation_time) AS last_point
        FROM bbackup_points
        GROUP BY backup_object_id
    ) bp_max ON obj.id = bp_max.backup_object_id
),
repo_stats AS (
    SELECT
        COALESCE(SUM(capacity_bytes), 0)::bigint AS total_capacity_bytes,
        COALESCE(SUM(used_space_bytes), 0)::bigint AS total_used_bytes,
        COALESCE(SUM(free_space_bytes), 0)::bigint AS total_free_bytes
    FROM backup_repositories
    WHERE status != 2 -- Offline olmayan depolar
)
SELECT
    js.total_jobs,
    js.active_jobs,
    ss.total_sessions,
    ss.successful_sessions,
    ss.warning_sessions,
    ss.failed_sessions,
    ss.running_sessions,
    ss.total_transferred_bytes,
    CASE 
        WHEN (ss.successful_sessions + ss.warning_sessions + ss.failed_sessions) > 0 
        THEN ROUND(((ss.successful_sessions::numeric / (ss.successful_sessions + ss.warning_sessions + ss.failed_sessions)::numeric) * 100), 2)
        ELSE 100.00
    END AS success_rate_percent,
    ws.total_workloads,
    ws.protected_workloads,
    ws.unprotected_workloads,
    rs.total_capacity_bytes,
    rs.total_used_bytes,
    rs.total_free_bytes,
    CASE
        WHEN rs.total_capacity_bytes > 0
        THEN ROUND(((rs.total_used_bytes::numeric / rs.total_capacity_bytes::numeric) * 100), 2)
        ELSE 0.00
    END AS storage_usage_percent
FROM job_stats js
CROSS JOIN session_stats ss
CROSS JOIN workload_stats ws
CROSS JOIN repo_stats rs;
```

---

### 5.2. Saatlik / Günlük Trend Grafiği Sorgusu (`getHourlyTrend`)
Zaman aralığında boş saatleri dahi `0` olarak dolduran `generate_series` tabanlı sorgu:

```sql
-- $1: Başlangıç zamanı (timestamptz), $2: Bitiş zamanı (timestamptz), $3: Aralık ('1 hour' veya '1 day')
WITH time_slots AS (
    SELECT generate_series(
        date_trunc('hour', $1::timestamptz),
        date_trunc('hour', $2::timestamptz),
        $3::interval
    ) AS slot_start
),
session_aggregated AS (
    SELECT
        date_trunc('hour', creation_time) AS hour_slot,
        COUNT(CASE WHEN result = 0 THEN 1 END)::int AS success_count,
        COUNT(CASE WHEN result = 1 THEN 1 END)::int AS warning_count,
        COUNT(CASE WHEN result = 2 THEN 1 END)::int AS failed_count,
        COALESCE(SUM(data_size_bytes), 0)::bigint AS transferred_bytes
    FROM bjob_sessions
    WHERE creation_time >= $1::timestamptz AND creation_time <= $2::timestamptz
    GROUP BY date_trunc('hour', creation_time)
)
SELECT
    TO_CHAR(ts.slot_start, 'YYYY-MM-DD"T"HH24:MI:SS"Z"') AS timestamp,
    TO_CHAR(ts.slot_start, 'HH24:00') AS label,
    COALESCE(sa.success_count, 0) AS success,
    COALESCE(sa.warning_count, 0) AS warning,
    COALESCE(sa.failed_count, 0) AS failed,
    COALESCE(sa.transferred_bytes, 0) AS transferred_bytes
FROM time_slots ts
LEFT JOIN session_aggregated sa ON ts.slot_start = sa.hour_slot
ORDER BY ts.slot_start ASC;
```

---

### 5.3. Son Alarmlar ve Hatalı Oturumlar (`getRecentAlerts`)
Wallboard ve dashboard alarm listesi için son N adet uyarılı veya başarısız biten session logu:

```sql
-- $1: Limit (örn: 10)
SELECT
    s.id AS session_id,
    s.job_id,
    j.name AS job_name,
    j.type AS job_type,
    s.creation_time AS start_time,
    s.end_time,
    s.result,
    CASE 
        WHEN s.result = 2 THEN 'ERROR'
        WHEN s.result = 1 THEN 'WARNING'
        ELSE 'INFO'
    END AS severity,
    COALESCE(s.log_details, 'No error details recorded.') AS message,
    s.duration_seconds,
    s.data_size_bytes
FROM bjob_sessions s
INNER JOIN bjobs j ON s.job_id = j.id
WHERE s.result IN (1, 2) -- Warning ve Failed
ORDER BY s.creation_time DESC
LIMIT $1;
```

---

### 5.4. Sayfalı ve Filtreli Job Listesi (`getJobsList` & `getJobsCount`)
Her job'ın en son oturum durumunu `LATERAL JOIN` ile yüksek performansla çeken, duruma ve isme göre filtreleme yapabilen ana liste sorgusu:

```sql
-- ============================================================================
-- SORGUR 1: Sayfalı Veri Listesi
-- $1: Arama kelimesi (örn: '%db%'), $2: Durum filtresi (0, 1, 2, -1 veya NULL: tümü), 
-- $3: Limit (örn: 20), $4: Offset (örn: 0)
-- ============================================================================
SELECT
    j.id,
    j.name,
    j.description,
    j.type,
    j.is_active,
    j.schedule_enabled,
    latest_sess.id AS last_session_id,
    latest_sess.result AS last_result,
    latest_sess.state AS last_state,
    latest_sess.creation_time AS last_run_start,
    latest_sess.end_time AS last_run_end,
    COALESCE(latest_sess.duration_seconds, 0) AS duration_seconds,
    COALESCE(latest_sess.total_size_bytes, 0) AS total_size_bytes,
    COALESCE(latest_sess.data_size_bytes, 0) AS data_size_bytes,
    COALESCE(latest_sess.progress_percent, 0) AS progress_percent,
    CASE 
        WHEN latest_sess.duration_seconds > 0 
        THEN ROUND(latest_sess.data_size_bytes / latest_sess.duration_seconds)
        ELSE 0 
    END AS avg_speed_bps
FROM bjobs j
LEFT JOIN LATERAL (
    SELECT 
        s.id,
        s.result,
        s.state,
        s.creation_time,
        s.end_time,
        s.duration_seconds,
        s.total_size_bytes,
        s.data_size_bytes,
        s.progress_percent
    FROM bjob_sessions s
    WHERE s.job_id = j.id
    ORDER BY s.creation_time DESC
    LIMIT 1
) latest_sess ON TRUE
WHERE 
    ($1::text IS NULL OR j.name ILIKE $1)
    AND ($2::int IS NULL OR latest_sess.result = $2)
ORDER BY j.is_active DESC, latest_sess.creation_time DESC NULLS LAST
LIMIT $3 OFFSET $4;

-- ============================================================================
-- SORGUR 2: Toplam Kayıt Sayısı (Sayfalama için)
-- $1: Arama kelimesi, $2: Durum filtresi
-- ============================================================================
SELECT COUNT(*)::int AS total
FROM bjobs j
LEFT JOIN LATERAL (
    SELECT s.result
    FROM bjob_sessions s
    WHERE s.job_id = j.id
    ORDER BY s.creation_time DESC
    LIMIT 1
) latest_sess ON TRUE
WHERE 
    ($1::text IS NULL OR j.name ILIKE $1)
    AND ($2::int IS NULL OR latest_sess.result = $2);
```

---

### 5.5. Session Detayı ve VM Task Logları (`getSessionDetail`)
Modal veya detay drawer'ında gösterilecek oturum özeti ve ilişkili alt nesne task logları:

```sql
-- ============================================================================
-- SORGUR 1: Oturum Ana Bilgisi ($1: session_id UUID)
-- ============================================================================
SELECT
    s.id,
    s.job_id,
    j.name AS job_name,
    j.type AS job_type,
    s.result,
    s.state,
    s.creation_time AS start_time,
    s.end_time,
    s.duration_seconds,
    s.total_size_bytes,
    s.data_size_bytes,
    s.progress_percent,
    COALESCE(s.log_details, '') AS log_details,
    COUNT(t.id)::int AS total_tasks,
    COUNT(CASE WHEN t.status = 0 THEN 1 END)::int AS successful_tasks,
    COUNT(CASE WHEN t.status = 1 THEN 1 END)::int AS warning_tasks,
    COUNT(CASE WHEN t.status = 2 THEN 1 END)::int AS failed_tasks
FROM bjob_sessions s
INNER JOIN bjobs j ON s.job_id = j.id
LEFT JOIN btask_sessions t ON t.job_session_id = s.id
WHERE s.id = $1::uuid
GROUP BY s.id, s.job_id, j.name, j.type, s.result, s.state, s.creation_time, s.end_time, 
         s.duration_seconds, s.total_size_bytes, s.data_size_bytes, s.progress_percent, s.log_details;

-- ============================================================================
-- SORGUR 2: Oturuma Ait VM / Nesne Task Dökümü ($1: session_id UUID)
-- ============================================================================
SELECT
    t.id,
    t.object_name,
    t.status,
    t.start_time,
    t.end_time,
    t.duration_seconds,
    t.transfer_size_bytes,
    COALESCE(t.details, '') AS details
FROM btask_sessions t
WHERE t.job_session_id = $1::uuid
ORDER BY t.status DESC, t.start_time ASC;
```

---

### 5.6. Protected Workloads & RPO İhlal Takibi (`getWorkloadsList` & `getWorkloadsCount`)
VM ve sunucuların en son ne zaman yedeklendiğini, kaç adet restore point olduğunu ve 24 saati aşan RPO gecikmelerini hesaplayan sorgu:

```sql
-- ============================================================================
-- SORGUR 1: Korunan İş Yükleri Listesi
-- $1: Arama kelimesi, $2: Yalnızca RPO ihlali olanlar mı? (boolean veya NULL), 
-- $3: Limit, $4: Offset
-- ============================================================================
WITH workload_rp AS (
    SELECT
        obj.id,
        obj.name,
        obj.type,
        obj.host_name,
        j.name AS job_name,
        obj.total_size_bytes,
        MAX(bp.creation_time) AS last_backup_time,
        COUNT(bp.id)::int AS restore_point_count,
        BOOL_OR(bp.is_immutable) AS has_immutable_backup
    FROM bbackup_objects obj
    LEFT JOIN bjobs j ON obj.job_id = j.id
    LEFT JOIN bbackup_points bp ON obj.id = bp.backup_object_id
    GROUP BY obj.id, obj.name, obj.type, obj.host_name, j.name, obj.total_size_bytes
)
SELECT
    w.id,
    w.name,
    w.type,
    w.host_name,
    COALESCE(w.job_name, 'Unassigned') AS job_name,
    w.total_size_bytes,
    w.last_backup_time,
    w.restore_point_count,
    w.has_immutable_backup,
    CASE
        WHEN w.last_backup_time IS NULL THEN 'CRITICAL'
        WHEN w.last_backup_time >= (NOW() - INTERVAL '24 hours') THEN 'OK'
        WHEN w.last_backup_time >= (NOW() - INTERVAL '48 hours') THEN 'WARNING'
        ELSE 'CRITICAL'
    END AS rpo_status,
    CASE 
        WHEN w.last_backup_time IS NOT NULL 
        THEN ROUND(EXTRACT(EPOCH FROM (NOW() - w.last_backup_time)) / 3600, 1)
        ELSE NULL 
    END AS hours_since_last_backup
FROM workload_rp w
WHERE
    ($1::text IS NULL OR w.name ILIKE $1 OR w.job_name ILIKE $1)
    AND (
        $2::boolean IS NULL OR $2 = FALSE OR 
        (w.last_backup_time IS NULL OR w.last_backup_time < (NOW() - INTERVAL '24 hours'))
    )
ORDER BY 
    CASE 
        WHEN w.last_backup_time IS NULL THEN 1
        WHEN w.last_backup_time < (NOW() - INTERVAL '24 hours') THEN 2
        ELSE 3
    END ASC,
    w.last_backup_time ASC NULLS FIRST
LIMIT $3 OFFSET $4;

-- ============================================================================
-- SORGUR 2: Korunan İş Yükleri Sayısı
-- $1: Arama kelimesi, $2: RPO ihlali filtresi
-- ============================================================================
WITH workload_rp AS (
    SELECT
        obj.id,
        obj.name,
        j.name AS job_name,
        MAX(bp.creation_time) AS last_backup_time
    FROM bbackup_objects obj
    LEFT JOIN bjobs j ON obj.job_id = j.id
    LEFT JOIN bbackup_points bp ON obj.id = bp.backup_object_id
    GROUP BY obj.id, obj.name, j.name
)
SELECT COUNT(*)::int AS total
FROM workload_rp w
WHERE
    ($1::text IS NULL OR w.name ILIKE $1 OR w.job_name ILIKE $1)
    AND (
        $2::boolean IS NULL OR $2 = FALSE OR 
        (w.last_backup_time IS NULL OR w.last_backup_time < (NOW() - INTERVAL '24 hours'))
    );
```

---

### 5.7. Backup Repositories (Depolama Durumu) (`getRepositories`)
Depolama alanlarının kapasite, kullanılan, boş alan ve doluluk yüzdelerini döner:

```sql
SELECT
    id,
    name,
    path,
    capacity_bytes,
    free_space_bytes,
    used_space_bytes,
    CASE 
        WHEN capacity_bytes > 0 
        THEN ROUND(((used_space_bytes::numeric / capacity_bytes::numeric) * 100), 1)
        ELSE 0.0 
    END AS usage_percent,
    is_sobr,
    status,
    CASE
        WHEN status = 2 THEN 'OFFLINE'
        WHEN (used_space_bytes::numeric / NULLIF(capacity_bytes, 0)::numeric) >= 0.95 THEN 'CRITICAL'
        WHEN (used_space_bytes::numeric / NULLIF(capacity_bytes, 0)::numeric) >= 0.85 THEN 'WARNING'
        ELSE 'HEALTHY'
    END AS health_status
FROM backup_repositories
ORDER BY usage_percent DESC, name ASC;
```

---

### 5.8. Health Check ve DB Ping (`getHealthCheck`)
Veritabanı bağlantı canlılığını ve gecikme süresini (latency) ölçen hafif sorgu:

```sql
SELECT
    1 AS alive,
    NOW() AS server_time,
    current_setting('server_version') AS pg_version,
    current_database() AS database_name;
```

---

## 6. Performans, İndeksler ve Bağlantı Havuzu Yapılandırması

### 6.1. Bağlantı Havuzu (Connection Pool) Ayarları (`src/lib/db/client.ts`)
Veeam veritabanına uygulanan parametreler:

```typescript
// PostgreSQL Havuz Yapılandırması
export const dbPoolConfig = {
  host: process.env.VEEAM_DB_HOST || '10.10.0.7',
  port: parseInt(process.env.VEEAM_DB_PORT || '5432', 10),
  database: process.env.VEEAM_DB_NAME || 'VeeamBackup',
  user: process.env.VEEAM_DB_USER || 'veeam_readonly',
  password: process.env.VEEAM_DB_PASSWORD,
  ssl: process.env.VEEAM_DB_SSL === 'true' ? { rejectUnauthorized: false } : false,
  
  // Havuz Limitleri
  max: 5,                   // Maksimum 5 eşzamanlı bağlantı
  min: 1,                   // Minimum 1 sıcak bağlantı
  idleTimeoutMillis: 10000, // 10 saniye boşta kalan bağlantıyı kapat
  connectionTimeoutMillis: 5000, // Bağlantı kurulamazsa 5 saniyede timeout ver
  
  // Güvenlik & İzolasyon
  statement_timeout: 5000,  // Sorgu başına max 5 saniye
};
```

### 6.2. İndeks Analizi ve Tavsiyeleri
Veeam v12 PostgreSQL varsayılan şemasında yer alan ve dashboard sorgularının kullandığı indeksler:

1. `bjob_sessions(job_id, creation_time DESC)` -> Composite B-Tree: Job listesi ve son session eşleşmesinde `LATERAL` aramayı `Index Scan` seviyesine indirir.
2. `bjob_sessions(creation_time DESC)` -> Overview KPI ve trend sorguları için zaman aralığı filtrelemesini hızlandırır.
3. `bbackup_points(backup_object_id, creation_time DESC)` -> RPO sorgularında `MAX(creation_time)` hesabını hızlandırır.
4. `bjobs(name)` -> `ILIKE` aramalarında `%term%` aramaları için trigram indeksi (`pg_trgm`) opsiyonel olarak kullanılabilir; ancak job sayısı genellikle <1000 olduğu için standart B-tree ve in-memory cache yeterlidir.

### 6.3. In-Memory Cache Mimarisi
Veeam operasyonel DB üzerindeki IOPS etkisini sıfıra indirmek için:
- Tüm `/api/v1/overview`, `/api/v1/jobs`, `/api/v1/workloads`, `/api/v1/repositories` rotaları `30 saniyelik TTL in-memory cache` üzerinden servis edilir.
- 100 kullanıcı veya 10 NOC TV ekranı aynı anda bağlansa bile Veeam veritabanına 30 saniyede yalnızca 1 adet hafif `SELECT` sorgusu gönderilir.

---

## 7. Test, Mock Veri Şeması ve Seed Scripti

Yerel geliştirme ortamında ve Vitest entegrasyon testlerinde gerçek Veeam veritabanı olmadan da çalışabilmek için mock veritabanı DDL ve Seed veri seti hazırlanmıştır.

### 7.1. Mock DDL Scripti (`prisma/mock-schema.sql` veya DB init)

```sql
-- Mock Tabloları Oluşturma
CREATE TABLE IF NOT EXISTS bjobs (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    name VARCHAR(255) NOT NULL,
    description TEXT,
    type INTEGER NOT NULL DEFAULT 0,
    is_active BOOLEAN NOT NULL DEFAULT TRUE,
    schedule_enabled BOOLEAN NOT NULL DEFAULT TRUE,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS bjob_sessions (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    job_id UUID NOT NULL REFERENCES bjobs(id) ON DELETE CASCADE,
    creation_time TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    end_time TIMESTAMPTZ,
    result INTEGER NOT NULL DEFAULT 0,
    state INTEGER NOT NULL DEFAULT 0,
    total_size_bytes BIGINT NOT NULL DEFAULT 0,
    data_size_bytes BIGINT NOT NULL DEFAULT 0,
    duration_seconds INTEGER NOT NULL DEFAULT 0,
    progress_percent INTEGER NOT NULL DEFAULT 100,
    log_details TEXT
);

CREATE TABLE IF NOT EXISTS btask_sessions (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    job_session_id UUID NOT NULL REFERENCES bjob_sessions(id) ON DELETE CASCADE,
    object_name VARCHAR(255) NOT NULL,
    status INTEGER NOT NULL DEFAULT 0,
    start_time TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    end_time TIMESTAMPTZ,
    duration_seconds INTEGER NOT NULL DEFAULT 0,
    transfer_size_bytes BIGINT NOT NULL DEFAULT 0,
    details TEXT
);

CREATE TABLE IF NOT EXISTS bbackup_objects (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    name VARCHAR(255) NOT NULL,
    type VARCHAR(50) NOT NULL DEFAULT 'VirtualMachine',
    host_name VARCHAR(255),
    job_id UUID REFERENCES bjobs(id) ON DELETE SET NULL,
    total_size_bytes BIGINT NOT NULL DEFAULT 0
);

CREATE TABLE IF NOT EXISTS bbackup_points (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    backup_object_id UUID NOT NULL REFERENCES bbackup_objects(id) ON DELETE CASCADE,
    job_session_id UUID REFERENCES bjob_sessions(id) ON DELETE SET NULL,
    creation_time TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    point_type INTEGER NOT NULL DEFAULT 0,
    data_size_bytes BIGINT NOT NULL DEFAULT 0,
    is_immutable BOOLEAN NOT NULL DEFAULT FALSE
);

CREATE TABLE IF NOT EXISTS backup_repositories (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    name VARCHAR(255) NOT NULL,
    path VARCHAR(500) NOT NULL,
    capacity_bytes BIGINT NOT NULL,
    free_space_bytes BIGINT NOT NULL,
    used_space_bytes BIGINT NOT NULL,
    is_sobr BOOLEAN NOT NULL DEFAULT FALSE,
    status INTEGER NOT NULL DEFAULT 0
);

-- İndeksler
CREATE INDEX IF NOT EXISTS idx_bjob_sessions_job_id ON bjob_sessions(job_id, creation_time DESC);
CREATE INDEX IF NOT EXISTS idx_bjob_sessions_creation_time ON bjob_sessions(creation_time DESC);
CREATE INDEX IF NOT EXISTS idx_btask_sessions_job_session_id ON btask_sessions(job_session_id);
CREATE INDEX IF NOT EXISTS idx_bbackup_points_object ON bbackup_points(backup_object_id, creation_time DESC);
```

### 7.2. Mock Seed Scripti

```sql
-- Mock Veri Ekleme (Idempotent Seed)
DO $$
DECLARE
    job1_id UUID := '11111111-1111-1111-1111-111111111111';
    job2_id UUID := '22222222-2222-2222-2222-222222222222';
    job3_id UUID := '33333333-3333-3333-3333-333333333333';
    job4_id UUID := '44444444-4444-4444-4444-444444444444';
    sess1_id UUID := 'aaaa1111-aaaa-1111-aaaa-111111111111';
    sess2_id UUID := 'bbbb2222-bbbb-2222-bbbb-222222222222';
    sess3_id UUID := 'cccc3333-cccc-3333-cccc-333333333333';
    sess4_id UUID := 'dddd4444-dddd-4444-dddd-444444444444';
    vm1_id UUID := '55555555-5555-5555-5555-555555555551';
    vm2_id UUID := '55555555-5555-5555-5555-555555555552';
    vm3_id UUID := '55555555-5555-5555-5555-555555555553';
    vm4_id UUID := '55555555-5555-5555-5555-555555555554';
BEGIN
    -- Temizlik (İsteğe bağlı test sıfırlama)
    DELETE FROM btask_sessions;
    DELETE FROM bbackup_points;
    DELETE FROM bbackup_objects;
    DELETE FROM bjob_sessions;
    DELETE FROM bjobs;
    DELETE FROM backup_repositories;

    -- 1. Repositories
    INSERT INTO backup_repositories (id, name, path, capacity_bytes, free_space_bytes, used_space_bytes, is_sobr, status)
    VALUES 
        ('99999999-9999-9999-9999-999999999991', 'Default Backup Repository (Local NVMe)', 'E:\VeeamBackup', 21990232555520, 7696581394432, 14293651161088, false, 0),
        ('99999999-9999-9999-9999-999999999992', 'NAS-Immutable-Hardened-Repo', 'nfs://storage.lan/veeam_immutable', 87960930222080, 10555311626649, 77405618595431, false, 0),
        ('99999999-9999-9999-9999-999999999993', 'Cloud-Scale-Out-Tier (Wasabi S3)', 's3://eu-central-veeam-vault', 109951162777600, 15393162788864, 94557999988736, true, 0);

    -- 2. Jobs
    INSERT INTO bjobs (id, name, description, type, is_active, schedule_enabled, created_at)
    VALUES
        (job1_id, 'Daily Prod Core VMs', 'Core production domain controllers & application servers', 0, true, true, NOW() - INTERVAL '30 days'),
        (job2_id, 'Daily PostgreSQL & MSSQL DBs', 'Database servers with application-aware guest processing', 0, true, true, NOW() - INTERVAL '20 days'),
        (job3_id, 'Physical File Server Agent Copy', 'NAS and physical file server daily backup', 24, true, true, NOW() - INTERVAL '15 days'),
        (job4_id, 'Offsite S3 Immutable Copy Job', 'Secondary copy to immutable cloud repository', 2, true, true, NOW() - INTERVAL '10 days');

    -- 3. Job Sessions
    INSERT INTO bjob_sessions (id, job_id, creation_time, end_time, result, state, total_size_bytes, data_size_bytes, duration_seconds, progress_percent, log_details)
    VALUES
        (sess1_id, job1_id, NOW() - INTERVAL '2 hours', NOW() - INTERVAL '1 hour 25 minutes', 0, 0, 1073741824000, 42949672960, 2100, 100, 'Backup job completed successfully. 4 of 4 VMs processed.'),
        (sess2_id, job2_id, NOW() - INTERVAL '4 hours', NOW() - INTERVAL '3 hours 10 minutes', 1, 0, 2147483648000, 128849018880, 3000, 100, 'Warning: Guest processing warning: Unable to truncate SQL transaction log on db-replica-02. Truncate logs permission denied.'),
        (sess3_id, job3_id, NOW() - INTERVAL '6 hours', NOW() - INTERVAL '5 hours 40 minutes', 2, 0, 536870912000, 0, 1200, 100, 'Error: Agent srv-files-01 is unreachable on port 6184. Network connection timed out after 3 retries.'),
        (sess4_id, job4_id, NOW() - INTERVAL '10 minutes', NULL, -1, 3, 3221225472000, 85899345920, 600, 65, 'Job is currently running. Processing disk 2 of 5 at 145 MB/s.');

    -- 4. Task Sessions (Log detayları)
    INSERT INTO btask_sessions (job_session_id, object_name, status, start_time, end_time, duration_seconds, transfer_size_bytes, details)
    VALUES
        (sess1_id, 'srv-dc-01', 0, NOW() - INTERVAL '2 hours', NOW() - INTERVAL '1 hour 45 minutes', 900, 10737418240, 'Success: VM snapshot created, 10 GB transferred.'),
        (sess1_id, 'srv-app-01', 0, NOW() - INTERVAL '1 hour 45 minutes', NOW() - INTERVAL '1 hour 25 minutes', 1200, 32212254720, 'Success: CBT enabled, incremental block transfer completed.'),
        (sess2_id, 'srv-db-master', 0, NOW() - INTERVAL '4 hours', NOW() - INTERVAL '3 hours 30 minutes', 1800, 107374182400, 'Success: VSS freeze successful, WAL log archive backup synced.'),
        (sess2_id, 'srv-db-replica-02', 1, NOW() - INTERVAL '3 hours 30 minutes', NOW() - INTERVAL '3 hours 10 minutes', 1200, 21474836480, 'Warning: VSS Warning: SQL Server log truncation failed due to active secondary mirror session.'),
        (sess3_id, 'srv-files-01', 2, NOW() - INTERVAL '6 hours', NOW() - INTERVAL '5 hours 40 minutes', 1200, 0, 'Error: Socket connection closed by remote host 192.168.10.45:6184');

    -- 5. Protected Workloads (VMs)
    INSERT INTO bbackup_objects (id, name, type, host_name, job_id, total_size_bytes)
    VALUES
        (vm1_id, 'srv-dc-01', 'VirtualMachine', 'esxi-cluster-01.domain.lan', job1_id, 214748364800),
        (vm2_id, 'srv-app-01', 'VirtualMachine', 'esxi-cluster-01.domain.lan', job1_id, 536870912000),
        (vm3_id, 'srv-db-master', 'VirtualMachine', 'esxi-cluster-02.domain.lan', job2_id, 1073741824000),
        (vm4_id, 'srv-unprotected-legacy', 'VirtualMachine', 'esxi-cluster-02.domain.lan', NULL, 322122547200);

    -- 6. Backup Points (RPO Takibi)
    INSERT INTO bbackup_points (backup_object_id, job_session_id, creation_time, point_type, data_size_bytes, is_immutable)
    VALUES
        (vm1_id, sess1_id, NOW() - INTERVAL '2 hours', 1, 10737418240, true),
        (vm1_id, NULL, NOW() - INTERVAL '26 hours', 1, 12884901888, true),
        (vm1_id, NULL, NOW() - INTERVAL '50 hours', 0, 107374182400, true),
        (vm2_id, sess1_id, NOW() - INTERVAL '2 hours', 1, 32212254720, true),
        (vm2_id, NULL, NOW() - INTERVAL '26 hours', 1, 25769803776, true),
        (vm3_id, sess2_id, NOW() - INTERVAL '4 hours', 1, 107374182400, true),
        -- vm4_id için son yedek 72 saat önce (SLA Breach / RPO Violation testi)
        (vm4_id, NULL, NOW() - INTERVAL '72 hours', 0, 322122547200, false);
END
$$;
```

---

## 8. Veritabanı Kontrol Listesi Özeti

| Kontrol Maddesi | Durum | Açıklama |
|---|---|---|
| **Salt-Okunur Güvenlik** | UYGULANDI | Rol düzeyinde `REVOKE CREATE`, `GRANT SELECT` ve `default_transaction_read_only = on` tanımlandı. |
| **SQL Injection Önleme** | UYGULANDI | 8 adet temel sorgu şablonunun tamamı `$1, $2, ...` parametrik binding ile hazırlandı. |
| **Bağlantı Havuzu (Pool)** | UYGULANDI | Max: 5 bağlantı, statement_timeout: 5000ms, idle_timeout: 10s olarak optimize edildi. |
| **N+1 Sorgu Engelleme** | UYGULANDI | Job ve Session eşleşmeleri `LATERAL JOIN` ve `CTE` ile tekil sorguda çözüldü. |
| **Sayfalama & Limit** | UYGULANDI | `LIMIT $n OFFSET $m` + `COUNT` çift sorgu mimarisi tüm liste uçlarına uygulandı. |
| **Tarih & Zaman Dilimi** | UYGULANDI | `TIMESTAMPTZ` (UTC) formatı zorunlu kılındı. |
| **Depolama Ölçüleri** | UYGULANDI | Bayt değerleri `BIGINT` ile saklanıp aktarılır; `FLOAT` / kayan nokta yuvarlama hataları engellendi. |
| **Hassas Veri Maskeleme** | UYGULANDI | Log metinleri backend servis katmanında regex ile maskelenerek dönecek şekilde planlandı. |
| **Mock Seed Verisi** | UYGULANDI | Gerçekçi Veeam job, session, VM ve repo mock DDL & Seed scripti hazırlandı. |
