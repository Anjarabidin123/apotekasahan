CREATE TABLE penyesuaian_stok (
    id SERIAL PRIMARY KEY,
    batch_id VARCHAR(20) NOT NULL
        REFERENCES batch(id) ON DELETE CASCADE,
    jumlah_sebelum INTEGER NOT NULL,
    jumlah_sesudah INTEGER NOT NULL CHECK (jumlah_sesudah >= 0),
    selisih INTEGER NOT NULL,
    alasan TEXT,
    user_id INTEGER NOT NULL
        REFERENCES pengguna(id) ON DELETE RESTRICT,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX idx_penyesuaian_batch ON penyesuaian_stok(batch_id);
CREATE INDEX idx_penyesuaian_tanggal ON penyesuaian_stok(created_at);
