# Your Ruum

**Your Ruum** adalah aplikasi web untuk merancang ruangan dengan editor denah 2D dan pratinjau 3D interaktif. Pengguna dapat mengatur ukuran ruangan, memilih furnitur dari katalog, menambahkan dinding serta pintu/jendela, mengubah warna ruangan, menyimpan desain, dan berbagi ruangan kepada orang lain.

Aplikasi dibangun dengan pendekatan **RoomDesign sebagai sumber data tunggal**: satu struktur layout JSON digunakan oleh editor 2D, pratinjau 3D, penyimpanan Supabase, serta kartu ruangan komunitas.

## Fitur yang Tersedia

### Editor Ruangan 2D

- Membuat ruangan baru dengan ukuran meter atau sentimeter.
- Preset bentuk **Rectangle, L-shape, T-shape, dan U-shape**.
- Membuat dinding partisi/ruangan dari editor.
- Mengatur panjang dan kedalaman ruangan.
- Mengubah warna lantai dan warna dinding.
- Mengatur tinggi dinding.
- Grid 10 cm dengan snapping objek dan panduan alignment.
- Undo dan redo hingga 50 langkah.
- Shortcut keyboard untuk furnitur dan dinding:
  - `Delete` / `Backspace` untuk menghapus
  - `R` untuk memutar
  - Tombol panah untuk menggeser objek
  - `Ctrl/Cmd + Z` untuk undo
  - `Ctrl/Cmd + Y` atau `Ctrl/Cmd + Shift + Z` untuk redo
- Export denah ke file PNG.

### Furnitur dan Katalog

- Furnitur dapat dipindahkan, diputar, diubah ukuran, dihapus, dan diatur lapisannya.
- Bring to front/back serta pergerakan satu lapis ke depan/belakang.
- Katalog furnitur dimuat dari Supabase dengan fallback data lokal.
- Pencarian berdasarkan nama furnitur.
- Filter berdasarkan kategori dan style.
- Informasi dimensi, material, style, dan atribusi sumber.
- Furnitur pintu dan jendela dapat ditambahkan sebagai bukaan pada dinding.
- Lebih dari 30 entri katalog tersedia melalui migration furnitur.

### Dinding dan Bukaan

- Dinding internal dapat dipindahkan, diputar, dan diubah ukuran.
- Mendukung dinding dengan ketebalan, tinggi, dan warna tersendiri.
- Menambahkan **door** dan **window** pada dinding.
- Mengatur offset, lebar, tinggi, elevation/sill, serta rotasi bukaan.
- Visualisasi bukaan pada scene 3D.

### Pratinjau 3D

- Scene 3D dibuat dari data `RoomDesign` yang sama dengan editor 2D.
- Orbit camera sebagai mode default.
- Walk-around mode dengan kontrol pointer lock dan `W A S D` / tombol panah.
- Ambient dan directional lighting.
- Ekstruksi lantai dan dinding.
- Model `.glb` untuk furnitur yang didukung.
- Colored-box fallback untuk furnitur atau aset yang belum memiliki model.
- 3D screenshot yang dapat disimpan ke Supabase Storage sebagai thumbnail ruangan.

Model yang saat ini tersedia di `/public/models/` meliputi sofa, armchair, meja bundar, tempat tidur, bookshelf, dan floor lamp. Daftar model dan lisensi tersimpan di [public/models/README.md](public/models/README.md).

### Penyimpanan, Keamanan, dan Berbagi

- Penyimpanan ke tabel `rooms` Supabase.
- Fallback penyimpanan browser melalui `localStorage` saat Supabase tidak dikonfigurasi.
- Anonymous owner token untuk menjaga kepemilikan ruangan tanpa login.
- Real Supabase Auth untuk akun pengguna.
- Claim ruangan anonim ke akun pada saat login pertama.
- Ruangan public atau private.
- Pemilik dapat mengedit dan menghapus ruangan.
- Halaman share/read-only `/room/[id]`.
- Link sharing dengan Web Share API atau clipboard fallback.
- Open Graph metadata pada halaman ruangan menggunakan nama, deskripsi, dan thumbnail.

### Akun dan Profil

- Sign up dengan email dan password.
- Sign in dengan email dan password.
- Sign in melalui magic link.
- Profile otomatis dibuat saat akun baru dibuat.
- Profil menampilkan display name, username, bio, avatar, dan daftar ruangan.
- Pemilik profil dapat mengubah display name dan bio.
- Halaman saved ruangan untuk pemilik akun.

### Komunitas

