-- Migrasi Supabase 001: Tabel pendukung aplikasi SIMAAF (non-destruktif / idempoten)
-- Tidak mengubah atau menghapus 5 tabel data utama (distributor, obat, batch_stok, transaksi_keluar, retur).

CREATE TABLE IF NOT EXISTS public.pengguna (
    id SERIAL PRIMARY KEY,
    nama VARCHAR(100) NOT NULL,
    email VARCHAR(150) NOT NULL UNIQUE,
    password_hash VARCHAR(255) NOT NULL,
    role VARCHAR(20) NOT NULL DEFAULT 'karyawan'
        CHECK (role IN ('admin', 'karyawan')),
    is_active BOOLEAN NOT NULL DEFAULT true,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_pengguna_email ON public.pengguna(email);

CREATE TABLE IF NOT EXISTS public.pengaturan (
    id SERIAL PRIMARY KEY,
    kunci VARCHAR(80) NOT NULL UNIQUE,
    nilai TEXT NOT NULL,
    keterangan TEXT,
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.penyesuaian_stok (
    id SERIAL PRIMARY KEY,
    batch_id VARCHAR(20) NOT NULL
        REFERENCES public.batch_stok(batch_id) ON DELETE CASCADE,
    jumlah_sebelum INTEGER NOT NULL,
    jumlah_sesudah INTEGER NOT NULL CHECK (jumlah_sesudah >= 0),
    selisih INTEGER NOT NULL,
    alasan TEXT,
    user_id INTEGER REFERENCES public.pengguna(id) ON DELETE SET NULL,
    jenis VARCHAR(20) NOT NULL DEFAULT 'opname'
        CHECK (jenis IN ('opname', 'retur', 'dibuang', 'prioritas_jual')),
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_penyesuaian_batch ON public.penyesuaian_stok(batch_id);
CREATE INDEX IF NOT EXISTS idx_penyesuaian_tanggal ON public.penyesuaian_stok(created_at DESC);
CREATE INDEX IF NOT EXISTS idx_penyesuaian_jenis ON public.penyesuaian_stok(jenis);

CREATE TABLE IF NOT EXISTS public.pembuangan_batch (
    id SERIAL PRIMARY KEY,
    batch_id VARCHAR(20) NOT NULL
        REFERENCES public.batch_stok(batch_id) ON DELETE RESTRICT,
    jumlah_dibuang INTEGER NOT NULL CHECK (jumlah_dibuang > 0),
    nilai_dibuang DECIMAL(15,2) NOT NULL CHECK (nilai_dibuang >= 0),
    alasan TEXT NOT NULL,
    penyesuaian_id INTEGER REFERENCES public.penyesuaian_stok(id) ON DELETE SET NULL,
    user_id INTEGER REFERENCES public.pengguna(id) ON DELETE SET NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_pembuangan_batch ON public.pembuangan_batch(batch_id);
CREATE INDEX IF NOT EXISTS idx_pembuangan_tanggal ON public.pembuangan_batch(created_at DESC);

CREATE TABLE IF NOT EXISTS public.riwayat_inferensi (
    id SERIAL PRIMARY KEY,
    batch_id VARCHAR(20) NOT NULL
        REFERENCES public.batch_stok(batch_id) ON DELETE CASCADE,
    skor_risiko DECIMAL(5,4),
    status VARCHAR(20) NOT NULL CHECK (status IN ('sukses', 'timeout', 'gagal')),
    input_features JSONB,
    response_raw JSONB,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_inferensi_batch ON public.riwayat_inferensi(batch_id);
CREATE INDEX IF NOT EXISTS idx_inferensi_tanggal ON public.riwayat_inferensi(created_at DESC);

-- Aktifkan RLS tanpa policy publik agar role anon tetap tertutup (semua akses lewat Backend Express).
ALTER TABLE public.pengguna ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.pengaturan ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.penyesuaian_stok ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.pembuangan_batch ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.riwayat_inferensi ENABLE ROW LEVEL SECURITY;
