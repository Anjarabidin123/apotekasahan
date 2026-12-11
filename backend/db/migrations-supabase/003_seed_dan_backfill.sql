-- Migrasi Supabase 003: Seed pengaturan awal + backfill kolom turunan pada data eksisting (idempoten)

INSERT INTO public.pengaturan (kunci, nilai, keterangan) VALUES
    ('tanggal_acuan', '2026-10-31', 'Tanggal referensi perhitungan pengingat (selaras rentang transaksi_keluar)'),
    ('stok_minimum_default', '10', 'Default ambang stok menipis'),
    ('batas_kedaluwarsa_warning_hari', '90', 'Hari sebelum kedaluwarsa mulai tampil pengingat'),
    ('batas_retur_warning_hari', '30', 'Hari sebelum batas retur mulai tampil pengingat')
ON CONFLICT (kunci) DO NOTHING;

-- Backfill kode_obat bila kosong
UPDATE public.obat
   SET kode_obat = 'OBT' || LPAD(obat_id::text, 3, '0')
 WHERE kode_obat IS NULL;

-- Backfill dist_id pada batch_stok dari obat.dist_id
UPDATE public.batch_stok b
   SET dist_id = o.dist_id
  FROM public.obat o
 WHERE b.obat_id = o.obat_id
   AND b.dist_id IS NULL;

-- Backfill nilai_total pada batch_stok
UPDATE public.batch_stok
   SET nilai_total = COALESCE(sisa_akhir, 0) * COALESCE(harga, 0)
 WHERE nilai_total IS NULL;

-- Backfill batas_retur berdasarkan exp - aturan_retur_bulan (bulan > 0 dan exp IS NOT NULL)
UPDATE public.batch_stok b
   SET batas_retur = (b.exp - make_interval(months => d.aturan_retur_bulan))::date
  FROM public.obat o, public.distributor d
 WHERE b.obat_id = o.obat_id
   AND d.dist_id = COALESCE(b.dist_id, o.dist_id)
   AND b.batas_retur IS NULL
   AND b.exp IS NOT NULL
   AND COALESCE(d.aturan_retur_bulan, 0) > 0;

-- Backfill status_retur untuk seluruh baris batch_stok yang masih default
WITH acuan AS (
  SELECT COALESCE(
    (SELECT nilai::date FROM public.pengaturan WHERE kunci = 'tanggal_acuan' LIMIT 1),
    DATE '2026-10-31'
  ) AS tgl
)
UPDATE public.batch_stok b
   SET status_retur = CASE
       WHEN b.sisa_akhir = 0 AND EXISTS (SELECT 1 FROM public.retur r WHERE r.batch_id = b.batch_id)
         THEN 'sudah_diretur'
       WHEN b.batas_retur IS NULL
         THEN 'tidak_bisa_diretur'
       WHEN b.batas_retur < (SELECT tgl FROM acuan)
         THEN 'lewat_batas'
       ELSE 'bisa_diretur'
     END
 WHERE b.status_retur NOT IN ('sudah_diretur', 'dibuang');

-- Backfill kolom tambahan pada retur eksisting
UPDATE public.retur r
   SET dist_id = COALESCE(r.dist_id, b.dist_id, o.dist_id),
       nilai_retur = COALESCE(r.nilai_retur, COALESCE(r.jumlah, 0) * COALESCE(b.harga, 0))
  FROM public.batch_stok b
  JOIN public.obat o ON o.obat_id = b.obat_id
 WHERE r.batch_id = b.batch_id
   AND (r.dist_id IS NULL OR r.nilai_retur IS NULL);

-- Sinkronkan sequence retur_id bila tabel retur memakai serial/identity agar INSERT baru tidak bentrok PK
DO $$
DECLARE
  seq_name TEXT;
  max_id BIGINT;
BEGIN
  seq_name := pg_get_serial_sequence('public.retur', 'retur_id');
  IF seq_name IS NOT NULL THEN
    SELECT COALESCE(MAX(retur_id), 0) INTO max_id FROM public.retur;
    PERFORM setval(seq_name, GREATEST(max_id, 1), max_id > 0);
  END IF;
END $$;
