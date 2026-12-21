<<<<<<< HEAD
# Ruang Tumbuh — Personal Daily Reflection & Growth Dashboard

> *Make self-improvement easier, not another task to avoid.*

Aplikasi web pribadi (responsive PWA) dengan desain **Warm Aesthetic Minimalist** untuk membantu evaluasi harian yang ringan, pelacakan kebiasaan & streak, pencatatan mood/energi, pencatatan keuangan harian, perencanaan kuartalan (3 bulan), dan analitik perkembangan berdasarkan data nyata.

## Stack Teknologi

- **Frontend:** React 18 + TypeScript + Vite 6
- **Styling:** Tailwind CSS v4 (design tokens di `src/index.css`)
- **Icons:** Lucide React
- **Charts:** Recharts
- **Database & Auth:** Supabase PostgreSQL + Supabase Auth (Row Level Security aktif)
- **PWA:** `vite-plugin-pwa`
- **Hosting:** Netlify (dilengkapi `netlify.toml` & `public/_redirects`)

---

## 1. Setup Lokal

```bash
npm install
cp .env.example .env
# Edit .env dan isi VITE_SUPABASE_URL & VITE_SUPABASE_ANON_KEY
npm run dev
```

## 2. Setup Database Supabase

1. Buat project baru di [Supabase Dashboard](https://supabase.com/dashboard).
2. Buka menu **SQL Editor → New Query**.
3. Salin seluruh isi file [`supabase/schema.sql`](./supabase/schema.sql) dan jalankan (**Run**).
4. Verifikasi ke-11 tabel sudah terbuat dan RLS aktif di menu **Table Editor**:
   - `profiles`
   - `user_preferences`
   - `daily_evaluations`
   - `daily_activities`
   - `habits`
   - `habit_logs`
   - `financial_transactions`
   - `quarterly_plans`
   - `goals`
   - `goal_milestones`
   - `reminders`
5. Di **Authentication → URL Configuration**:
   - Tambahkan **Site URL**: `https://your-site.netlify.app` (atau `http://localhost:5173` untuk lokal).
   - Tambahkan **Redirect URLs**: `https://your-site.netlify.app/**` dan `http://localhost:5173/**`.
6. *(Opsional — untuk penggunaan privat 1 user)*: Setelah membuat akun pribadimu, matikan opsi **Allow new users to sign up** di **Authentication → Providers → Email**.

## 3. Environment Variables

| Variable | Keterangan |
|---|---|
| `VITE_SUPABASE_URL` | Project URL dari **Supabase → Project Settings → API** |
| `VITE_SUPABASE_ANON_KEY` | Public `anon` / publishable key dari **Supabase → Project Settings → API** |

> **Penting:** Jangan pernah memasukkan `service_role` key ke frontend atau repositori GitHub.

## 4. Deploy ke Netlify (via GitHub)

1. Push kode ke repositori GitHub pribadi.
2. Masuk ke [Netlify](https://app.netlify.com/) → **Add new site → Import an existing project**.
3. Pilih repositori GitHub `ruang-tumbuh`.
4. Netlify akan otomatis membaca `netlify.toml`:
   - Build command: `npm run build`
   - Publish directory: `dist`
5. Buka **Site configuration → Environment variables** dan tambahkan:
   - `VITE_SUPABASE_URL`
   - `VITE_SUPABASE_ANON_KEY`
6. Klik **Deploy site**.
7. Pastikan SPA redirect berfungsi dengan me-refresh halaman langsung seperti `/evaluasi` atau `/planning`.
8. *(Opsional)* Custom domain: **Domain management → Add a domain**, lalu ikuti instruksi DNS (CNAME/ALIAS) dan tambahkan domain tersebut ke **Redirect URLs** di Supabase Auth.

## 5. Perintah Pengujian & Build

```bash
npm run test       # Menjalankan unit test logika bisnis (Vitest)
npm run typecheck  # Validasi tipe TypeScript
npm run build      # Build produksi + generate PWA service worker
npm run preview    # Pratinjau build produksi secara lokal
```
=======
# ruangtumbuh
tracker personal
>>>>>>> 57fa23cbc306134149ecf9cacb6cae4dbb3ae286
