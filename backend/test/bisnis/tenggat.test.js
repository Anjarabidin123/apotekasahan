'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const retur = require('../../src/bisnis/domain/retur');
const inventori = require('../../src/bisnis/domain/inventori');
const tenggat = require('../../src/bisnis/domain/tenggat');
const { buatKonfigurasi } = require('../../src/bisnis/config/default');
const { siapkan } = require('../../test-support/fixture');

const K = buatKonfigurasi();

function buatBatchMentah(timpa = {}) {
  return {
    id: 'B00001',
    obat_id: 'OBT001',
    kode_obat: 'OBT001',
    nama_obat: 'Amoxicillin 500mg',
    kategori: 'Antibiotik',
    satuan: 'strip',
    stok_minimum: 10,
    distributor_id: 'D02',
    kode_distributor: 'D02',
    nama_distributor: 'PBF Dua',
    telepon_distributor: '0812',
    aturan_retur_bulan: 3,
    nomor_batch: 'B-001',
    tanggal_masuk: '2026-01-01',
    tanggal_kedaluwarsa: '2027-02-15',
    jumlah_awal: 40,
    jumlah_saat_ini: 20,
    harga_beli_satuan: '1500.10',
    status_retur: 'bisa_diretur',
    ...timpa,
  };
}

// ---------------- uraiRentangBulan ----------------

test('tenggat: uraiRentangBulan menangani satu bulan, multi-bulan, lintas tahun, dan kabisat', () => {
  assert.deepEqual(tenggat.uraiRentangBulan({ bulan: '2026-11' }), {
    bulan_awal: '2026-11',
    bulan_akhir: '2026-11',
    tanggal_awal: '2026-11-01',
    tanggal_akhir: '2026-11-30',
  });

  assert.deepEqual(tenggat.uraiRentangBulan({ bulan_awal: '2026-12', bulan_akhir: '2027-02' }), {
    bulan_awal: '2026-12',
    bulan_akhir: '2027-02',
    tanggal_awal: '2026-12-01',
    tanggal_akhir: '2027-02-28',
  });

  assert.deepEqual(tenggat.uraiRentangBulan({ bulan: '2028-02' }), {
    bulan_awal: '2028-02',
    bulan_akhir: '2028-02',
    tanggal_awal: '2028-02-01',
    tanggal_akhir: '2028-02-29',
  });

  // Hanya bulan_awal => dianggap 1 bulan
  assert.deepEqual(tenggat.uraiRentangBulan({ bulan_awal: '2027-01' }), {
    bulan_awal: '2027-01',
    bulan_akhir: '2027-01',
    tanggal_awal: '2027-01-01',
    tanggal_akhir: '2027-01-31',
  });
});

test('tenggat: uraiRentangBulan menolak input kosong, format salah, bulan di luar 01..12, atau terbalik', () => {
  for (const buruk of [
    null,
    undefined,
    {},
    { bulan: '' },
    { bulan: '2026-00' },
    { bulan: '2026-13' },
    { bulan: '2026-11-01' },
    { bulan_awal: '2026-12', bulan_akhir: '2026-11' },
    { bulan_awal: '2026-11', bulan_akhir: 'bukan-bulan' },
  ]) {
    assert.throws(() => tenggat.uraiRentangBulan(buruk), { status: 400, kode: 'ERR_VALIDASI' });
  }
});

// ---------------- Reusabilitas logika domain/retur.js ----------------

