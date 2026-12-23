# Kalkulator Haid & Qadha Ramadan

Situs statis (HTML, CSS, JavaScript) di Vercel, dengan login dan riwayat di Supabase.

## 1. Supabase
1. Buat proyek baru, lalu jalankan isi `supabase/schema.sql` lalu `supabase/02_catat_berjalan.sql` di **SQL Editor**.
2. Salin **Project URL** dan kunci **publishable** ke `config.js`. Jangan pakai kunci `secret` / `service_role`.

## 2. Vercel
1. Unggah isi folder ini ke repositori GitHub.
2. Di Vercel pilih **Add New > Project**, impor repositori itu, lalu **Deploy**. Tidak perlu pengaturan build.

## 3. Hubungkan alamatnya
Di Supabase buka **Authentication > URL Configuration**, isi **Site URL** dan **Redirect URLs** dengan alamat Vercel (contoh `https://nama-proyek.vercel.app/`).

## 4. Login
Pengguna mendaftar dengan email dan kata sandi. Di Supabase buka **Authentication > Sign In / Providers > Email**:
- Tanpa SMTP: matikan **Confirm email**, supaya orang bisa langsung masuk setelah mendaftar.
- Dengan SMTP sendiri: nyalakan **Confirm email**. "Lupa kata sandi" juga baru berfungsi untuk semua orang setelah SMTP dipasang.
