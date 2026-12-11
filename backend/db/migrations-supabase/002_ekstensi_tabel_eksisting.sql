-- Migrasi Supabase 002: Ekstensi kolom opsional pada tabel eksisting (non-destruktif)

ALTER TABLE public.distributor
    ADD COLUMN IF NOT EXISTS alamat TEXT,
    ADD COLUMN IF NOT EXISTS telepon VARCHAR(30),
    ADD COLUMN IF NOT EXISTS email VARCHAR(150),
    ADD COLUMN IF NOT EXISTS kontak_person VARCHAR(100),
    ADD COLUMN IF NOT EXISTS keterangan_retur TEXT,
    ADD COLUMN IF NOT EXISTS is_active BOOLEAN NOT NULL DEFAULT true,
    ADD COLUMN IF NOT EXISTS updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW();

ALTER TABLE public.obat
    ADD COLUMN IF NOT EXISTS kode_obat VARCHAR(30),
    ADD COLUMN IF NOT EXISTS stok_minimum INTEGER NOT NULL DEFAULT 10,
    ADD COLUMN IF NOT EXISTS is_active BOOLEAN NOT NULL DEFAULT true,
    ADD COLUMN IF NOT EXISTS updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW();

ALTER TABLE public.batch_stok
    ADD COLUMN IF NOT EXISTS dist_id VARCHAR(20) REFERENCES public.distributor(dist_id) ON DELETE RESTRICT,
    ADD COLUMN IF NOT EXISTS nilai_total DECIMAL(15,2),
    ADD COLUMN IF NOT EXISTS batas_retur DATE,
    ADD COLUMN IF NOT EXISTS status_retur VARCHAR(30) NOT NULL DEFAULT 'bisa_diretur',
    ADD COLUMN IF NOT EXISTS skor_risiko DECIMAL(5,4),
    ADD COLUMN IF NOT EXISTS status_risiko VARCHAR(20),
    ADD COLUMN IF NOT EXISTS keterangan TEXT,
    ADD COLUMN IF NOT EXISTS prioritas_jual BOOLEAN NOT NULL DEFAULT false,
    ADD COLUMN IF NOT EXISTS prioritas_jual_pada TIMESTAMPTZ,
    ADD COLUMN IF NOT EXISTS created_by INTEGER REFERENCES public.pengguna(id) ON DELETE SET NULL,
    ADD COLUMN IF NOT EXISTS updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW();

ALTER TABLE public.retur
    ADD COLUMN IF NOT EXISTS dist_id VARCHAR(20) REFERENCES public.distributor(dist_id) ON DELETE RESTRICT,
    ADD COLUMN IF NOT EXISTS nilai_retur DECIMAL(15,2),
    ADD COLUMN IF NOT EXISTS catatan TEXT,
    ADD COLUMN IF NOT EXISTS penyesuaian_id INTEGER REFERENCES public.penyesuaian_stok(id) ON DELETE SET NULL,
    ADD COLUMN IF NOT EXISTS user_id INTEGER REFERENCES public.pengguna(id) ON DELETE SET NULL,
    ADD COLUMN IF NOT EXISTS created_at TIMESTAMPTZ NOT NULL DEFAULT NOW();

CREATE INDEX IF NOT EXISTS idx_batch_stok_obat ON public.batch_stok(obat_id);
CREATE INDEX IF NOT EXISTS idx_batch_stok_dist ON public.batch_stok(dist_id);
CREATE INDEX IF NOT EXISTS idx_batch_stok_exp ON public.batch_stok(exp);
CREATE INDEX IF NOT EXISTS idx_batch_stok_batas_retur ON public.batch_stok(batas_retur);
CREATE INDEX IF NOT EXISTS idx_batch_stok_aktif ON public.batch_stok(status_aktif, sisa_akhir);
CREATE INDEX IF NOT EXISTS idx_transaksi_keluar_batch_tgl ON public.transaksi_keluar(batch_id, tanggal);
CREATE INDEX IF NOT EXISTS idx_retur_batch_id ON public.retur(batch_id);