- Explore feed untuk ruangan terbaru.
- Trending feed berdasarkan interaksi dan waktu publikasi.
- Like ruangan.
- Save/bookmark ruangan untuk disimpan secara private.
- Komentar pada ruangan untuk pengguna yang sudah login.
- Pemilik komentar dapat menghapus komentarnya.
- Pengguna dapat melaporkan komentar.
- Remix ruangan beserta tampilan lineage `Remixed from`.
- Badge public/private dan remix pada kartu ruangan.
- Moderation dengan flag `is_hidden` pada ruangan dan komentar.
- Counter like diperbarui oleh database trigger.

## Halaman Aplikasi

| Route | Deskripsi |
| --- | --- |
| `/` | Landing page |
| `/editor` | Membuat ruangan baru |
| `/editor/[id]` | Mengedit ruangan milik pengguna |
| `/room/[id]` | Halaman share 2D dan 3D |
| `/explore` | Explore feed dan Trending feed |
| `/profile/[id]` | Profil pengguna, ruangan, dan saved rooms |
| `/auth` | Sign in, sign up, dan magic link |

## Tech Stack

- **Astro** — routing SSR, layout, dan metadata
- **React** — editor dan island interaktif
- **TypeScript** — validasi tipe aplikasi
- **Tailwind CSS** — styling
- **React Konva** — canvas 2D, selection, transformasi, dan snapping
- **React Three Fiber / drei / Three.js** — renderer 3D
- **Supabase** — Auth, PostgreSQL, RLS, Storage, dan RPC
- **Vercel** — deployment dengan adapter Astro Vercel

## Struktur Data Utama

Layout ruangan disimpan sebagai JSON `RoomDesign`:

```ts
interface RoomDesign {
  id: string | null;
  name: string;
  is_public?: boolean;
  unit?: 'm' | 'cm';
  shape?: 'rectangle' | 'l_shape' | 't_shape' | 'u_shape' | 'custom';
  room: {
    points: [number, number][];
    wallHeight: number;
    floorColor: string;
    wallColor: string;
  };
  furniture: FurnitureInstance[];
  walls?: WallInstance[];
}
```

- Posisi dan dimensi ruangan/furnitur menggunakan sentimeter.
- Konversi 3D: `x = cm / 100`, `z = y / 100`.
- Struktur lengkap dan migration database tersedia di [docs/DATA_SCHEMA.md](docs/DATA_SCHEMA.md).
- Alur arsitektur tersedia di [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md).
- Arah desain visual tersedia di [docs/DESIGN.md](docs/DESIGN.md).
- Scope dan roadmap tersedia di [docs/FEATURES.md](docs/FEATURES.md).

## Menjalankan Secara Lokal

Persyaratan:

- Node.js minimal `22.12.0`
- npm
- Project Supabase opsional untuk penyimpanan dan fitur komunitas

```bash
npm install
npm run dev
```

Buka alamat yang ditampilkan Astro, biasanya `http://localhost:4321`.

## Konfigurasi Supabase

1. Buat project Supabase gratis.
2. Salin `.env.example` menjadi `.env`.
3. Isi:

```env
PUBLIC_SUPABASE_URL=https://project-id.supabase.co
PUBLIC_SUPABASE_ANON_KEY=anon-key
```

4. Jalankan semua migration pada folder `supabase/migrations/` sesuai urutan nama file, mulai dari `202608240001_*` sampai migration terakhir.
5. Pastikan Email Auth sudah aktif pada Supabase untuk fitur sign up, sign in, dan magic link.
6. Migration menyediakan:
   - tabel `rooms`, `furniture_catalog`, `profiles`, `likes`, `saves`, dan `comments`
   - RLS policies
   - database triggers untuk like count
   - RPC untuk update/thumbnail/anonymous room claim
   - bucket public `room-thumbnails`
   - view `trending_rooms`

Tanpa environment Supabase, aplikasi tetap dapat dijalankan dan menyimpan ruangan ke `localStorage`. Fitur akun dan komunitas tidak tersedia pada fallback lokal.

## Build dan Preview

```bash
npm run build
npm run preview
```

Astro menggunakan output server dan adapter Vercel. Variabel Supabase harus tersedia pada environment build/deployment.

## Catatan Implementasi

- Furnitur yang tidak memiliki `.glb` ditampilkan sebagai colored box fallback agar editor dan 3D tetap berfungsi.
- Anonymous room ownership menggunakan owner token yang disimpan di browser.
- Ruangan baru yang dibuat tanpa akun dipaksa public; private visibility memerlukan akun.
- Fitur komunitas memerlukan migration Supabase dan konfigurasi Auth yang lengkap.
