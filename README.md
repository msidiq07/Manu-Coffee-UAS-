Manu Coffee ☕
Aplikasi pemesanan dan manajemen kedai kopi berbasis web yang dirancang untuk memudahkan pelanggan melakukan pemesanan serta membantu admin dan barista mengelola operasional kedai. Manu Coffee menyediakan satu sistem dengan tiga jenis akun, yaitu pelanggan, barista, dan admin.

📌 Tentang Aplikasi
Manu Coffee merupakan aplikasi web dengan konsep Progressive Web App (PWA) yang memiliki tampilan menu digital, keranjang belanja, pemesanan, riwayat transaksi, antrean barista, serta dashboard pengelolaan kedai. Aplikasi menggunakan server Node.js dan penyimpanan data berbasis file JSON lokal.

Aplikasi ini ditujukan sebagai sistem operasional kedai kopi dalam satu instalasi/server. Data akun, menu, meja, pesanan, dan pembayaran dikelola melalui server sehingga tidak hanya bergantung pada penyimpanan browser.

✨ Fitur Utama
1. Pelanggan
- Melihat katalog menu beserta foto, harga, kategori, dan ketersediaan produk.
- Mencari dan menjelajahi menu berdasarkan kategori.
- Menambahkan produk ke keranjang dan mengatur jumlah pesanan.
- Memilih tipe pesanan dan nomor meja jika tersedia.
- Mengirim pesanan beserta nama pemesan dan catatan opsional.
- Memilih metode pembayaran tunai atau QRIS merchant.
- Melihat status dan riwayat pesanan berdasarkan akun.
- Mendaftar akun pelanggan dan masuk melalui halaman autentikasi.
- Menggunakan fitur Ingat akun saya pada perangkat pribadi.

2. Barista
- Mengakses dashboard antrean pesanan.
- Melihat informasi pesanan dan catatan pelanggan.
- Memantau status pesanan.
- Mengonfirmasi pembayaran setelah dana benar-benar diterima sesuai prosedur kedai.

3. Admin
- Menu dan kategori: menambah, mengedit, mengatur ketersediaan, mengarsipkan produk, serta mengelola foto dan kategori.
- Manajemen meja dan QR: mengatur nomor meja, status aktif, serta membuat dan mengunduh kode QR pemesanan.
- Laporan penjualan: melihat ringkasan omzet transaksi lunas, jumlah transaksi dan item, rata-rata transaksi, pesanan tertunda, produk terlaris, metode pembayaran, tipe pesanan, grafik, dan rincian transaksi.
- Ekspor laporan: mengunduh data laporan sesuai filter dalam format CSV.
- Foto kedai: mengelola foto yang ditampilkan pada halaman pelanggan.
- Akun barista: membuat dan mengedit akun, mengubah email, mereset kata sandi, mengaktifkan atau menonaktifkan akun, serta menghapus akun nonaktif.
- Pemantauan operasional: melihat data pesanan dan pembayaran melalui dashboard.

👥 Jenis Akun dan Hak Akses
Jenis akun	Hak akses utama
Pelanggan	Melihat menu, membuat pesanan, melakukan pilihan pembayaran, dan melihat riwayat pesanan sendiri.
Barista	Melihat antrean dan membantu proses konfirmasi pembayaran.
Admin	Mengelola menu, kategori, meja, laporan, foto kedai, akun barista, dan operasional terkait.
Hak akses diperiksa oleh server. Pendaftaran mandiri hanya menghasilkan akun pelanggan; pengguna tidak dapat mendaftarkan diri sebagai admin atau barista melalui formulir pelanggan.

🛠️ Teknologi yang Digunakan
- React 18 — membangun antarmuka aplikasi.
- Vite 6 — proses build frontend.
- Node.js — menjalankan server aplikasi dan API.
- JavaScript (ES Modules) — bahasa pemrograman utama.
- JSON Database lokal — menyimpan data aplikasi pada data/database.json.
- Lucide React — ikon antarmuka.
- QRCode — membuat kode QR meja.
- PWA dan Service Worker — mendukung instalasi aplikasi pada browser yang kompatibel.
Aplikasi ini tidak memerlukan Supabase, API key, atau layanan database eksternal untuk konfigurasi lokal bawaan.

⚙️ Persyaratan
- Windows untuk menjalankan file START-MANU.bat.
- Node.js versi 22 LTS atau lebih baru.
- Browser modern seperti Chrome atau Edge.
- Koneksi jaringan lokal jika aplikasi ingin diakses dari perangkat lain.

