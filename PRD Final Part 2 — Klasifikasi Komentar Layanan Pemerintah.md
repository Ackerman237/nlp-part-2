# PRD Final Part 2 — Klasifikasi Komentar Layanan Pemerintah

Dec 12, 2026 · @abdullah

## 1. Ringkasan

Part 2 membangun aplikasi web lokal (Flask) yang mengklasifikasikan satu komentar warga ke lima bidang layanan pemerintah memakai Bi-LSTM dan IndoBERT, lalu menjelaskan kata mana yang paling memengaruhi hasil.

Variasi desain: halaman editorial terang tetap dipertahankan, tetapi bagian "Coba sendiri" menjadi **konsol percakapan gelap**. Kotak input membuka seperti pill dan punya chip model yang berganti teks (IndoBERT ↔ Bi-LSTM). Setiap kiriman menjadi satu giliran: komentar pengguna, lalu hasil dengan angka yang bergulir, bar yang tumbuh, dan wordcloud yang menyusul.

Komponen referensi 21st.dev (`ai-chat-input`, `sliding-number`, `message-loading`, `ai-text-loading`) dipakai sebagai acuan perilaku dan diport ke HTML/CSS/JS biasa, sehingga keputusan tanpa Node, React, atau bundler tetap berlaku.

Dokumen ini menggantikan `RENCANA_PART2_KELOMPOK_6.md` dan kedua prompt Stitch sebagai acuan tunggal untuk build. Keputusan yang belum final ada di bagian 18, masing-masing dengan nilai bawaan yang dipakai bila tidak ada jawaban.

## 2. Perubahan dari rencana sebelumnya

Sebelas hal berubah dari rencana awal dan prompt Stitch v1; semua perubahan di tabel ini berlaku untuk build.

| Hal | Sebelumnya | Sekarang | Alasan |
| --- | --- | --- | --- |
| Bentuk “Coba sendiri” | Kartu input + kartu hasil statis | Konsol percakapan gelap di dalam halaman terang; tiap kiriman = satu giliran | Variasi desain; riwayat dan ganti model terasa alami |
| Tema | Terang saja | Halaman terang, hanya konsol yang gelap; versi Black Mode terpisah tidak dibangun | Satu set CSS, ritme halaman, selaras referensi 21st.dev yang gelap |
| Aksen | Cobalt #2B44FF saja | Cobalt di latar terang; tint #7C8CFF untuk teks dan garis tipis di konsol gelap | Cobalt di atas #14171A hanya ≈2,9:1, di bawah batas 4,5:1 untuk teks |
| Blok gelap Tim | Pembimbing/Tim di band hitam | Tim tetap terang | Konsol sudah menjadi blok gelap; dua blok gelap berdekatan terasa berat |
| Motion | Hanya fade dan hover | Angka bergulir, bar tumbuh, stempel mendarat, loading titik + teks shimmer; 150–650 ms; patuh reduced-motion | Permintaan tim: interaktif tapi tidak berlebihan |
| Probabilitas | Kartu terpisah + chart | Angka besar di baris label; chart memuat penanda batas 60% | Angka yang sama muncul dua kali |
| Wordcloud | Memakai IndoBERT saja | Memakai model yang dipilih untuk giliran itu; ditambah kalimat asli ter-highlight | Konsisten saat model diganti; Bi-LSTM lebih cepat |
| Efek ketik chip contoh | Dipertimbangkan | Tidak dipakai; teks terisi dengan fade 150 ms | Menambah waktu tunggu |
| Cara kerja | Empat kolom generik | Alur nyata dari satu kalimat contoh dan hasil model sebenarnya | Berguna untuk presentasi |
| Performa model | Hanya baris “Di data uji” | Bagian baru: tab model, metrik bergulir, matriks konfusi, tabel perbandingan Part 1 vs Part 2 | Syarat laporan; isi dipakai ulang |
| Baseline Part 1 | Accuracy 0,8831 (split 80:20) | Ditambah SVM yang dilatih ulang di split 70/15/15 | Perbandingan adil di data uji yang sama |

Dari komponen referensi 21st.dev, fitur berikut sengaja dibuang: tombol mikrofon (bergantung layanan cloud, bertentangan dengan mode offline), lampiran gambar, galeri modal, efek blur, dan logo merek model. Tombol “effort” dialihfungsikan menjadi pilihan **Penjelasan** (Mati / Cepat / Lengkap), lihat bagian 7.

## 3. Ruang lingkup

Build dibagi tiga prioritas; P0 dan P1 wajib selesai, P2 hanya bila waktu cukup.

| Prioritas | Isi |
| --- | --- |
| P0 (syarat soal) | Input teks, tombol Proses / Prediksi, label prediksi, skor probabilitas, confidence chart, wordcloud pengaruh kata; model Bi-LSTM dan IndoBERT dengan dropdown; split train/val/test; evaluasi lengkap; tabel Part 1 vs Part 2 |
| P1 (pengalaman) | Konsol percakapan dengan riwayat, chip model yang berganti teks, pilihan Penjelasan, angka bergulir, loading titik + teks shimmer, stempel, kalimat ter-highlight, bagian Performa model, versi mobile, state kosong/loading/ragu/error |
| P2 (bonus) | Mode bandingkan dua model untuk teks yang sama; kurva loss/accuracy interaktif di halaman; attention map IndoBERT; Cara kerja yang ikut berubah mengikuti giliran terakhir |

**Di luar lingkup:** input suara, lampiran gambar, akun atau login, basis data, deploy online, bahasa selain Indonesia, deteksi teks di luar lima bidang (model selalu memilih salah satu dari lima kelas; kehati-hatian disampaikan lewat label “Ragu” dan catatan di UI), mode gelap penuh untuk seluruh halaman.

## 4. Syarat soal dan pemenuhannya

Setiap syarat soal punya satu tempat di produk dan satu kriteria penerimaan (AC, bagian 16).

| Syarat soal | Dipenuhi oleh | Bukti |
| --- | --- | --- |
| Kotak input | Prompt input di konsol (7.1) | AC-U1 |
| Tombol Proses/Prediksi | Tombol bertulisan “Proses / Prediksi” dengan ikon panah, bukan ikon saja | AC-U2 |
| Label prediksi | Label raksasa dengan stempel (7.4) | AC-U3 |
| Skor probabilitas | Angka bergulir di baris label + confidence chart (7.2, 7.5) | AC-U4 |
| Minimal 2 visualisasi | Confidence chart dan wordcloud pengaruh kata; matriks konfusi sebagai visual ketiga | AC-U5 |
| Split Train / Val / Test | Stratified 70/15/15, `random_state=42`, indeks disimpan (11.1) | AC-M1 |
| Bi-LSTM: embedding, LSTM, softmax, hyperparameter, evaluasi | 11.3 dan `metrics.json`; kurva loss/accuracy dan confusion matrix | AC-M2 |
| IndoBERT: tokenizer, fine-tuning, accuracy/F1, classification report | 11.4 dan `metrics.json` | AC-M3 |
| Perbandingan Part 1 vs Part 2 beserta alasan ilmiah | Tabel di bagian Performa model dan di laporan (6, 11.6) | AC-M4 |
| UI berjalan | `run.bat` memulai server lokal; semua aset offline | AC-E1 |
| Laporan Final.pdf, notebook, model, UI, Jurnal Mini Project | Daftar di bagian 19 | AC-D1 |

## 5. Konsep UI: halaman editorial + konsol percakapan

