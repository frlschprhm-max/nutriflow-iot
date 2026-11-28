# NutriFlow — Sistem Akuaponik Sirkular Cerdas Berbasis IoT

Platform web modern (**Vite + React + Tailwind CSS**) dengan desain dark bio-tech glowing, autentikasi **Supabase Auth + Mode Demo Simulasi**, konfigurasi IP **ESP32 & ESP32-CAM**, **Clock Picker 24 Jam**, **Pendataan & Panen Ikan**, serta otomasi siklus panen bertahap (**Pompa Panen → Lampu Pijar → Servo 360°**).

## Cara Menjalankan Lokal

```bash
npm install
npm run dev
```
*(Di Windows PowerShell jika `npm.ps1` diblokir Execution Policy, gunakan `npm.cmd install` lalu `npm.cmd run dev`.)*

## Cara Deploy ke Vercel & Auto-Update Saat Kode Diubah

1. **Buat Repository GitHub** di `github.com` (misal nama repo: `nutriflow-iot`).
2. **Push Project ke GitHub** dari terminal di folder project ini:
   ```bash
   git init
   git add .
   git commit -m "Initial NutriFlow deploy"
   git branch -M main
   git remote add origin https://github.com/USERNAME_ANDA/nutriflow-iot.git
   git push -u origin main
   ```
3. **Hubungkan ke Vercel**:
   - Buka `https://vercel.com` → Login dengan GitHub → klik **Add New → Project**.
   - Pilih repo `nutriflow-iot` → pastikan Framework Preset: **Vite**, Build Command: `npm run build`, Output Directory: `dist` → klik **Deploy**.
4. **Update Otomatis**:
   - Setiap kali Anda mengubah kode web di komputer, cukup jalankan:
     ```bash
     git add .
     git commit -m "Update fitur"
     git push
     ```
   - Vercel akan otomatis mendeteksi *push* terbaru di GitHub dan men-deploy versi baru dalam ~30–60 detik tanpa perlu upload manual lagi.