test('tenggat: memakai ulang hitungBatasRetur (penjepitan akhir bulan, kabisat, default 6 bln, aturan 0)', () => {
  const pengaturan = { ...K.pengaturanAwal, tanggal_acuan: '2027-01-15' };
  const batches = [
    // ED 2027-03-31 aturan 1 bln => dijepit ke 2027-02-28 (tanpa field batas_retur tersimpan)
    buatBatchMentah({ id: 'B00001', nomor_batch: 'JEPIT-NONKAB', tanggal_kedaluwarsa: '2027-03-31', aturan_retur_bulan: 1 }),
    // ED 2027-08-31 tanpa aturan (null) => default 6 bln [A-03] => dijepit ke 2027-02-28
    buatBatchMentah({ id: 'B00002', nomor_batch: 'DEFAULT-6BLN', tanggal_kedaluwarsa: '2027-08-31', aturan_retur_bulan: null }),
    // Konsinyasi aturan 0 bln => tidak boleh muncul batas_retur, hanya ED 2027-02-10
    buatBatchMentah({ id: 'B00003', nomor_batch: 'KONSINYASI', tanggal_kedaluwarsa: '2027-02-10', aturan_retur_bulan: 0 }),
    // Batch dengan batas_retur cache usang ('2026-01-01') tetap dihitung ulang dari ED + aturan 3 bln => 2027-02-20
    buatBatchMentah({
      id: 'B00004',
      nomor_batch: 'CACHE-USANG',
      tanggal_kedaluwarsa: '2027-05-20',
      aturan_retur_bulan: 3,
      batas_retur: '2026-01-01',
    }),
  ];

  const hasil = tenggat.daftarTenggatPerTanggal(batches, { bulan: '2027-02' }, pengaturan, K);
  assert.equal(hasil.ringkasan.total_tanggal, 3);
  assert.equal(hasil.ringkasan.total_batas_retur, 3);
  assert.equal(hasil.ringkasan.total_kedaluwarsa, 1);
  assert.equal(hasil.ringkasan.total_tenggat, 4);

  assert.deepEqual(
    hasil.per_tanggal.map((g) => g.tanggal),
    ['2027-02-10', '2027-02-20', '2027-02-28']
  );

  // Verifikasi hasil persis sama dengan retur.hitungBatasRetur
  const tgl28 = hasil.per_tanggal[2];
  assert.deepEqual(
    tgl28.batas_retur.map((i) => i.batch_id),
    ['B00001', 'B00002']
  );
  assert.equal(tgl28.batas_retur[0].batas_retur, retur.hitungBatasRetur('2027-03-31', 1));
  assert.equal(tgl28.batas_retur[1].batas_retur, retur.hitungBatasRetur('2027-08-31', K.retur.bulanDefault));
  assert.equal(tgl28.batas_retur[1].aturan_retur_bulan, 6);

  // Batch konsinyasi hanya ada di kedaluwarsa, tidak ada di batas_retur
  const tgl10 = hasil.per_tanggal[0];
  assert.equal(tgl10.jumlah_batas_retur, 0);
  assert.equal(tgl10.jumlah_kedaluwarsa, 1);
  assert.equal(tgl10.kedaluwarsa[0].batch_id, 'B00003');
  assert.equal(tgl10.kedaluwarsa[0].batas_retur, null);
  assert.equal(tgl10.kedaluwarsa[0].status_retur, 'tidak_bisa_diretur');

  // Batch dengan cache usang tetap memakai hasil hitungBatasRetur ('2027-02-20')
  assert.equal(hasil.per_tanggal[1].batas_retur[0].batch_id, 'B00004');
  assert.equal(hasil.per_tanggal[1].batas_retur[0].batas_retur, '2027-02-20');
});

test('tenggat: tahun kabisat 2028-02 menangkap batas retur hasil penjepitan ke 29 Feb 2028', () => {
  const pengaturan = { ...K.pengaturanAwal, tanggal_acuan: '2028-02-01' };
  const b = buatBatchMentah({ id: 'B00010', tanggal_kedaluwarsa: '2028-05-31', aturan_retur_bulan: 3 });

  const hasil = tenggat.daftarTenggatPerTanggal([b], { bulan: '2028-02' }, pengaturan, K);
  assert.equal(hasil.rentang.tanggal_akhir, '2028-02-29');
  assert.equal(hasil.per_tanggal.length, 1);
  assert.equal(hasil.per_tanggal[0].tanggal, '2028-02-29');
  assert.equal(hasil.per_tanggal[0].batas_retur[0].sisa_hari, 28);
});

