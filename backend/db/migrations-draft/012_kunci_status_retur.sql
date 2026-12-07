-- DRAFT 012 (A-15). BUTUH KEPUTUSAN CHARLENE karena menyentuh data & default tabel batch.
-- docs/02 memakai 'belum_diretur'; frontend dan logika bisnis memakai 'bisa_diretur'.
UPDATE batch SET status_retur = 'bisa_diretur' WHERE status_retur = 'belum_diretur';
ALTER TABLE batch ALTER COLUMN status_retur SET DEFAULT 'bisa_diretur';
ALTER TABLE batch
    ADD CONSTRAINT chk_batch_status_retur
        CHECK (status_retur IN ('bisa_diretur', 'lewat_batas', 'tidak_bisa_diretur', 'sudah_diretur', 'dibuang'));
-- status_risiko: 'belum_tersedia' saat skor belum ada (kontrak API), bukan NULL.
ALTER TABLE batch
    ADD CONSTRAINT chk_batch_status_risiko
        CHECK (status_risiko IS NULL OR status_risiko IN ('rendah', 'sedang', 'tinggi', 'belum_tersedia'));
