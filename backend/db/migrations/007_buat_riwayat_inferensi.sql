CREATE TABLE riwayat_inferensi (
    id SERIAL PRIMARY KEY,
    batch_id VARCHAR(20) NOT NULL
        REFERENCES batch(id) ON DELETE CASCADE,
    skor_risiko DECIMAL(5,4),
    status VARCHAR(20) NOT NULL,
    input_features JSONB,
    response_raw JSONB,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX idx_inferensi_batch ON riwayat_inferensi(batch_id);
CREATE INDEX idx_inferensi_tanggal ON riwayat_inferensi(created_at);