// ---------------- Pengelompokan, urutan, semantik hari H ----------------

test('tenggat: beberapa jenis tenggat pada tanggal sama dan satu batch muncul di dua tanggal berbeda', () => {
  const pengaturan = { ...K.pengaturanAwal, tanggal_acuan: '2026-11-15' };
  const batches = [
    // Batch B00001: batas retur 2026-11-15 (hari H), ED 2027-02-15 -> keduanya masuk rentang 2026-11..2027-02
    buatBatchMentah({ id: 'B00001', nomor_batch: 'B-DUA', tanggal_kedaluwarsa: '2027-02-15', aturan_retur_bulan: 3 }),
    // Batch B00002: ED 2026-11-15 (hari H -> sudah_lewat true [A-19]), aturan 0
    buatBatchMentah({ id: 'B00002', nomor_batch: 'B-ED-H', tanggal_kedaluwarsa: '2026-11-15', aturan_retur_bulan: 0 }),
    // Batch B00003: batas retur 2026-11-14 (H-1 -> sudah_lewat true [A-05]), ED 2027-05-14 (di luar rentang)
    buatBatchMentah({ id: 'B00003', nomor_batch: 'B-LEWAT', tanggal_kedaluwarsa: '2027-05-14', aturan_retur_bulan: 6 }),
  ];

  const hasil = tenggat.daftarTenggatPerTanggal(batches, { bulan_awal: '2026-11', bulan_akhir: '2027-02' }, pengaturan, K);
  assert.deepEqual(
    hasil.per_tanggal.map((g) => g.tanggal),
    ['2026-11-14', '2026-11-15', '2027-02-15']
  );

  // 2026-11-14: batas retur lewat 1 hari
  const g14 = hasil.per_tanggal[0];
  assert.equal(g14.batas_retur[0].batch_id, 'B00003');
  assert.equal(g14.batas_retur[0].sisa_hari, -1);
  assert.equal(g14.batas_retur[0].sudah_lewat, true);
  assert.equal(g14.batas_retur[0].status_retur, 'lewat_batas');

  // 2026-11-15: batas retur (hari H -> belum lewat) + kedaluwarsa (hari H -> sudah lewat)
  const g15 = hasil.per_tanggal[1];
  assert.equal(g15.total, 2);
  assert.equal(g15.jumlah_batas_retur, 1);
  assert.equal(g15.jumlah_kedaluwarsa, 1);
  assert.deepEqual(
    g15.item.map((i) => `${i.jenis}:${i.batch_id}`),
    ['batas_retur:B00001', 'kedaluwarsa:B00002']
  );
  assert.equal(g15.batas_retur[0].sisa_hari, 0);
  assert.equal(g15.batas_retur[0].sudah_lewat, false); // [A-05]
  assert.equal(g15.batas_retur[0].status_retur, 'bisa_diretur');
  assert.equal(g15.kedaluwarsa[0].sisa_hari, 0);
  assert.equal(g15.kedaluwarsa[0].sudah_lewat, true); // [A-19]

  // 2027-02-15: ED dari batch B00001 juga muncul
  const gFeb = hasil.per_tanggal[2];
  assert.equal(gFeb.kedaluwarsa[0].batch_id, 'B00001');
  assert.equal(gFeb.kedaluwarsa[0].jenis, 'kedaluwarsa');
});

// ---------------- Filter jenis, hanya_aktif, dan input kosong ----------------

