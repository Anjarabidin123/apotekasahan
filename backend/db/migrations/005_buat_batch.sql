CREATE TABLE batch (
    id VARCHAR(20) PRIMARY KEY,
    obat_id VARCHAR(30) NOT NULL
        REFERENCES obat(id) ON DELETE RESTRICT,
    distributor_id VARCHAR(20) NOT NULL
        REFERENCES distributor(id) ON DELETE RESTRICT,
    nomor_batch VARCHAR(50) NOT NULL,
    tanggal_kedaluwarsa DATE NOT NULL,
    tanggal_masuk DATE NOT NULL,
    jumlah_awal INTEGER NOT NULL CHECK (jumlah_awal > 0),
    jumlah_saat_ini INTEGER NOT NULL CHECK (jumlah_saat_ini >= 0),
    harga_beli_satuan DECIMAL(15,2) NOT NULL CHECK (harga_beli_satuan >= 0),
    nilai_total DECIMAL(15,2),
    batas_retur DATE,
    status_retur VARCHAR(30) NOT NULL DEFAULT 'belum_diretur',
    skor_risiko DECIMAL(5,4)
        CHECK (skor_risiko IS NULL OR (skor_risiko >= 0 AND skor_risiko <= 1)),
    status_risiko VARCHAR(20),
    keterangan TEXT,
    created_by INTEGER REFERENCES pengguna(id) ON DELETE SET NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX idx_batch_obat ON batch(obat_id);
CREATE INDEX idx_batch_distributor ON batch(distributor_id);
CREATE INDEX idx_batch_kedaluwarsa ON batch(tanggal_kedaluwarsa);
CREATE INDEX idx_batch_batas_retur ON batch(batas_retur);
CREATE INDEX idx_batch_status_risiko ON batch(status_risiko);
