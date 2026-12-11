-- DRAFT 011. Memenuhi: tandai prioritas jual (frontend api.tandaiPrioritasJual).
-- Penjualan yang dicatat saat menandai ditulis ke penyesuaian_stok dengan jenis = 'prioritas_jual' (lihat 010).
ALTER TABLE batch
    ADD COLUMN prioritas_jual BOOLEAN NOT NULL DEFAULT false,
    ADD COLUMN prioritas_jual_pada TIMESTAMPTZ;
CREATE INDEX idx_batch_prioritas_jual ON batch(prioritas_jual) WHERE prioritas_jual;