test('tenggat: filter hanya_aktif (default true) dan filter jenis', () => {
  const pengaturan = { ...K.pengaturanAwal, tanggal_acuan: '2026-10-31' };
  const rows = [
    buatBatchMentah({ id: 'B00001', tanggal_kedaluwarsa: '2027-02-15', aturan_retur_bulan: 3, jumlah_saat_ini: 10 }),
    buatBatchMentah({ id: 'B00002', tanggal_kedaluwarsa: '2026-11-20', aturan_retur_bulan: 0, jumlah_saat_ini: 5 }),
    buatBatchMentah({ id: 'B00003', tanggal_kedaluwarsa: '2026-11-25', aturan_retur_bulan: 0, jumlah_saat_ini: 0 }),
    buatBatchMentah({ id: 'B00004', tanggal_kedaluwarsa: '2026-11-26', aturan_retur_bulan: 0, jumlah_saat_ini: 5, status_retur: 'sudah_diretur' }),
    buatBatchMentah({ id: 'B00005', tanggal_kedaluwarsa: '2026-11-27', aturan_retur_bulan: 0, jumlah_saat_ini: 5, status_retur: 'dibuang' }),
  ];

  const defaultAktif = tenggat.daftarTenggatPerTanggal(rows, { bulan: '2026-11' }, pengaturan, K);
  assert.deepEqual(
    defaultAktif.per_tanggal.map((g) => g.tanggal),
    ['2026-11-15', '2026-11-20']
  );

  const hanyaRetur = tenggat.daftarTenggatPerTanggal(rows, { bulan: '2026-11', jenis: 'batas_retur' }, pengaturan, K);
  assert.equal(hanyaRetur.ringkasan.total_batas_retur, 1);
  assert.equal(hanyaRetur.ringkasan.total_kedaluwarsa, 0);
  assert.deepEqual(
    hanyaRetur.per_tanggal.map((g) => g.tanggal),
    ['2026-11-15']
  );

  const hanyaEd = tenggat.daftarTenggatPerTanggal(rows, { bulan: '2026-11', jenis: 'kedaluwarsa' }, pengaturan, K);
  assert.equal(hanyaEd.ringkasan.total_batas_retur, 0);
  assert.equal(hanyaEd.ringkasan.total_kedaluwarsa, 1);
  assert.deepEqual(
    hanyaEd.per_tanggal.map((g) => g.tanggal),
    ['2026-11-20']
  );

  const termasukNonaktif = tenggat.daftarTenggatPerTanggal(rows, { bulan: '2026-11', hanya_aktif: false }, pengaturan, K);
  assert.equal(termasukNonaktif.ringkasan.total_tenggat, 5);

  assert.throws(() => tenggat.daftarTenggatPerTanggal(rows, { bulan: '2026-11', jenis: 'salah' }, pengaturan, K), {
    status: 400,
    kode: 'ERR_VALIDASI',
  });
});

test('tenggat: dataset kosong, elemen null, dan tanggal_kedaluwarsa null aman tanpa error', () => {
  const kosong = tenggat.daftarTenggatPerTanggal([], { bulan: '2026-11' }, K.pengaturanAwal, K);
  assert.deepEqual(kosong.ringkasan, {
    total_tanggal: 0,
    total_tenggat: 0,
    total_batas_retur: 0,
    total_kedaluwarsa: 0,
  });
  assert.deepEqual(kosong.per_tanggal, []);

  const campuran = tenggat.daftarTenggatPerTanggal(
    [null, undefined, buatBatchMentah({ id: 'B00009', tanggal_kedaluwarsa: null })],
    { bulan: '2026-11' },
    K.pengaturanAwal,
    K
  );
  assert.equal(campuran.ringkasan.total_tenggat, 0);
  assert.deepEqual(campuran.per_tanggal, []);
});

test('tenggat: menerima objek hasil inventori.perkayaBatch dan menghitung nilai_stok konsisten', () => {
  const pengaturan = { ...K.pengaturanAwal, tanggal_acuan: '2026-10-31' };
  const diperkaya = inventori.perkayaBatch(buatBatchMentah(), pengaturan, K);
  const hasil = tenggat.daftarTenggatPerTanggal([diperkaya], { bulan: '2026-11' }, pengaturan, K);
  assert.equal(hasil.per_tanggal.length, 1);
  const item = hasil.per_tanggal[0].batas_retur[0];
  assert.equal(item.batch_id, 'B00001');
  assert.equal(item.nama_obat, 'Amoxicillin 500mg');
  assert.equal(item.distributor, 'PBF Dua');
  assert.equal(item.nilai_stok, 30002); // 20 x 1500.10
});

