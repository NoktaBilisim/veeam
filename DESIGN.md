# DESIGN.md — Veeam 12 Backup Dashboard Tasarım Sistemi

Tek kaynak: `src/app/globals.css` (`:root` / `.dark` değişkenleri), `tailwind.config.ts`, `src/components/ui/*`. Bu dosya o kodun kullanım kuralıdır. Kod ile bu dosya çelişirse kod doğrudur, bu dosya düzeltilir.
Mevcut koddan çıkarıldığı tarih: 2026-10-16.

## 0. Stack
- Next.js 14 (App Router), React 18 — `package.json`
- Tailwind CSS v3.4, shadcn tarzı CSS değişkenleri (hex) + config eşlemesi, `darkMode: 'class'`
- UI: kendi `src/components/ui/*` primitifleri (shadcn/radix kurulu değil); `cn()` = `clsx` + `tailwind-merge`
- Tema: `next-themes` (`components/providers/ThemeProvider.tsx`)
- İkon: `lucide-react`; grafik: `recharts` (`components/dashboard/`); animasyon kütüphanesi yok

## 1. Renk token'ları
| Rol | Token/sınıf | Açık | Koyu | Ne için |
|---|---|---|---|---|
| Birincil | `--primary` / `bg-primary`, `text-primary` | #0284c7 (sky-600) | #38bdf8 (sky-400) | Button default, logo kutusu, Badge default, seçim rengi |
| Birincil üstü | `--primary-foreground` | #ffffff | #090d16 | |
| Odak | `--ring` | #0284c7 | #38bdf8 | `focus-visible:ring-ring` |
| Arka plan | `--background` | #f8fafc | #090d16 | `body` (layout.tsx) |
| Ön plan | `--foreground` | #0f172a | #f8fafc | gövde metni |
| Yüzey | `--card`, `--popover` | #ffffff | #0f172a | Card, Sidebar, Header (`bg-card/80`) |
| İkincil/muted/accent | `--secondary`, `--muted`, `--accent` | #f1f5f9 | #1e293b | ikincil buton, hover, iskelet |
| İkincil metin | `--muted-foreground` | #64748b | #94a3b8 | `text-muted-foreground` (en çok kullanılan token, 169) |
| Kenarlık | `--border`, `--input` | #e2e8f0 | #1e293b | |
| Hata | `--destructive` | #ef4444 | #ef4444 | Button destructive |
| Başarı | Badge `success`: `emerald-500/15`, `text-emerald-600 dark:text-emerald-400`; grafikte #10B981 | | | başarılı iş |
| Uyarı | Badge `warning`: amber; grafikte #F59E0B | | | |
| Tehlike | Badge `danger`: **rose**; grafikte #EF4444 | | | başarısız iş |
| Bilgi/çalışıyor | Badge `info`: sky | | | |
| Boşta | grafikte #6B7280 | | | `StatusPieChart.tsx` |
| Status token'ları | `status-success/warning/danger/running/idle` (+ `-bg`) | #10B981 / #F59E0B / #EF4444 / #3B82F6 / #6B7280 | | config'te tanımlı |

## 2. Tipografi
- Web fontu yok (next/font yok); `body` sistem yığını `-apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, …` (globals.css).
- Ölçek: `text-xs` (94), `text-[11px]` (36), `text-sm` (25), `text-[10px]` (22); KPI/sayfa başlığı `text-2xl`/`text-3xl`. Button `text-sm font-medium`.

## 3. Ölçüler
- `--radius: 0.5rem` → `rounded-lg` (Card, 59 kullanım), `rounded-md` (Button).
- Gölge: Card `shadow-sm`; Drawer/mobil sidebar `shadow-2xl`.
- Layout: Sidebar `w-64` sabit (`lg+`), mobil `w-72`; Header `h-16 sticky top-0 z-20 bg-card/80 backdrop-blur-md`; içerik `max-w-7xl mx-auto p-4 sm:p-6 lg:p-8 space-y-6` (`AppLayout.tsx`).
- Button boyları: default `h-9 px-4`, sm `h-8 px-3 text-xs`, lg `h-10 px-6`, icon `h-9 w-9`. Card başlık `p-5`.
- Wallboard (`app/wallboard/page.tsx`) ayrı tam ekran düzen: AppLayout kullanmaz.

## 4. Bileşenler (`src/components/ui/`)
- `Button` (default, destructive, outline, secondary, ghost, link; `isLoading`), `Card` (+ başlık/içerik alt parçaları), `Badge` (default/success/warning/danger/info/secondary/outline, nokta rengi ile), `Table`, `Input`, `Select`, `Modal`, `Drawer`, `ProgressBar`, `Pagination`.
- Durum: `EmptyState`, `ErrorState`, `LoadingSkeleton` (`Skeleton`, `CardSkeleton`).
- Alan bileşenleri: `jobs/JobStatusBadge`, `workloads/RpoBadge`, `dashboard/KpiCard` — durum renklerini Badge üzerinden verir.
- Logo: görsel yok; `ShieldCheck` ikonu `h-9 w-9 rounded-lg bg-primary text-primary-foreground` kutuda (`Sidebar.tsx`).

## 5. Tema
`next-themes`, `attribute="class"`, `defaultTheme="dark"`, `enableSystem`. Header'daki Sun/Moon butonu açık/koyu arasında geçer. Renkler `:root` ve `.dark` değişkenleriyle; ek olarak 60 `dark:` kullanımı (çoğu Badge). Wallboard sabit koyu (`bg-slate-950`).

## 6. Ekran durumları
- Yükleniyor: `Skeleton` (`animate-pulse rounded-md bg-muted/70`) / `CardSkeleton`.
- Boş: `EmptyState`; Hata: `ErrorState` (yeniden dene). Yeni sayfalar bu üçünü kullanır.

## 7. Bilinen tutarsızlıklar
- `status-*` renkleri config'te tanımlı ama hiç kullanılmıyor (0); grafikler aynı değerleri ham hex yazıyor (#10B981, #F59E0B, #EF4444, #6B7280 — 3 dosya).
- Tehlike rengi: Badge `rose`, grafik/status `red` (#EF4444).
- Wallboard token yerine `slate-*` ham palet kullanıyor (slate 58 kullanım), tema değişikliğinden etkilenmez.
- `Modal` bileşeni tanımlı ama import edilmiyor; 13 ham `<button>` var.
- `animate-in slide-in-from-left` (Sidebar) için `tailwindcss-animate` eklentisi yok — animasyon çalışmıyor olabilir.
- Ham hex 50, 38'i globals.css token tanımı (beklenen).