🚀 Instalasi dan Menjalankan Aplikasi
1. Unduh dan ekstrak file ZIP aplikasi ke folder baru.
2. Pastikan Node.js 22 LTS atau versi lebih baru sudah terpasang.
3. Buka folder aplikasi.
4. Jalankan START-MANU.bat, atau buka terminal pada folder proyek dan jalankan:
   npm install
   npm run dev
5. Tunggu proses build dan server selesai dijalankan.
6. Buka browser dan akses:
   http://localhost:5180
7. Halaman login akan ditampilkan. Masuk menggunakan akun demo atau akun yang sudah dibuat.
Biarkan terminal tetap berjalan selama aplikasi digunakan. Untuk menjalankan server pada kesempatan berikutnya setelah dependensi terpasang, gunakan:
npm start

🔐 Akun Demo
Jika database belum tersedia, aplikasi membuat akun awal berikut:
Role	Email	Password
Admin	admin@manu.demo	ManuDemo123!
Barista	barista@manu.demo	ManuDemo123!
Pelanggan	pelanggan@manu.demo	ManuDemo123!
Akun demo hanya dibuat saat database pertama kali diinisialisasi. Untuk penggunaan nyata, tetapkan password unik melalui variabel lingkungan sebelum server pertama kali dijalankan. Jangan gunakan password demo pada jaringan bersama atau lingkungan produksi.

Contoh PowerShell:
$env:MANU_ADMIN_PASSWORD = "PASSWORD_UNIK_ADMIN"
$env:MANU_BARISTA_PASSWORD = "PASSWORD_UNIK_BARISTA"
$env:MANU_CUSTOMER_PASSWORD = "PASSWORD_UNIK_PELANGGAN"
npm run dev
Variabel tersebut tidak mengubah password akun yang sudah tersimpan di database.

💾 Penyimpanan dan Keamanan Data
Data aplikasi disimpan pada file data/database.json yang dibuat otomatis ketika server pertama kali dijalankan. Data mencakup akun, sesi, menu, foto, kategori, meja, pesanan, status pesanan, dan pembayaran.
- Password akun disimpan dalam bentuk hash menggunakan scrypt dan salt.
- Token sesi disimpan dalam bentuk hash di sisi server.
- Riwayat pesanan pelanggan diambil dari server berdasarkan akun.
- Data database tidak ditempatkan di folder publik aplikasi.
- Sesi dengan fitur Ingat akun saya dapat bertahan maksimal 30 hari pada browser yang sama; tanpa fitur tersebut sesi disimpan per tab hingga maksimal 7 hari.
- Kata sandi tidak disimpan oleh fitur ingat akun.
Backup: hentikan server terlebih dahulu, lalu salin file data/database.json ke lokasi aman. Untuk pemulihan, hentikan server dan ganti file tersebut dengan salinan backup yang valid. Jangan mengedit database ketika server sedang berjalan dan jangan mengunggah database ke repositori publik.

💳 Sistem Pembayaran
Aplikasi menyediakan pilihan pembayaran tunai dan QRIS merchant. Konfirmasi pembayaran dilakukan secara manual oleh admin atau barista setelah dana benar-benar diterima.

Aplikasi belum menggunakan QRIS dinamis, pembayaran otomatis, maupun integrasi payment gateway seperti Midtrans. Laporan penjualan menghitung transaksi yang sudah dikonfirmasi lunas. Perubahan data pesanan disinkronkan melalui mekanisme polling berkala.

🌐 Akses dari Perangkat Lain
Secara default, server hanya berjalan pada localhost. Untuk mengakses aplikasi dari perangkat lain dalam jaringan Wi-Fi lokal yang sama, jalankan server dengan konfigurasi host berikut di PowerShell:
$env:HOST = "0.0.0.0"
npm start
Kemudian buka http://IP-KOMPUTER:5180 dari perangkat lain, dengan mengganti IP-KOMPUTER menggunakan alamat IP komputer server.

Akses LAN menggunakan HTTP tidak terenkripsi. Jangan membuka port aplikasi langsung ke internet. Untuk penggunaan operasional, siapkan HTTPS, password unik, backup rutin, dan pembatasan akses jaringan.

🧪 Build dan Pengujian
Build frontend:
npm run build
Menjalankan pengujian:
npm test
Pengujian mencakup alur HTTP lokal seperti autentikasi, hak akses, pendaftaran, pembuatan pesanan, perhitungan harga di server, konfirmasi pembayaran, pemisahan riwayat pelanggan, logout, dan persistensi data setelah server dimulai ulang.