// ---------------- Integrasi layanan bisnis.laporan.daftarTenggat ----------------

test('layanan bisnis.laporan.daftarTenggat: memakai data fixture dan mengikuti perubahan aturan retur & tanggal acuan', async () => {
  const { bisnis } = siapkan();

  // Pada fixture (acuan 2026-10-31), bulan 2026-11 memiliki:
  // - Batch B00001: batas retur 2026-11-15 (aktif)
  // - Batch B00003: konsinyasi ED 2026-11-20 (aktif)
  // - Batch B00005: sudah_diretur (tidak boleh muncul)
  const nov = await bisnis.laporan.daftarTenggat({ bulan: '2026-11' });
  assert.equal(nov.tanggal_acuan, '2026-10-31');
  assert.equal(nov.ringkasan.total_tanggal, 2);
  assert.equal(nov.ringkasan.total_batas_retur, 1);
  assert.equal(nov.ringkasan.total_kedaluwarsa, 1);
  assert.deepEqual(
    nov.per_tanggal.map((g) => ({ tanggal: g.tanggal, item: g.item.map((i) => `${i.jenis}:${i.batch_id}`) })),
    [
      { tanggal: '2026-11-15', item: ['batas_retur:B00001'] },
      { tanggal: '2026-11-20', item: ['kedaluwarsa:B00003'] },
    ]
  );

  // Rentang multi-bulan lintas tahun 2026-11 s.d. 2027-04 juga menangkap:
  // - 2027-02-15 (ED batch B00001), 2027-02-20 (ED batch B00002), 2027-04-01 (batas retur batch B00006 default 6 bln)
  const lintas = await bisnis.laporan.daftarTenggat({ bulan_awal: '2026-11', bulan_akhir: '2027-04' });
  assert.deepEqual(
    lintas.per_tanggal.map((g) => g.tanggal),
    ['2026-11-15', '2026-11-20', '2027-02-15', '2027-02-20', '2027-04-01']
  );

  // Ubah aturan retur D01 dari 6 -> 3 bln: batch B00002 (ED 2027-02-20) batas returnya pindah ke 2026-11-20!
  await bisnis.pengaturan.ubahAturanRetur('D01', { bulan_sebelum_kedaluwarsa: 3 });
  const novSetelahAturan = await bisnis.laporan.daftarTenggat({ bulan: '2026-11' });
  const g20 = novSetelahAturan.per_tanggal.find((g) => g.tanggal === '2026-11-20');
  assert.ok(g20);
  assert.equal(g20.jumlah_batas_retur, 1);
  assert.equal(g20.jumlah_kedaluwarsa, 1);
  assert.deepEqual(
    g20.item.map((i) => `${i.jenis}:${i.batch_id}`),
    ['batas_retur:B00002', 'kedaluwarsa:B00003']
  );

  // Ubah tanggal acuan ke 2026-11-20 => batas retur batch 1 (15 Nov) sudah lewat, batch 2 (20 Nov) hari H belum lewat, ED batch 3 (20 Nov) sudah lewat
  await bisnis.pengaturan.ubah({ tanggal_acuan: '2026-11-20' });
  const novAcuanBaru = await bisnis.laporan.daftarTenggat({ bulan: '2026-11' });
  const b1 = novAcuanBaru.per_tanggal.find((g) => g.tanggal === '2026-11-15').batas_retur[0];
  const g20Baru = novAcuanBaru.per_tanggal.find((g) => g.tanggal === '2026-11-20');
  assert.equal(b1.sudah_lewat, true);
  assert.equal(b1.sisa_hari, -5);
  assert.equal(g20Baru.batas_retur[0].sudah_lewat, false);
  assert.equal(g20Baru.batas_retur[0].sisa_hari, 0);
  assert.equal(g20Baru.kedaluwarsa[0].sudah_lewat, true);
  assert.equal(g20Baru.kedaluwarsa[0].sisa_hari, 0);
});
