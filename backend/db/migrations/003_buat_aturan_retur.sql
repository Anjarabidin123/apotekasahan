CREATE TABLE aturan_retur (
    id SERIAL PRIMARY KEY,
    distributor_id VARCHAR(20) NOT NULL UNIQUE
        REFERENCES distributor(id) ON DELETE CASCADE,
    bulan_sebelum_kedaluwarsa INTEGER NOT NULL DEFAULT 6
        CHECK (bulan_sebelum_kedaluwarsa >= 0),
    keterangan TEXT,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