Halaman tetap satu halaman panjang bergaya editorial (latar #F6F4EF, tipografi besar, garis tipis). Yang baru: bagian “Coba sendiri” berupa **konsol gelap** (#14171A) selebar container 1100 px, berisi percakapan antara pengguna dan model. Hero, Cara kerja, Performa, dan Tim tetap terang; footer gelap menutup halaman.

**Mengapa konsol percakapan.** (1) Ganti model di tengah sesi menjadi hal wajar: tiap hasil memuat nama modelnya, jadi dua model bisa dibandingkan dengan teks yang sama. (2) Riwayat memberi bahan untuk presentasi tanpa mengetik ulang. (3) Pola ini sudah dikenal pengguna, sehingga tidak perlu petunjuk.

**Anatomi satu giliran** (urutan dari atas ke bawah di dalam konsol):

```text
+--------------------------------------------------------------+
|                          ANDA · 11 kata · IndoBERT   [ komentar ]|  <- gelembung pengguna, rata kanan
|                                                              |
|  LABEL PREDIKSI                          IndoBERT · 540 ms   |
|  KESEHATAN  [stempel]                      93,4%  (Yakin)    |  <- label raksasa + angka bergulir
|  --------------------------------------------------------    |
|  CONFIDENCE CHART           (garis putus 60%)                |
|  Kesehatan              ==========================  93,4%    |
|  Pelayanan Administrasi ==                           3,8%    |
|  ...                                                         |
|  --------------------------------------------------------    |
|  Daftar online [puskesmas] selalu [gagal], [aplikasinya] ... |  <- kalimat asli ter-highlight
|          puskesmas   gagal   aplikasinya   error   daftar     |  <- wordcloud (teks saja)
+--------------------------------------------------------------+
|  [ Tulis komentar tentang layanan pemerintah...            ] |
|  [IndoBERT v] [Penjelasan: Cepat] [+ Contoh]   0 kata [Proses / Prediksi →] |  <- input menempel di bawah
+--------------------------------------------------------------+
```

**Perilaku konsol**

- Input berupa pill 360 px yang membuka menjadi 720 px saat diklik, difokus, atau diisi; kembali menjadi pill bila kosong dan kehilangan fokus.
- Input menempel di bawah viewport selama konsol terlihat (`position: sticky`), jadi hasil baru muncul di atasnya tanpa perlu menggulir ke atas.
- Giliran terbaru terbuka penuh; giliran sebelumnya otomatis mengerut menjadi satu baris (label, probabilitas, potongan teks) dan bisa dibuka lagi dengan klik.
- Riwayat hanya di memori halaman, maksimum 20 giliran; tombol “Bersihkan” di pojok kanan atas konsol mengosongkannya. Memuat ulang halaman juga mengosongkan riwayat.
- Konsol kosong menampilkan satu baris pengantar dan lima chip contoh per kategori, bukan kartu placeholder.
- Titik status kecil di chip model menunjukkan siap (solid) atau sedang memuat (berdenyut pelan).

**Satu detail playful:** stempel “TERKLASIFIKASI” yang mendarat sekali di pojok label. Maskot tidak dipakai.

## 6. Struktur halaman

Halaman terdiri atas tujuh bagian dan footer, dengan urutan gulir berikut. Lebar konten maksimum 1100 px, grid 12 kolom, jarak kelipatan 8 px.

| # | Bagian | Latar | Isi | Catatan |
| --- | --- | --- | --- | --- |
| 1 | Top bar (sticky) | Terang | Kiri “Kelompok 6”, tengah judul proyek, kanan tautan Coba / Cara kerja / Performa / Tim | Tautan aktif ditandai garis bawah mengikuti posisi gulir |
| 2 | Hero | Terang | Judul tiga baris “KLASIFIKASI / KOMENTAR / LAYANAN PEMERINTAH” ≈140 px, subjudul, keterangan “Mini Project NLP Part 2”, tautan “Coba sekarang” | Stempel ukuran besar miring di dekat judul sebagai pratinjau |
| 3 | Coba sendiri | Gelap (#14171A) | Konsol percakapan (bagian 5, 7) | Satu-satunya blok gelap selain footer |
| 4 | Cara kerja | Terang | Empat langkah dari satu kalimat contoh: Teks masuk → Praproses (token) → Model (skor tiap kelas) → Label | Isi diambil dari satu run model sebenarnya, disimpan di `examples.json` |
| 5 | Performa model | Terang | Tab Bi-LSTM / IndoBERT / Part 1 (SVM); empat metrik bergulir; matriks konfusi 5×5; tabel perbandingan | Data dari `metrics.json`; angka asli, bukan placeholder |
| 6 | Tim dan pembimbing | Terang | Kiri “Dibimbing oleh” (Nur Khofifah Sirajuddin, S.Kom.; A. Eka Reski Wahyunengsi). Kanan “Disusun oleh Kelompok 6”: tiga baris nomor, nama besar, NIM rata kanan, baris peran kecil | NIM: 60200124038, 60200124045, 60200124012 |
| 7 | Kategori | Terang | Satu baris lima kategori dipisah tanda bintang cobalt | Statis, bukan marquee |
| 8 | Footer | Gelap | “Mini Project NLP Part 2 · Teknik Informatika · UIN Alauddin Makassar · 2026” dan “Kembali ke atas” |  |

Semua teks antarmuka berbahasa Indonesia. Nada bahasa: sopan ringan (tanpa slang, tanpa seruan), keputusan akhir ada di bagian 18.

**Nama dan peran tim:** nama dan NIM sudah final. Peran tiap anggota belum ditentukan; diisi setelah pembagian kerja disepakati (bagian 19).

## 7. Spesifikasi komponen interaktif

Komponen referensi ditulis ulang dalam JavaScript biasa (ES modules) dan CSS; tidak ada React, Tailwind, atau library animasi. Hanya `transform` dan `opacity` yang dianimasikan, kecuali lebar chip model dan lebar input.

### 7.1 Prompt input (acuan: ai-chat-input)

- **Dua bentuk.** Pill tertutup: lebar maks 360 px, tinggi 48 px, hanya placeholder “Tulis komentar tentang layanan pemerintah...”. Terbuka: lebar maks 720 px, tinggi 116 px bertambah mengikuti isi (textarea 68–160 px). Transisi lebar dan tinggi 400 ms, `cubic-bezier(.22,1,.36,1)`, tanpa overshoot. Saat mengetik, tinggi berubah 150 ms.
- **Membuka:** klik, fokus, atau mulai mengetik. **Menutup:** kehilangan fokus saat kosong, atau Esc saat kosong.
- **Pengiriman:** Enter mengirim, Shift+Enter baris baru. Teks dipangkas spasi ujungnya; panjang maks 1000 karakter (`maxlength`).
- **Baris kontrol bawah (kiri ke kanan):** chip Model, chip Penjelasan, tombol + Contoh; di kanan penghitung kata dan tombol utama.
- **Tombol utama** bertulisan “Proses / Prediksi” dengan ikon panah kanan (bukan ikon saja, karena itu syarat soal). Nonaktif bila teks kosong atau ada permintaan berjalan; saat berjalan tulisannya “Memproses...”.
- **Penghitung:** “n kata”, diperbarui tiap input. Di atas 900 karakter berubah menjadi “n/1000 karakter”.
- **Petunjuk lunak:** bila kurang dari 3 kata, tampil “Teks pendek, hasil bisa kurang stabil.” (tidak memblokir).

**Chip Model.** Isi: titik status + nama model dengan efek *morphing text*: lebar chip mengikuti lebar teks baru (diukur lewat elemen tersembunyi, transisi 300 ms), teks lama memudar dan teks baru masuk dengan fade + skala 0,95→1. Klik membuka menu ke atas berisi dua pilihan (IndoBERT, Bi-LSTM). Setiap pilihan memuat nama dan satu baris keterangan (mis. “Transformer · siap” / “LSTM dua arah · memuat”). Sorotan hover berupa satu elemen yang bergeser antar baris (300 ms). Menu dapat dioperasikan keyboard (↑ ↓ Enter Esc), memakai `aria-expanded` dan `role=listbox`. Pilihan model berlaku untuk kiriman berikutnya, bukan untuk giliran yang sudah ada.

**Chip Penjelasan** (pengganti “effort”). Klik berputar: **Mati** → **Cepat** → **Lengkap**. Mati: tidak memanggil `/api/explain` (hasil muncul tanpa wordcloud). Cepat: maks 20 kata dianalisis. Lengkap: maks 40 kata. Ikon tiga batang menyala sesuai level (0, 2, 3 batang). Bawaan: Lengkap di GPU, Cepat di CPU (ditentukan dari `/api/models`). Pilihan disimpan di `localStorage` (dibungkus try/catch).

**+ Contoh.** Membuka popover berisi lima kategori. Memilih satu mengisi textarea dengan satu contoh **dari data uji** (acak dari tiga contoh per kategori di `examples.json`), fade 150 ms, fokus dipindah ke textarea, tidak langsung dikirim.

### 7.2 Angka bergulir (acuan: sliding-number)

- **Markup:** satu `<span class="sn" aria-label="93,4 persen">`; di dalamnya satu kolom per digit (`overflow:hidden`, tinggi 1em) berisi strip sepuluh angka 0–9; pemisah desimal (koma) dan satuan statis. Kolom `aria-hidden`.
- **Gerak:** strip digeser dengan `transform: translateY(-d × 1em)`, 650 ms, `cubic-bezier(.22,1,.36,1)`, jeda 40 ms antar digit dari kiri ke kanan. Muncul pertama: dari 0 ke nilai akhir. Berubah nilai: bergulir dari posisi sekarang (tanpa memutar lewat sisi lain 9→0).
- **Format:** locale `id-ID`: koma desimal, satu desimal untuk persen (93,4%), bilangan bulat untuk milidetik (540 ms). Bila jumlah digit berubah (mis. 9,8% → 10,2%), komponen dibangun ulang dengan fade 150 ms.
- **Dipakai di:** probabilitas, waktu inferensi, persen di tiap bar chart, empat metrik di bagian Performa, kolom tabel perbandingan.
- **Reduced motion:** nilai akhir ditampilkan langsung tanpa transisi.

### 7.3 Loading (acuan: message-loading dan ai-text-loading)

- **Titik melompat:** SVG tiga lingkaran 24 × 24 `currentColor` dengan animasi SMIL `animate cy` 0,6 s, jeda 0,1 s antar titik, persis seperti referensi (tanpa JavaScript). Muncul **hanya bila permintaan prediksi lebih dari 200 ms**, supaya tidak berkedip pada hasil cepat.
- **Teks shimmer:** teks tebal dengan gradasi yang bergerak (`background-clip: text`, `background-size: 200% 100%`, animasi `background-position` 2,5 s linear tanpa henti). Teks berganti tiap 1500 ms dengan fade + geser vertikal 12 px (300 ms). Gradasi di sini hanya mengisi teks, bukan dekorasi latar.
- **Teks mengikuti tahap nyata**, bukan kata acak:

| Tahap | Teks (bergantian bila lebih dari satu) |
| --- | --- |
| Menunggu `/api/predict` | Membaca teks... → Menghitung probabilitas... |
| Menunggu `/api/explain` | Menimbang pengaruh kata... |
| Model belum dimuat (503) | Memuat model... |

- Tidak ada penundaan buatan. Bila hasil datang cepat, loading tidak sempat tampil.
- **Reduced motion:** teks statis berwarna redup, titik tidak bergerak.

### 7.4 Stempel “TERKLASIFIKASI”

Bingkai ganda cobalt (garis luar 1 px, celah 3 px, garis dalam 1 px), huruf kapital kecil dengan jarak huruf lebar, baris kedua kecil berisi nama model. Miring −5°. Diposisikan absolut di pojok kanan atas label sehingga tidak turun baris walau label dua baris (“PELAYANAN ADMINISTRASI”). Mendarat sekali: dari skala 1,12 dan transparan ke skala 1 dan penuh, 350 ms, tertunda 250 ms setelah label. Pada hasil Ragu, garis stempel putus-putus. Di konsol gelap warnanya #7C8CFF.

### 7.5 Confidence chart

- Lima baris urut dari tertinggi: label kiri, persen kanan (angka bergulir), bar `div` setinggi 12 px.
- Bar tertinggi solid aksen, lainnya abu muda. Lebar tumbuh dari 0 dalam 500 ms; jeda 60 ms per baris, **baris tertinggi mendarat paling akhir**.
- Garis putus-putus vertikal di 60% dengan teks kecil “batas yakin 60%” (pada giliran pertama; giliran berikutnya hanya garisnya).
- Hover baris: persen tepat (dua desimal) di tooltip `title`.

### 7.6 Probabilitas dan penanda yakin/ragu

Angka besar di baris label. Pill **Yakin** bila prob ≥ 0,60, **Ragu** bila < 0,60 (garis abu, bukan aksen). Pada Ragu, tampil satu baris abu “Model belum yakin. Bacalah hasil ini dengan hati-hati.” dan “Pilihan kedua: *kelas* nn,n%”.

### 7.7 Wordcloud dan kalimat ter-highlight

- **Kalimat ter-highlight:** teks asli pengguna dengan tiap kata dibungkus `<mark>`; kata ber-bobot tinggi berlatar aksen transparan lebih pekat (alpha 0,15 + 0,6 × bobot ternormalisasi). Kata tanpa pengaruh tidak diberi latar.
- **Wordcloud:** hanya Inter, satu keluarga huruf. Lima tingkat ukuran (16 / 20 / 26 / 34 / 44 px) dan ketebalan (400 / 500 / 600 / 700 / 800). Kata terkuat aksen; lainnya warna teks atau abu. Urut dari bobot terbesar, rata tengah, `flex-wrap`. Maksimum 10 kata; kata dengan penurunan skor di bawah 0,5 poin persentase tidak ditampilkan.
- **Tautan hover:** menyorot kata di wordcloud menyorot kata yang sama di kalimat, dan sebaliknya. Tooltip: “Dihapus: skor turun 31,2 poin”.
- **Bila tidak ada kata dominan:** “Tidak ada satu kata yang dominan; pengaruhnya tersebar.” (jujur, bukan dikarang).
- **Keterangan:** “Ukuran kata = seberapa besar kata itu menurunkan skor jika dihapus.” dengan tombol info (i) berisi: “Ini mengukur pengaruh kata pada skor, bukan arti kata. Kata yang sering berpasangan dapat saling menutupi.”
- **Teks panjang:** bila lebih dari batas kata, tampil “Hanya 40 kata pertama yang dianalisis.”
- **Saat menunggu:** kerangka abu berdenyut (opacity 0,5→1, 1,2 s) dan teks shimmer “Menimbang pengaruh kata...”.

### 7.8 Giliran yang mengerut

Giliran lama berubah menjadi satu baris: label (huruf kecil kapital), probabilitas, potongan 60 karakter teks, chevron. Klik membuka kembali dengan tinggi beranimasi 250 ms. Elemen fokus dapat dijangkau keyboard (`button`, `aria-expanded`).

### 7.9 Bagian Performa model

Tab tiga pilihan (Bi-LSTM, IndoBERT, Part 1 SVM). Berganti tab: empat angka (accuracy, precision, recall, F1 macro) bergulir ke nilai tab baru; matriks konfusi 5×5 berupa `div` grid dengan kepekatan latar sebanding proporsi baris; hover sel menampilkan jumlah dan menyorot baris dan kolomnya. Di bawahnya tabel perbandingan Part 1 vs Part 2 (kolom: model, accuracy, F1 macro, lama training, ukuran, latensi CPU) dan satu paragraf alasan ilmiah yang ditulis tim.

## 8. Alur interaksi dan state

Setiap giliran punya status sendiri, dan galat hanya memengaruhi bagian yang gagal; hasil yang sudah tampil tetap ada.

&#91;embedded content: status satu giliran · 4 status utama, 3 jalur galat\]

Bagian yang terlihat pada tiap status:

| Status | Yang terlihat | Kontrol |
| --- | --- | --- |
| Kosong (belum ada giliran) | Satu baris pengantar dan lima chip contoh | Input pill; tombol Proses / Prediksi nonaktif |
| Menunggu | Input terbuka atau pill | Tombol aktif bila ada teks |
| Memprediksi | Gelembung pengguna; blok hasil kosong; titik loading bila lebih dari 200 ms; teks “Membaca teks...” lalu “Menghitung probabilitas...” | Tombol “Memproses...” nonaktif |
| Menjelaskan | Label, stempel, angka bergulir, chart; area wordcloud berisi kerangka abu dan “Menimbang pengaruh kata...” | Input sudah boleh diisi, kiriman baru menunggu giliran ini selesai |
| Selesai | Kalimat ter-highlight dan wordcloud; giliran sebelumnya mengerut | Tombol aktif lagi |
| Galat | Pesan “Gagal memproses. Coba lagi.” dengan tautan “Coba lagi” di bawah input; gelembung pengguna tetap | Tautan mengirim ulang teks dan model yang sama |
| Penjelasan gagal | Label dan chart tetap; area wordcloud berisi “Gagal menghitung pengaruh kata.” dan tautan “Coba lagi” | Tautan hanya mengulang `/api/explain` |
| Memuat model (503) | Teks shimmer “Memuat model...”; permintaan diulang otomatis tiap `retry_after_ms` | Tombol nonaktif |

**Aturan:** hanya satu permintaan berjalan sekaligus; mengganti model saat ada permintaan berjalan hanya berlaku untuk kiriman berikutnya; permintaan usang dibatalkan dan jawabannya diabaikan; Esc menutup menu model atau popover contoh sebelum menutup input.

## 9. Spesifikasi motion

Semua gerak berdurasi 150–650 ms, sekali jalan, tanpa gerak latar yang berulang selain teks shimmer dan titik loading yang hanya tampil saat menunggu. Easing bawaan: `cubic-bezier(.22,1,.36,1)`.

| Elemen | Pemicu | Properti | Durasi | Jeda / catatan |
| --- | --- | --- | --- | --- |
| Input membuka/menutup | Fokus, ketik, blur kosong | `max-width`, tinggi | 400 ms | Tanpa overshoot |
| Chip model berganti teks | Pilih model | lebar, `opacity`, `scale` .95→1 | 300 ms | Lebar diukur dari elemen tersembunyi |
| Menu model | Klik chip | `opacity`, `translateY(8px)`, `scale` .97→1 | 200 ms | Sorotan hover bergeser 300 ms |
| Gelembung pengguna muncul | Kirim | `opacity`, `translateY(8px)` | 250 ms |  |
| Label raksasa | Prediksi tiba | `opacity`, `translateY(8px)` | 300 ms |  |
| Stempel mendarat | Setelah label | `opacity`, `scale` 1,12→1 | 350 ms | Tertunda 250 ms; sekali |
| Angka bergulir | Nilai tiba/berubah | `translateY` strip digit | 650 ms | Jeda 40 ms antar digit |
| Bar chart tumbuh | Prediksi tiba | `width` 0→nilai | 500 ms | Jeda 60 ms per baris, tertinggi paling akhir |
| Kata wordcloud muncul | Explain tiba | `opacity`, `translateY(6px)` | 250 ms | Jeda 50 ms per kata, terkuat dahulu |
| Highlight kalimat | Explain tiba | `background-color` | 400 ms | Bersamaan dengan wordcloud |
| Hover kata (cloud ↔ kalimat) | Pointer | warna, latar | 150 ms |  |
| Giliran mengerut/membuka | Giliran baru / klik | tinggi, `opacity` | 250 ms |  |
| Muncul saat gulir (Cara kerja, Performa, Tim) | Masuk viewport | `opacity`, `translateY(12px)` | 400 ms | `IntersectionObserver`, sekali per elemen |
| Chip, tombol, tautan | Hover | warna | 150 ms | Panah tombol bergeser 2 px |
| Ganti tab Performa | Klik tab | angka bergulir, matriks memudar | 650 / 200 ms |  |
| Titik loading | Menunggu >200 ms | SMIL `cy` | 600 ms berulang | Hanya selama menunggu |
| Teks shimmer | Menunggu | `background-position` | 2,5 s berulang; ganti teks 300 ms tiap 1,5 s | Hanya selama menunggu |

**Aturan umum**

- `prefers-reduced-motion: reduce`: semua transisi dimatikan, angka dan bar langsung ke nilai akhir, loading menjadi teks statis.
- Tidak ada paralaks gulir, efek kursor, atau animasi yang berulang di latar.
- Satu `requestAnimationFrame` per mulai animasi; tidak ada pustaka animasi.
- Animasi dihentikan (`animation-play-state: paused`) untuk elemen di luar layar.

## 10. Token visual dan aksesibilitas

Identitas: kertas hangat, tinta hitam, satu warna aksen cobalt, huruf display tebal rapat. Datar, garis 1 px, sudut 6 px, tanpa bayangan, tanpa foto atau ilustrasi, ikon SVG garis (gaya Lucide), tanpa emoji.

**Warna** (rasio kontras dihitung manual, perkiraan; diverifikasi ulang dengan alat saat build)

| Token | Nilai | Dipakai untuk | Kontras |
| --- | --- | --- | --- |
| `--paper` | #F6F4EF | Latar halaman terang |  |
| `--ink` | #14171A | Teks di terang; latar konsol dan footer | ≈16,5:1 di atas paper |
| `--grey` | #6B6F76 | Teks sekunder di terang | ≈4,6:1 di paper; ≈5,0:1 di putih |
| `--hairline` | #DAD7CF | Garis tipis di terang |  |
| `--card` | #FFFFFF | Kartu di terang (Performa) |  |
| `--accent` | #2B44FF | Tombol, bar teratas, tanda bintang, stempel (di terang) | ≈5,7:1 di paper; putih di atasnya ≈6,2:1 |
| `--ink-2` | #1E2227 | Permukaan di konsol (gelembung, popover) |  |
| `--hairline-dark` | #2C3137 | Garis tipis di konsol |  |
| `--on-ink` | #F6F4EF | Teks di konsol |  |
| `--on-ink-muted` | #9A9FA6 | Teks sekunder di konsol | ≈6,8:1 di atas ink |
| `--accent-on-ink` | #7C8CFF | Teks, garis, stempel, kata terkuat di konsol | ≈6,1:1 di atas ink |

Aksen tetap satu warna; `--accent-on-ink` adalah tint warna yang sama untuk latar gelap, bukan warna kedua. Tombol utama di konsol memakai latar `--accent` dengan teks putih, karena itu elemen besar dan kontras putih/cobalt ≈6,2:1.

**Tipografi** (dua keluarga, dihosting lokal, `font-display: swap`)

| Peran | Keluarga | Desktop | Mobile |
| --- | --- | --- | --- |
| Hero | Bricolage Grotesque 800, kapital, leading 0,9 | `clamp(56px, 10vw, 140px)` | 42 px |
| Label prediksi | Bricolage Grotesque 800, kapital | `clamp(48px, 7vw, 96px)` | 40 px |
| Angka besar | Bricolage Grotesque 800, `tabular-nums` | sama dengan label | 40 px |
| Judul bagian | Bricolage Grotesque 800 | 36 px | 28 px |
| Isi | Inter 400/500 | 16/24 | 16/24 |
| Keterangan | Inter 400 | 14/20 | 14/20 |
| Label kecil (kapital) | Inter 600, jarak huruf 0,08 em | 11/16 | 11/16 |

**Jarak dan bentuk:** skala 8 px (8, 16, 24, 32, 48, 64, 96, 128). Radius 6 px (stempel 2 px, pill penuh). Garis 1 px. Titik henti: 1024, 768, 390 px; desain acuan 1440 px.

**Aksesibilitas**

- Area hasil memakai `aria-live="polite"`; angka bergulir punya `aria-label` berisi nilai akhir.
- Seluruh kontrol dapat dioperasikan keyboard; fokus terlihat: garis 2 px `--accent` (terang) atau `--accent-on-ink` (konsol), jarak 2 px.
- Target sentuh minimal 40 × 40 px di mobile.
- Warna tidak menjadi satu-satunya penanda: Yakin/Ragu memakai teks, stempel Ragu putus-putus, kata terkuat juga paling besar dan paling tebal.
- Bahasa dokumen `lang="id"`.

**Berkas huruf:** `BricolageGrotesque-Variable.woff2` dan `Inter-Variable.woff2` (subset Latin) di `static/fonts/`, di-preload; keduanya berlisensi terbuka (SIL OFL).

## 11. Pipeline model di Kaggle

Seluruh training berjalan di notebook Kaggle `training_kaggle.ipynb` dengan PyTorch saja; laptop hanya menjalankan inferensi. Satu seed (42) dipakai di semua tempat (`random`, `numpy`, `torch`, split).

### 11.1 Data dan split

1. Muat dataset Part 1 (lima kelas: Infrastruktur, Kesehatan, Pelayanan Administrasi, Pendidikan, Transportasi Publik). Jumlah data dan sebaran kelas dicatat di laporan (belum tercatat di dokumen ini: isi dari Part 1).
2. Hapus duplikat teks persis setelah normalisasi spasi dan huruf kecil; catat berapa baris terbuang. Tujuannya mencegah teks yang sama jatuh di train dan test.
3. Split stratified dua langkah dengan `random_state=42`: ambil test 15%, lalu validation 15/85 dari sisanya, menghasilkan 70 / 15 / 15.
4. Simpan indeks tiap bagian ke `split_indices.json` dan peta label ke `label_map.json`. Semua model dan baseline dievaluasi pada test yang sama.
5. Bila rasio kelas terbesar : terkecil melebihi 2:1, pakai bobot kelas pada loss untuk kedua model dan catat bobotnya.
6. Data test dipakai **sekali**, setelah semua pemilihan model dan hyperparameter selesai.

### 11.2 Praproses (satu fungsi, dua tempat)

- `preprocess.py` memuat dua fungsi: `for_bilstm(text)` (pipeline Part 1: cleaning, stopword, stemming, atau versi lebih ringan bila terlalu lambat) dan `for_indobert(text)` (hanya merapikan spasi dan mengganti penanda `[MENTION]` dengan kata netral, usulan “pengguna”; tanpa stemming dan tanpa penghapusan stopword).
- File yang **sama persis** disalin ke notebook dan ke `part2/preprocess.py`. Setiap aturan dicatat di `config.json` model. Perbedaan praproses antara training dan server adalah sumber galat paling umum, sehingga dijaga dengan tes contoh baku (bagian 16).

### 11.3 Bi-LSTM

| Komponen | Nilai awal (final dicatat di `config.json`) |
| --- | --- |
| Kosakata | Dari train saja, `min_freq` 2, `<PAD>`=0, `<UNK>`=1 |
| Panjang urutan | Persentil ke-95 panjang token train, dibulatkan, maks 100 |
| Embedding | 100 dimensi, inisialisasi dari Word2Vec Part 1 (kata di luar Word2Vec: acak, std 0,1), ikut dilatih |
| Lapisan | 1 lapis Bi-LSTM, 128 unit per arah, max-pooling berpenutup (*masked*) sepanjang waktu |
| Dropout | 0,2 setelah embedding, 0,4 sebelum dense |
| Keluaran | Dense 5 kelas (logit; softmax dihitung saat inferensi) |
| Loss / optimizer | Cross-entropy (berbobot bila perlu) / Adam, learning rate 1e-3, weight decay 1e-5, *gradient clipping* 1,0 |
| Batch / epoch | Batch 64, maks 30 epoch |
| Penghentian | *Early stopping* patience 4 pada validation loss; `ReduceLROnPlateau` faktor 0,5, patience 2 |

Evaluasi: accuracy, precision, recall, F1 (macro dan weighted), classification report per kelas, confusion matrix, kurva loss dan accuracy train vs validation per epoch.

### 11.4 IndoBERT

| Komponen | Nilai |
| --- | --- |
| Model dan tokenizer | `indobenchmark/indobert-base-p1` (`AutoTokenizer`, `AutoModelForSequenceClassification`, 5 label) |
| Panjang maks | 128 token (periksa persentil ke-95 token; bila lebih kecil, turunkan), padding dinamis |
| Optimizer | AdamW, learning rate 2e-5, weight decay 0,01, *warmup* 10% lalu turun linear |
| Batch / epoch | Batch 16 (akumulasi gradien 2), 4 epoch |
| Presisi | fp16 di GPU Kaggle |
| Pemilihan | Evaluasi tiap epoch pada validation; simpan checkpoint dengan F1 macro tertinggi |

Evaluasi: accuracy, F1, classification report, confusion matrix, dan kurva loss validasi per epoch.

### 11.5 Baseline Part 1 yang adil

Accuracy Part 1 (0,8831) berasal dari split 80:20. Agar perbandingan adil, TF-IDF + LinearSVC **dilatih ulang pada train 70%** dan dievaluasi pada test 15% yang sama. Tabel akhir memuat dua baris Part 1: angka yang dilaporkan dulu dan angka hasil latih ulang.

### 11.6 Artefak, pencatatan, dan alasan ilmiah

- Artefak: `models/bilstm/` (`model.pt`, `vocab.json`, `config.json`), `models/indobert/` (bobot, tokenizer, `config.json`), `static/data/metrics.json`, `static/data/examples.json`, `static/data/label_map.json`. Ukuran tiap berkas dicatat.
- Dicatat per model: lama training (detik, jenis GPU), jumlah parameter, ukuran berkas (MB), hyperparameter. Latensi inferensi diukur nanti di laptop (bagian 15).
- `examples.json`: tiga komentar per kategori dari **data test** (acak dengan seed 42, 8–40 kata), ditambah satu contoh yang diprediksi Ragu untuk demonstrasi state itu, serta hasil satu run lengkap yang dipakai bagian Cara kerja.
- Cadangan: bila inferensi IndoBERT terlalu lambat di laptop, ganti dengan `indobenchmark/indobert-lite-base-p1` (diizinkan soal); keputusan setelah diukur, bukan sebelumnya.
- Alasan ilmiah di laporan ditulis sebagai **hipotesis yang diperiksa dengan hasil**, bukan klaim: (a) TF-IDF mengabaikan urutan dan konteks kata, Bi-LSTM menangkapnya; (b) embedding Word2Vec bersifat statis, sedangkan IndoBERT memberi representasi kontekstual yang sudah dilatih awal pada korpus besar bahasa Indonesia (Indo4B); (c) bila selisih kecil, jelaskan kemungkinan penyebabnya: data kecil, kelas mudah dipisahkan lewat kata kunci, atau noise label.

## 12. Backend dan kontrak API

Backend Flask satu proses, hanya mendengarkan `127.0.0.1`, dengan empat endpoint dan satu halaman. Prediksi dan penjelasan dipisah supaya label dan chart tampil cepat dan wordcloud menyusul.

| Method | Path | Fungsi |
| --- | --- | --- |
| GET | `/` | `index.html` |
| GET | `/api/models` | Daftar model, status, batas, label, ambang |
| POST | `/api/predict` | Satu forward pass: label, probabilitas, waktu |
| POST | `/api/explain` | Pengaruh kata lewat occlusion |
| GET | `/api/health` | `{"status":"ok"}` untuk uji |

Metrik evaluasi dibaca langsung dari berkas statis `/static/data/metrics.json`, tanpa endpoint.

### 12.1 `GET /api/models`

```json
{
  "device": "cpu",
  "threshold": 0.60,
  "max_chars": 1000,
  "explain_limits": {"cepat": 20, "lengkap": 40},
  "labels": ["Infrastruktur","Kesehatan","Pelayanan Administrasi","Pendidikan","Transportasi Publik"],
  "models": [
    {"id":"indobert","name":"IndoBERT","ready":true,"kind":"Transformer","size_mb":0},
    {"id":"bilstm","name":"Bi-LSTM","ready":true,"kind":"LSTM dua arah","size_mb":0}
  ]
}
```

### 12.2 `POST /api/predict`

```json
// permintaan
{"text": "Daftar online puskesmas selalu gagal, aplikasinya error terus sebelum jam buka", "model": "indobert"}

// jawaban 200
{
  "model": "indobert",
  "label": "Kesehatan",
  "label_id": 1,
  "prob": 0.934,
  "probs": [{"label":"Kesehatan","prob":0.934}, {"label":"Pelayanan Administrasi","prob":0.038}],
  "low_confidence": false,
  "ms": 540,
  "cached": false
}
```

`probs` memuat kelima kelas, urut menurun. `ms` hanya waktu forward pass di server. `low_confidence` = `prob < threshold`.

### 12.3 `POST /api/explain`

```json
// permintaan
{"text": "Daftar online puskesmas selalu gagal ...", "model": "indobert", "max_words": 40}

// jawaban 200
{
  "model": "indobert",
  "target_label": "Kesehatan",
  "base_prob": 0.934,
  "words": [
    {"i": 0, "word": "Daftar", "weight": 0.021, "norm": 0.07},
    {"i": 2, "word": "puskesmas", "weight": 0.312, "norm": 1.0}
  ],
  "analyzed": 11,
  "truncated": false,
  "ms": 1800,
  "method": "occlusion",
  "cached": false
}
```

- `words` memuat semua kata yang dianalisis menurut urutan teks (`i` = indeks kata). `weight` = `base_prob` − probabilitas kelas yang sama tanpa kata itu (boleh negatif). `norm` = `max(weight,0)` dibagi bobot positif terbesar; 0 bila tak ada yang positif.
- `max_words` hanya boleh 20 atau 40. `truncated` = true bila kata melebihi batas.

### 12.4 Galat

Bentuk tunggal: `{"error": {"code": "...", "message": "..."}}`.

| HTTP | Kode | Penyebab | Pesan ke pengguna |
| --- | --- | --- | --- |
| 400 | `BAD_REQUEST` | Bukan JSON / field kurang | Gagal memproses. Coba lagi. |
| 400 | `EMPTY_TEXT` | Teks kosong setelah dipangkas | Teks tidak boleh kosong. |
| 400 | `TEXT_TOO_LONG` | Lebih dari 1000 karakter | Teks terlalu panjang (maks 1000 karakter). |
| 400 | `BAD_MODEL` | `model` bukan `indobert`/`bilstm` | Model tidak dikenal. |
| 503 | `MODEL_LOADING` | Model belum siap; memuat `retry_after_ms` | Memuat model... (UI mengulang otomatis) |
| 500 | `INTERNAL` | Kesalahan tak terduga | Gagal memproses. Coba lagi. |

### 12.5 Inferensi dan optimasi di server

1. **Registry model** memuat tiap model sekali. Perangkat: `cuda` bila `torch.cuda.is_available()`, selain itu `cpu`. fp16 hanya di CUDA.
2. **Pemuatan:** bawaan memuat kedua model saat server menyala lalu melakukan satu prediksi pemanasan, dan baru mendengarkan setelah siap, sehingga UI tidak pernah melihat 503. Mode `LAZY_INDOBERT=1` memuat IndoBERT saat pertama dipilih (jalur 503 dipakai di sini).
3. `torch.inference_mode()`, `model.eval()`, padding dinamis, `max_length` 128.
4. **Occlusion dalam satu batch:** pecah teks menjadi kata (`\S+`), maks `max_words`; buat satu varian per kata dengan kata itu dibuang; satu forward batch untuk semua varian; probabilitas dasar diambil dari cache hasil `/api/predict`. Bila GPU kehabisan memori, batch dipecah per 16.
5. **Bi-LSTM:** praproses dijalankan per varian; hasil stemming per kata di-cache (`lru_cache`) agar tidak mengulang.
6. **Cache LRU** 256 entri, kunci `(model, teks ternormalisasi, jenis, max_words)`.
7. **Satu kunci (`threading.Lock`) per model** agar permintaan bersamaan tidak berebut CPU; Flask `threaded=True`.
8. Klien membatalkan permintaan usang dengan `AbortController` dan mengabaikan jawaban yang bukan milik giliran aktif.

### 12.6 Keamanan dan batas

- Teks pengguna tidak pernah dimasukkan lewat `innerHTML`; semua ditampilkan dengan `textContent` atau node DOM (mencegah XSS lewat komentar).
- Ukuran badan permintaan maks 8 KB; tanpa CORS; log server hanya mencatat panjang teks, bukan isinya.
- Konstanta di `config.py`: `THRESHOLD=0.60`, `MAX_CHARS=1000`, `EXPLAIN_LIMITS`, `CACHE_SIZE=256`.

## 13. Arsitektur frontend

Frontend memakai ES modules langsung dari `static/js/` tanpa bundler; satu `<script type="module" src="/static/js/main.js">` di akhir `index.html`.

```text
part2/
  app.py                  # Flask: rute, registry model, cache
  config.py               # THRESHOLD, MAX_CHARS, EXPLAIN_LIMITS, CACHE_SIZE
  preprocess.py           # sama persis dengan notebook
  inference.py            # predict(), explain() (occlusion)
  requirements.txt
  run.bat
  bench.py                # ukur latensi predict/explain (p50, p95)
  tests/                  # pytest: preprocess, API
  models/
    bilstm/               # model.pt, vocab.json, config.json
    indobert/             # bobot, tokenizer, config.json
  templates/index.html
  static/
    css/  tokens.css  base.css  console.css  sections.css  motion.css
    js/
      main.js             # inisialisasi, pengikat modul
      api.js              # fetch + AbortController + penanganan galat
      state.js            # state tunggal: model, penjelasan, giliran[]
      format.js           # angka id-ID, hitung kata
      components/
        prompt-input.js   # pill, textarea, tombol, penghitung
        model-chip.js     # chip + menu + morphing text
        sliding-number.js
        loading.js        # titik SMIL + teks shimmer
        turn.js           # gelembung + blok hasil + mengerut
        confidence-bars.js
        wordcloud.js      # wordcloud + kalimat ter-highlight
        performance.js    # tab, matriks konfusi, tabel
        reveal.js         # IntersectionObserver
    fonts/                # Bricolage Grotesque, Inter (woff2)
    data/                 # metrics.json, examples.json, label_map.json
  notebooks/training_kaggle.ipynb
```

**State tunggal** (`state.js`):

```js
{
  model: 'indobert',            // pilihan untuk kiriman berikutnya
  explainMode: 'lengkap',       // 'mati' | 'cepat' | 'lengkap'
  models: { indobert: {ready}, bilstm: {ready} },
  turns: [ { id, text, model, status, predict, explain, collapsed, error } ],
  pending: null                 // id giliran yang sedang berjalan
}
```

`status` giliran: `predicting` → `explaining` → `done`, atau `error`. Komponen membaca state dan merender ulang bagiannya sendiri; tidak ada kerangka kerja, hanya fungsi `render(turn)` per komponen dan satu `dispatch(action)` sederhana.

**Alur kiriman:** tombol → `dispatch(submit)` → buat giliran (`predicting`), tampilkan gelembung → `api.predict` → isi label, angka, chart (`explaining`) → bila `explainMode` bukan `mati`, `api.explain` → isi kalimat dan wordcloud (`done`). Giliran usang (id berbeda) diabaikan.

**Aturan kode:** teks pengguna hanya lewat `textContent`; setiap `localStorage` dibungkus try/catch; tidak ada variabel global selain modul; semua teks antarmuka dikumpulkan di satu berkas `strings.js` agar mudah diperiksa.

**Dukungan peramban:** Chrome/Edge dan Firefox versi terbaru, Safari versi terbaru dikurangi satu. Fitur yang dipakai: ES modules, custom properties CSS, `background-clip: text`, SMIL, `IntersectionObserver`, `:focus-visible`, `Intl.NumberFormat`.

## 14. Environment dan dependency

Environment dibuat paling optimal dulu: satu framework (PyTorch), build yang sesuai perangkat keras, semua aset lokal.

1. **Python 3.11**, virtual environment `.venv` di folder `part2/`.
2. **Cek GPU:** `nvidia-smi`. Bila ada GPU NVIDIA, pasang PyTorch build CUDA dari indeks resmi PyTorch (ukuran unduhan besar, beberapa GB) sehingga inferensi otomatis ke GPU. Bila tidak ada, pasang build CPU (lebih kecil). Perintah pasti diambil dari halaman pemasangan PyTorch saat setup, karena versi CUDA berubah.
3. **Paket utama:** `flask`, `torch`, `transformers`, `numpy`. Tambahan seperlunya: `sastrawi` (bila Bi-LSTM memakai stemming), `pytest` untuk tes. Tidak memakai TensorFlow, `accelerate`, atau Node.
4. **Versi dikunci** di `requirements.txt` (`pip freeze` setelah semuanya berjalan) agar bisa dipasang ulang di laptop dosen.
5. **Aset offline:** huruf dan data di `static/`; tidak ada CDN, tidak ada font Google saat berjalan. Unduh huruf sekali saat pengembangan.
6. **`run.bat`:** aktifkan `.venv`, jalankan `python app.py`, dan buka `http://127.0.0.1:5000` di peramban setelah server siap.

```bat
@echo off
cd /d %~dp0
call .venv\Scripts\activate
start "" http://127.0.0.1:5000
python app.py
pause
```

Catatan: `start` membuka peramban sebelum model selesai dimuat; halaman menunggu dan menampilkan “Memuat model...” lewat `/api/models` sampai siap, jadi urutan ini aman.

**Pengembangan yang tidak butuh model:** `app.py` mendukung `FAKE_MODELS=1` yang mengembalikan jawaban tiruan berbentuk sama dengan API asli, supaya frontend dapat dibangun dan diuji sebelum training selesai. Mode ini tidak dipakai saat demo.

## 15. Target performa dan optimasi

Target berikut **diukur saat build** dengan `bench.py` (20 kali tiap kasus, laporkan median dan persentil ke-95); angka bukan janji.

| Kasus | Target CPU | Target GPU |
| --- | --- | --- |
| `/api/predict`, IndoBERT, teks 20 kata | < 1 detik | < 100 ms |
| `/api/predict`, Bi-LSTM | < 100 ms | < 50 ms |
| `/api/explain`, 40 kata, IndoBERT | beberapa detik | < 1 detik |
| `/api/explain`, 40 kata, Bi-LSTM | < 1 detik | < 500 ms |
| Halaman: aset statis tanpa model | < 500 KB | sama |
| Gerak | 60 fps di laptop biasa (hanya `transform` dan `opacity`) | sama |

**Urutan optimasi** (ukur dulu, terapkan berurutan, berhenti saat cukup):

1. GPU otomatis bila tersedia, fp16 di GPU.
2. Model dimuat sekali saat server menyala, ditambah satu prediksi pemanasan.
3. `torch.inference_mode()`, `max_length` 128, padding dinamis.
4. Occlusion dalam satu batch, bukan satu per satu.
5. Cache LRU untuk pasangan (model, teks).
6. Hanya bila CPU saja dan masih lambat: *quantization* int8 dinamis (`torch.quantization.quantize_dynamic` pada lapisan Linear) atau pindah ke IndoBERT-lite. Bila dipakai, evaluasi ulang accuracy di data test dan catat selisihnya.

**Pada sisi klien:** tidak ada pustaka, `will-change` hanya di elemen yang sedang beranimasi, animasi dijeda di luar layar, gambar tidak ada, huruf di-preload.

## 16. Pengujian dan kriteria penerimaan

Pengujian ada empat lapis: tes unit (`pytest`) untuk praproses dan API, pengukuran `bench.py`, daftar periksa manual UI, dan uji di mesin kedua. Produk dinyatakan selesai bila seluruh kriteria P0 dan P1 di bawah lolos.

| ID | Kriteria | Cara uji |
| --- | --- | --- |
| AC-U1 | Kotak input bisa diketik; Enter mengirim, Shift+Enter baris baru; membuka dan menutup sesuai 7.1 | Manual |
| AC-U2 | Tombol bertulisan “Proses / Prediksi”; nonaktif saat kosong atau sedang berjalan | Manual |
| AC-U3 | Label tampil kapital; stempel tidak turun baris untuk “PELAYANAN ADMINISTRASI” di lebar 1440 dan 390 px | Manual, dua lebar |
| AC-U4 | Probabilitas berformat “93,4%”; jumlah `probs` = 100% ± 0,1; pill Yakin/Ragu sesuai ambang 0,60 | Manual + tes API |
| AC-U5 | Confidence chart (lima bar urut menurun) dan wordcloud tampil; wordcloud hanya berisi kata dari teks masukan | Manual |
| AC-U6 | Ganti model: giliran berikutnya memakai model baru dan tiap giliran menampilkan nama model yang benar | Manual |
| AC-U7 | Penjelasan “Mati” tidak memanggil `/api/explain` | Tab jaringan peramban |
| AC-U8 | Server dimatikan: muncul “Gagal memproses. Coba lagi.” dan tautan “Coba lagi” yang mengulang kiriman | Manual |
| AC-U9 | Titik loading hanya tampil bila prediksi > 200 ms; teks shimmer tampil saat menunggu explain | Manual, dengan jeda buatan di mode `FAKE_MODELS` |
| AC-U10 | Dengan `prefers-reduced-motion`, angka dan bar langsung ke nilai akhir, tanpa shimmer | Manual (setelan OS) |
| AC-U11 | Lebar 390 px: semua bagian ada, tanpa gulir horizontal, target sentuh ≥ 40 px | Manual, mode perangkat |
| AC-U12 | Seluruh alur dapat dijalankan dengan keyboard; fokus selalu terlihat | Manual |
| AC-M1 | Split 70/15/15 (±1 baris), stratified (selisih proporsi kelas antar bagian ≤ 1 poin persentase), indeks tersimpan, tak ada teks sama di train dan test | Sel pemeriksa di notebook |
| AC-M2 | `metrics.json` Bi-LSTM memuat hyperparameter, accuracy, precision, recall, F1, confusion matrix, riwayat loss/accuracy | Periksa berkas |
| AC-M3 | `metrics.json` IndoBERT memuat tokenizer, hyperparameter, accuracy, F1, classification report, confusion matrix | Periksa berkas |
| AC-M4 | Tabel perbandingan memuat Part 1 (dilaporkan), Part 1 (latih ulang), Bi-LSTM, IndoBERT: accuracy, F1 macro, lama training, ukuran, latensi CPU, dan alasan ilmiah | Periksa laporan dan halaman |
| AC-M5 | Keluaran `preprocess.py` di server sama dengan di notebook untuk 20 contoh baku | `pytest` golden test |
| AC-M6 | Probabilitas dari server untuk 20 contoh test cocok dengan notebook (selisih ≤ 1e-3 fp32; ≤ 1e-2 fp16) | Skrip pembanding |
| AC-A1 | Semua respons dan kode galat sesuai bagian 12 | `pytest` dengan Flask test client |
| AC-A2 | Bobot occlusion satu contoh cocok dengan hitungan manual (probabilitas dasar − probabilitas tanpa kata) | Satu kali, dicatat di laporan |
| AC-P1 | Latensi diukur dan dicatat per kasus di bagian 15; bila di luar target, optimasi diterapkan berurutan | `bench.py` |
| AC-E1 | `run.bat` menyalakan aplikasi di laptop lain tanpa internet; seluruh UI termasuk huruf tampil | Uji di mesin kedua |
| AC-D1 | Laporan Final.pdf, notebook, model, UI berjalan, dan Jurnal Mini Project lengkap | Daftar periksa bagian 19 |

**Contoh baku untuk AC-M5/M6:** 20 komentar dari data test (empat per kelas) beserta keluaran praproses dan probabilitas dari notebook, disimpan di `tests/golden.json`.

## 17. Risiko dan mitigasi

| Risiko | Dampak | Mitigasi |
| --- | --- | --- |
| IndoBERT lambat di CPU laptop | Penjelasan puluhan detik, demo terasa macet | Ukur dulu; urutan optimasi bagian 15; mode Penjelasan “Cepat” (20 kata); cadangan IndoBERT-lite |
| Praproses training berbeda dari server | Akurasi di aplikasi lebih rendah dari laporan | Satu `preprocess.py` yang sama, golden test AC-M5, perbandingan probabilitas AC-M6 |
| Kebocoran data (teks sama di train dan test) | Accuracy terlalu bagus, penguji curiga | Hapus duplikat sebelum split; cek AC-M1; test dipakai sekali |
| Kelas tidak seimbang | F1 macro jauh di bawah accuracy | Periksa sebaran; bobot kelas; laporkan F1 macro dan per kelas, bukan accuracy saja |
| Data kecil, kelas mudah dipisah dengan kata kunci | Selisih Part 1 vs Part 2 kecil | Tulis jujur di laporan beserta penyebab yang mungkin; jangan mengarang alasan |
| Occlusion menipu pada kata berpasangan (“force close”) | Wordcloud tampak tidak masuk akal | Keterangan (i) di UI; catat di pembahasan jurnal |
| Teks di luar lima bidang | Model tetap memilih satu kelas | Label Ragu, catatan di UI; dicatat sebagai keterbatasan |
| Stemming Sastrawi lambat untuk 40 varian | Explain Bi-LSTM lambat | Cache stem per kata; atau praproses Bi-LSTM versi ringan |
| Ukuran unduhan PyTorch CUDA besar, versi CUDA tidak cocok | Pemasangan gagal di laptop | Cek `nvidia-smi` dulu; fallback build CPU; versi dikunci di `requirements.txt` |
| Kuota GPU Kaggle habis | Training tertunda | Mulai training lebih awal; simpan checkpoint tiap epoch; Bi-LSTM dulu karena ringan |
| Memori model (IndoBERT sekitar setengah GB di fp32) | Laptop RAM kecil lambat | Muat IndoBERT malas (`LAZY_INDOBERT=1`); tutup aplikasi lain |
| Animasi terasa berat atau berlebihan | Kesan tidak nyaman, laptop tersendat | Hanya `transform`/`opacity`; semua gerak di tabel bagian 9; reduced-motion; bisa dimatikan lewat satu kelas CSS |
| Cobalt kurang kontras di konsol gelap | Teks sulit dibaca | Gunakan `--accent-on-ink` untuk teks dan garis tipis |
| Desain Stitch berbeda dari spesifikasi ini | Build tidak sesuai | PRD ini yang berlaku; hasil Stitch hanya acuan visual |

## 18. Keputusan terbuka

Tiga keputusan butuh jawaban tim (D1, D7, D8); sisanya memakai nilai bawaan sampai ada yang mengubahnya.

| ID | Keputusan | Nilai bawaan | Bila berubah | Butuh jawaban |
| --- | --- | --- | --- | --- |
| D1 | Cara membangun komponen 21st.dev | Ditulis ulang dalam HTML/CSS/JS biasa (bagian 7) | Memakai React + Vite apa adanya berarti perlu Node di mesin pengembang (mesin demo tetap hanya Flask karena hasil build statis), melanggar keputusan “tanpa Node”, dan menambah waktu setup | Ya |
| D2 | Tema | Halaman terang, konsol gelap | Terang penuh: konsol memakai kartu putih; gelap penuh: dua set token dan uji dua kali | Tidak |
| D3 | Model untuk wordcloud | Model yang dipilih di giliran itu | IndoBERT saja: Bi-LSTM tidak menampilkan wordcloud | Tidak |
| D4 | Nada bahasa | Sopan ringan, tanpa slang | Playful: ubah `strings.js` saja | Tidak |
| D5 | Mode bandingkan dua model | Tidak dikerjakan sebelum P0 dan P1 selesai | Ditambah sebagai tombol “Bandingkan” di tiap hasil | Tidak |
| D6 | Input suara | Tidak ada (butuh layanan cloud, bertentangan dengan offline) | — | Tidak |
| D7 | Peran tiap anggota dan tenggat tiap hasil | Usulan di bagian 19; tenggat diisi tim | Mengubah urutan kerja | Ya |
| D8 | Jumlah data dan sebaran kelas Part 1 | Dicatat dari notebook Part 1 | Menentukan perlu tidaknya bobot kelas | Ya |
| D9 | Mode Penjelasan awal | Lengkap bila ada GPU, Cepat bila CPU saja | Satu nilai tetap | Tidak |
| D10 | Attention map IndoBERT | Tidak | Tambahan hanya bila semua AC lolos dan waktu tersisa | Tidak |

## 19. Rencana kerja dan hasil akhir

Urutan: desain dan training berjalan bersamaan; backend dan frontend dimulai dengan `FAKE_MODELS=1` selagi training berjalan; penggabungan, pengukuran, dan laporan di akhir. Pembagian peran di bawah adalah **usulan** yang perlu disetujui tim (D7); ukuran S = setengah hari, M = satu hingga dua hari, L = tiga hari atau lebih.

| WP | Pekerjaan | Usulan pelaksana | Ukuran | Bergantung pada | Selesai bila |
| --- | --- | --- | --- | --- | --- |
| 1 | Desain Stitch v2 (Lampiran A) dan serah-terima token | Maharani | S | — | Semua layar terang dan mobile sesuai bagian 5–10 |
| 2 | Notebook: split, praproses bersama, baseline SVM ulang | Syukron | M | — | AC-M1, M5 (sisi notebook) |
| 3 | Training Bi-LSTM dan IndoBERT, `metrics.json`, `examples.json`, artefak | Syukron | L | 2 | AC-M2, M3, M4 (data) |
| 4 | Backend Flask, inferensi, occlusion, cache, tes | Dirham | M | Artefak (3) atau `FAKE_MODELS` | AC-A1, A2, M5, M6 |
| 5 | Frontend: token, hero, konsol, komponen interaktif, mobile | Maharani | L | 1; API (4) atau `FAKE_MODELS` | AC-U1–U12 |
| 6 | Bagian Performa model dan Cara kerja dari data nyata | Maharani + Syukron | M | 3, 5 | AC-M4 di halaman |
| 7 | Pengukuran latensi dan optimasi | Dirham | S | 3, 4 | AC-P1 |
| 8 | Uji penerimaan dan uji di mesin kedua tanpa internet | Semua | S | 1–7 | AC-E1, seluruh AC |
| 9 | Laporan Final.pdf dan Jurnal Mini Project | Semua, satu orang menyatukan | L | 3, 7, 8 | AC-D1 |

**Daftar hasil akhir**

- [ ] Laporan Final.pdf
- [ ] Notebook (`training_kaggle.ipynb` dan notebook baseline Part 1)
- [ ] Model (`models/bilstm/`, `models/indobert/`) beserta ukuran berkas
- [ ] UI berjalan (`part2/` dengan `run.bat`)
- [ ] Jurnal Mini Project

**Kerangka laporan:** (1) Pendahuluan dan tujuan; (2) Data, praproses, dan pembagian data; (3) Bi-LSTM: arsitektur, hyperparameter, hasil; (4) IndoBERT: tokenizer, fine-tuning, hasil; (5) Perbandingan Part 1 vs Part 2 dan alasan ilmiah; (6) Aplikasi: UI, API, tangkapan layar, hasil uji latensi; (7) Keterbatasan (occlusion, teks di luar domain, data); (8) Kesimpulan dan saran.

## Lampiran A. Prompt Stitch v2 (konsol percakapan)

Tempel di Stitch dengan semua layar mode terang dipilih (halaman utama, Kosong, Loading, Ragu, Error, Mobile). Black Mode lama tidak diikutkan. Prompt ini menggantikan prompt revisi sebelumnya; teks antarmuka tetap bahasa Indonesia.

```text
Revise ALL selected screens together so they stay consistent. Keep: warm off-white #F6F4EF page, ink #14171A, ONE cobalt accent #2B44FF, Bricolage Grotesque ExtraBold (uppercase, tight leading) + Inter only, flat surfaces, 1px hairline borders, 6px radius, no shadows, no photos or illustrations. Keep all Indonesian copy. Modify existing screens; do not add new ones.

PAGE ORDER (desktop 1440, content max 1100px, everything left-aligned on one edge): sticky top bar (Kelompok 6 | Klasifikasi Komentar Layanan Pemerintah | Coba, Cara kerja, Performa, Tim) -> hero (headline about 140px, three lines KLASIFIKASI / KOMENTAR / LAYANAN PEMERINTAH, a large cobalt double-outline stamp TERKLASIFIKASI rotated -5 degrees overlapping the headline) -> CONSOLE (new, dark) -> Cara kerja -> Performa model -> Tim dan pembimbing (light) -> categories row -> ink footer.

CONSOLE (section id=coba): a full-width ink #14171A block, 8px radius, 48px padding. Surface #1E2227, hairlines #2C3137, text #F6F4EF, muted text #9A9FA6. On this dark block use a lighter tint of the same cobalt, #7C8CFF, for text, thin lines and the stamp; filled buttons keep #2B44FF with white text. Inside, a chat-like conversation:
- Top right of the console: small ghost button "Bersihkan".
- A user message: right-aligned block on #1E2227, small label "ANDA - 11 kata - IndoBERT", the comment text below.
- An assistant result below it, no card background, hairline on top: row 1 = small label LABEL PREDIKSI (left) and "IndoBERT - 540 ms" (right); row 2 = giant label KESEHATAN (about 96px, off-white) with the probability 93,4% in the same display type on the right and a pill "Yakin"; the rotated double-outline stamp pinned to the label's top-right corner, never wrapping to its own line. Row 3 = CONFIDENCE CHART: 5 horizontal bars, 12px thick, label left, percent right, top bar solid cobalt, others dark grey, with a thin dashed vertical marker at 60% captioned "batas yakin 60%". Row 4 = the original comment with influential words highlighted inline (cobalt tint background, stronger = more influence), then a text-only word cloud (Inter only, five sizes 16-44px, strongest word in #7C8CFF), caption "Ukuran kata = seberapa besar kata itu menurunkan skor jika dihapus." with a small (i) icon.
- Older results collapsed into one row: small caps label, probability, 60-character snippet, chevron.
- At the bottom of the console, sticky, the prompt input styled like an AI chat composer: a rounded 24px dark pill (max 720px when expanded, 360px when collapsed) with the placeholder "Tulis komentar tentang layanan pemerintah...". Expanded state shows, left to right: a chip with a small status dot and the model name "IndoBERT" with a down chevron (opens a small menu upward listing IndoBERT and Bi-LSTM with one line of meta each), a chip "Penjelasan: Lengkap" with a three-bar icon, a chip "+ Contoh"; on the right the word counter "11 kata" and a cobalt button with TEXT "Proses / Prediksi" and an arrow icon (not icon only).
- Empty console: one quiet line "Tulis satu komentar warga. Model menebak bidang layanannya." and five example chips (the five categories) above the input.

STATES (separate screens): Kosong = empty console as above. Loading = user message plus the result with label, probability and chart filled; the word cloud area shows three bouncing dots and shimmering grey text "Menimbang pengaruh kata..." (no spinner), button reads "Memproses..." and is disabled. Ragu = label PELAYANAN ADMINISTRASI on two lines, probability 48,2%, grey outline pill "Ragu", dashed stamp, note "Model belum yakin. Bacalah hasil ini dengan hati-hati." and "Pilihan kedua: Infrastruktur 41,6%"; two bars close together; cloud words loket, dinas, antrean, gedungnya, kursinya, rusak, sempit. Error = under the input a thin-bordered inline message with a line icon "Gagal memproses. Coba lagi." and a text link "Coba lagi".

OTHER SECTIONS: Cara kerja = four columns 01-04 (Teks masuk, Praproses, Model, Label) showing one real example sentence flowing through the steps (original text, token chips, small score list, final label). Performa model = tab switch (Bi-LSTM, IndoBERT, Part 1 SVM), four large metric numbers (Accuracy, Precision, Recall, F1 macro), a 5x5 confusion matrix as a grid with darker cells for higher values, and a comparison table (Model, Accuracy, F1 macro, Lama training, Ukuran, Latensi). Tim = left "Dibimbing oleh" with the two supervisors, right "Disusun oleh Kelompok 6" with number, large name, NIM right-aligned and a small grey role line under each name.

MOBILE (390px): single column, 20px padding, headline about 42px, console full width with the input pinned at the bottom, chips wrapping to two lines, button full width, result stacks in this order: label with stamp, probability, chart, highlighted comment, word cloud (min word size 16px). Top bar collapses to group name and a menu icon.

Motion is handled in code, but show static final states only. Do not add new colors, gradients, shadows, images or emoji.
```

## Lampiran B. Skema berkas data

Bentuk berkas yang dihasilkan notebook dan dibaca aplikasi. Angka di bawah hanya contoh bentuk; nilai asli diisi dari hasil training.

**`label_map.json`**

```json
{"labels": ["Infrastruktur", "Kesehatan", "Pelayanan Administrasi", "Pendidikan", "Transportasi Publik"]}
```

**`models/<model>/config.json`** (dicatat otomatis oleh notebook)

```json
{
  "id": "bilstm",
  "preprocess": "for_bilstm",
  "max_len": 64,
  "labels": ["Infrastruktur", "Kesehatan", "Pelayanan Administrasi", "Pendidikan", "Transportasi Publik"],
  "hyper": {"embedding_dim": 100, "hidden": 128, "dropout": [0.2, 0.4], "optimizer": "adam", "lr": 0.001, "batch_size": 64, "max_epochs": 30, "patience": 4, "seed": 42},
  "train_seconds": 0,
  "gpu": "nama GPU Kaggle",
  "params": 0,
  "size_mb": 0
}
```

**`static/data/metrics.json`**

```json
{
  "split": {"train": 0, "val": 0, "test": 0, "seed": 42, "duplicates_removed": 0},
  "labels": ["Infrastruktur", "Kesehatan", "Pelayanan Administrasi", "Pendidikan", "Transportasi Publik"],
  "models": {
    "part1_reported": {"name": "Part 1 (80:20, dilaporkan)", "accuracy": 0.8831},
    "part1_retrained": {"name": "Part 1 SVM (split baru)", "accuracy": 0, "f1_macro": 0, "precision_macro": 0, "recall_macro": 0, "confusion": [[0]]},
    "bilstm": {
      "name": "Bi-LSTM",
      "accuracy": 0, "precision_macro": 0, "recall_macro": 0, "f1_macro": 0,
      "per_class": [{"label": "Infrastruktur", "precision": 0, "recall": 0, "f1": 0, "support": 0}],
      "confusion": [[0]],
      "history": {"train_loss": [], "val_loss": [], "train_acc": [], "val_acc": []},
      "train_seconds": 0, "params": 0, "size_mb": 0, "latency_ms_cpu": null
    },
    "indobert": {"name": "IndoBERT", "...": "bentuk sama dengan bilstm"}
  }
}
```

`latency_ms_cpu` diisi dari `bench.py`, bukan dari Kaggle. `confusion[i][j]` = jumlah data kelas asli *i* yang diprediksi *j*.

**`static/data/examples.json`**

```json
{
  "per_label": {"Kesehatan": ["komentar 1 dari data test", "komentar 2", "komentar 3"]},
  "low_confidence_example": "komentar yang diprediksi Ragu",
  "how_it_works": {
    "text": "komentar contoh",
    "tokens": ["..."],
    "probs": [{"label": "Kesehatan", "prob": 0.0}],
    "label": "Kesehatan"
  }
}
```
