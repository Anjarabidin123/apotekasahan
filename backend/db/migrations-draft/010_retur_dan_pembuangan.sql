-- DRAFT 010 (belum disepakati Charlene). Hanya MENAMBAH, tidak mengubah tabel lama kecuali kolom nullable/default.
-- Memenuhi: catat retur (frontend api.catatReturBatch) dan catat dibuang (api.catatDibuangBatch).

-- Satu log audit stok untuk semua jenis perubahan (opname, retur, buang, jual prioritas),
-- sama seperti frontend yang menulis satu daftar "log stok" dengan alasan berbeda.
ALTER TABLE penyesuaian_stok
    ADD COLUMN jenis VARCHAR(20) NOT NULL DEFAULT 'opname'
        CHECK (jenis IN ('opname', 'retur', 'dibuang', 'prioritas_jual'));
CREATE INDEX idx_penyesuaian_jenis ON penyesuaian_stok(jenis);

CREATE TABLE retur_batch (
    id SERIAL PRIMARY KEY,
    batch_id VARCHAR(20) NOT NULL REFERENCES batch(id) ON DELETE RESTRICT,
    distributor_id VARCHAR(20) NOT NULL REFERENCES distributor(id) ON DELETE RESTRICT, -- snapshot saat retur
    jumlah_diretur INTEGER NOT NULL CHECK (jumlah_diretur > 0),
    nilai_retur DECIMAL(15,2) NOT NULL CHECK (nilai_retur >= 0),                  -- snapshot jumlah x harga_beli_satuan
    catatan TEXT,
    penyesuaian_id INTEGER REFERENCES penyesuaian_stok(id) ON DELETE SET NULL,   -- baris log stok yang menyertai
    user_id INTEGER NOT NULL REFERENCES pengguna(id) ON DELETE RESTRICT,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX idx_retur_batch ON retur_batch(batch_id);
CREATE INDEX idx_retur_tanggal ON retur_batch(created_at);

CREATE TABLE pembuangan_batch (
    id SERIAL PRIMARY KEY,
    batch_id VARCHAR(20) NOT NULL REFERENCES batch(id) ON DELETE RESTRICT,
    jumlah_dibuang INTEGER NOT NULL CHECK (jumlah_dibuang > 0),
    nilai_dibuang DECIMAL(15,2) NOT NULL CHECK (nilai_dibuang >= 0),
    alasan TEXT NOT NULL,
    penyesuaian_id INTEGER REFERENCES penyesuaian_stok(id) ON DELETE SET NULL,
    user_id INTEGER NOT NULL REFERENCES pengguna(id) ON DELETE RESTRICT,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX idx_pembuangan_batch ON pembuangan_batch(batch_id);
CREATE INDEX idx_pembuangan_tanggal ON pembuangan_batch(created_at);
