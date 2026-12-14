CREATE TABLE obat (
    id VARCHAR(30) PRIMARY KEY,
    kode_obat VARCHAR(30) NOT NULL UNIQUE,
    nama_obat VARCHAR(200) NOT NULL,
    kategori VARCHAR(50),
    satuan VARCHAR(30) NOT NULL,
    harga_jual DECIMAL(15,2),
    stok_minimum INTEGER NOT NULL DEFAULT 10,
    keterangan TEXT,
    is_active BOOLEAN NOT NULL DEFAULT true,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX idx_obat_kode ON obat(kode_obat);
CREATE INDEX idx_obat_nama ON obat(nama_obat);
CREATE INDEX idx_obat_kategori ON obat(kategori);
