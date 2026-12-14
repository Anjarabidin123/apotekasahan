INSERT INTO pengaturan (kunci, nilai, keterangan) VALUES
    ('tanggal_acuan', '2026-10-31', 'Tanggal referensi perhitungan pengingat'),
    ('stok_minimum_default', '10', 'Default ambang stok menipis'),
    ('batas_kedaluwarsa_warning_hari', '90', 'Hari sebelum kedaluwarsa mulai tampil pengingat'),
    ('batas_retur_warning_hari', '30', 'Hari sebelum batas retur mulai tampil pengingat')
ON CONFLICT (kunci) DO NOTHING;
