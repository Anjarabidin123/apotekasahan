'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const express = require('express');
const request = require('supertest');
const { siapkan } = require('../../test-support/fixture');
const { buatRouterBisnis } = require('../../src/bisnis/http/router');

/** App uji: "middleware JWT" palsu mengisi req.user dari header X-Peran. */
function buatApp(opsi) {
  const { bisnis, repo } = siapkan(opsi);
  const app = express();
  app.use(express.json());
  app.use((req, _res, next) => {
    const peran = req.get('X-Peran');
    if (peran) req.user = { id: peran === 'admin' ? 1 : 2, role: peran };
    next();
  });
  app.use('/api/v1', buatRouterBisnis({ bisnis }));
  return { app, repo };
}

test('auth: tanpa login 401, karyawan ke pengaturan 403 (TC-AUTH-004)', async () => {
  const { app } = buatApp();
  await request(app).get('/api/v1/pengingat').expect(401);
  const r = await request(app).get('/api/v1/pengaturan').set('X-Peran', 'karyawan').expect(403);
  assert.equal(r.body.sukses, false);
  await request(app).get('/api/v1/dashboard/ringkasan').set('X-Peran', 'karyawan').expect(403);
});

test('GET /dashboard/analitik memerlukan admin dan format bulan YYYY-MM', async () => {
  const { app } = buatApp();
  await request(app).get('/api/v1/dashboard/analitik?bulan=2026-11').expect(401);
  await request(app).get('/api/v1/dashboard/analitik?bulan=2026-13').set('X-Peran', 'admin').expect(400);

  const response = await request(app)
    .get('/api/v1/dashboard/analitik?bulan=2026-11')
    .set('X-Peran', 'admin')
    .expect(200);
  assert.equal(response.body.data.bulan, '2026-11');
  assert.equal(response.body.data.nilai_persediaan_aktif, null);
  assert.equal(response.body.data.nilai_stok_berisiko, 0);
  assert.equal(typeof response.body.data.jumlah_batch_berisiko, 'number');
  assert.equal(response.body.data.omzet_penjualan, 0);
  assert.deepEqual(response.body.data.penjualan_per_kategori, []);
  assert.equal(response.body.data.penjualan_12_bulan.length, 12);
  assert.deepEqual(response.body.data.penjualan_12_bulan[0], { bulan: '2025-12', total_penjualan: 0 });
  assert.deepEqual(response.body.data.penjualan_12_bulan[11], { bulan: '2026-11', total_penjualan: 0 });
  assert.ok(Array.isArray(response.body.data.distribusi_status_risiko));
  assert.ok(response.body.data.distribusi_status_risiko.length > 0);
  const jumlahPersentase = response.body.data.distribusi_status_risiko
    .reduce((total, item) => total + item.persentase, 0);
  assert.ok(Math.abs(jumlahPersentase - 100) <= 0.02);
});

test('GET /pengaturan dan PUT validasi', async () => {
  const { app } = buatApp();
  const g = await request(app).get('/api/v1/pengaturan').set('X-Peran', 'admin').expect(200);
  assert.deepEqual(g.body.data, { tanggal_acuan: '2026-10-31', stok_minimum_default: 10, batas_kedaluwarsa_warning_hari: 90, batas_retur_warning_hari: 30 });

  const bad = await request(app).put('/api/v1/pengaturan').set('X-Peran', 'admin').send({ stok_minimum_default: -1, tanggal_acuan: '31-10-2026' }).expect(400);
  assert.equal(bad.body.error_kode, 'ERR_VALIDASI');
  assert.deepEqual(bad.body.detail.map((d) => d.field).sort(), ['stok_minimum_default', 'tanggal_acuan']);

  await request(app).put('/api/v1/pengaturan').set('X-Peran', 'admin').send({ tanggal_acuan: '2026-02-30' }).expect(400);

  const ok = await request(app).put('/api/v1/pengaturan').set('X-Peran', 'admin').send({ stok_minimum_default: 12 }).expect(200);
  assert.equal(ok.body.data.stok_minimum_default, 12);
});

test('PUT aturan retur: pilihan tidak valid 400, valid 200 dengan jumlah batch terdampak', async () => {
  const { app } = buatApp();
  await request(app).put('/api/v1/pengaturan/aturan-retur/D01').set('X-Peran', 'admin').send({ bulan_sebelum_kedaluwarsa: 2 }).expect(400);
  const r = await request(app).put('/api/v1/pengaturan/aturan-retur/D01').set('X-Peran', 'admin').send({ bulan_sebelum_kedaluwarsa: 3 }).expect(200);
  assert.equal(r.body.data.total_batch_terdampak, 2);
  assert.match(r.body.pesan, /2 batch terkait/);
  await request(app).put('/api/v1/pengaturan/aturan-retur/D99').set('X-Peran', 'admin').send({ bulan_sebelum_kedaluwarsa: 3 }).expect(404);
});

test('POST /penyesuaian-stok: -5 => 422 ERR_INVALID_STOCK_VALUE, valid => 200', async () => {
  const { app } = buatApp();
  const bad = await request(app).post('/api/v1/penyesuaian-stok').set('X-Peran', 'karyawan').send({ batch_id: 'B00001', jumlah_sesudah: -5 }).expect(422);
  assert.equal(bad.body.error_kode, 'ERR_INVALID_STOCK_VALUE');
  assert.equal(bad.body.pesan, 'Jumlah stok fisik sesudah penyesuaian tidak boleh kurang dari 0');
  await request(app).post('/api/v1/penyesuaian-stok').set('X-Peran', 'karyawan').send({ batch_id: 'B00001' }).expect(400);
  const ok = await request(app).post('/api/v1/penyesuaian-stok').set('X-Peran', 'karyawan').send({ batch_id: 'B00001', jumlah_sesudah: 15, alasan: 'Kemasan Bocor' }).expect(200);
  assert.equal(ok.body.data.selisih, -5);
});

test('GET /pengingat dan /pengingat/notifikasi', async () => {
  const { app } = buatApp();
  const r = await request(app).get('/api/v1/pengingat?tipe=semua').set('X-Peran', 'karyawan').expect(200);
  assert.equal(r.body.data.tanggal_acuan_sistem, '2026-10-31');
  assert.ok(Array.isArray(r.body.data.daftar_item));
  await request(app).get('/api/v1/pengingat?tipe=ngawur').set('X-Peran', 'karyawan').expect(400);
  const n = await request(app).get('/api/v1/pengingat/notifikasi').set('X-Peran', 'karyawan').expect(200);
  assert.ok(n.body.data.length > 0);
});

test('GET /batches dengan filter, paginasi, dan agregasi; /batches/:id', async () => {
  const { app } = buatApp();
  const r = await request(app).get('/api/v1/batches?limit=2&page=1').set('X-Peran', 'karyawan').expect(200);
  assert.equal(r.body.data.length, 2);
  assert.equal(r.body.meta.total_data, 5);
  assert.equal(r.body.meta.total_halaman, 3);
  assert.equal(r.body.meta.agregasi.total_nilai, 257507);
  assert.equal(r.body.data[0]._nilaiSen, undefined);
  await request(app).get('/api/v1/batches?status_risiko=parah').set('X-Peran', 'karyawan').expect(400);
  const d = await request(app).get('/api/v1/batches/B00001').set('X-Peran', 'karyawan').expect(200);
  assert.equal(d.body.data.nomor_batch, 'A-MENDESAK');
  await request(app).get('/api/v1/batches/B99999').set('X-Peran', 'karyawan').expect(404);
});

test('GET /dashboard/ringkasan konsisten dengan /batches', async () => {
  const { app } = buatApp();
  const dash = await request(app).get('/api/v1/dashboard/ringkasan').set('X-Peran', 'admin').expect(200);
  const tabel = await request(app).get('/api/v1/batches').set('X-Peran', 'admin').expect(200);
  assert.equal(dash.body.data.total_nilai_persediaan, tabel.body.meta.agregasi.total_nilai);
});

test('GET /dashboard/analisis-ds: 401 tanpa login, 403 karyawan, 200 admin konsisten dengan ringkasan & aman saat kosong', async () => {
  const { app } = buatApp();
  await request(app).get('/api/v1/dashboard/analisis-ds').expect(401);
  await request(app).get('/api/v1/dashboard/analisis-ds').set('X-Peran', 'karyawan').expect(403);

  const dash = await request(app).get('/api/v1/dashboard/ringkasan').set('X-Peran', 'admin').expect(200);
  const ds = await request(app).get('/api/v1/dashboard/analisis-ds').set('X-Peran', 'admin').expect(200);
  assert.equal(ds.body.sukses, true);
  assert.equal(ds.body.data.tanggal_acuan, dash.body.data.tanggal_acuan);
  assert.ok(Array.isArray(ds.body.data.temuan_utama) && ds.body.data.temuan_utama.length > 0);
  assert.ok(Array.isArray(ds.body.data.rekomendasi_aksi) && ds.body.data.rekomendasi_aksi.length > 0);
  assert.equal(ds.body.data.metrik.total_batch_aktif, dash.body.data.total_batch_aktif);
  assert.equal(ds.body.data.metrik.jumlah_batch_berisiko, dash.body.data.jumlah_batch_berisiko_tinggi);
  assert.equal(ds.body.data.metrik.total_nilai_persediaan, dash.body.data.total_nilai_persediaan);

  // Skenario data kosong (tidak boleh menghasilkan NaN atau crash)
  const { app: appKosong } = buatApp({ data: { pengaturan: { tanggal_acuan: '2026-10-31' }, batch: [], obat: [], distributor: [], aturan_retur: [] } });
  const kosong = await request(appKosong).get('/api/v1/dashboard/analisis-ds').set('X-Peran', 'admin').expect(200);
  assert.equal(kosong.body.data.metrik.total_batch_aktif, 0);
  assert.equal(kosong.body.data.metrik.persen_nilai_retur_singkat, 0);
  assert.ok(kosong.body.data.temuan_utama.length > 0);
  assert.ok(kosong.body.data.rekomendasi_aksi.length > 0);
});

test('POST /risiko/hitung-ulang (admin)', async () => {
  const { app } = buatApp();
  const r = await request(app).post('/api/v1/risiko/hitung-ulang').set('X-Peran', 'admin').send({}).expect(200);
  assert.equal(r.body.data.diproses, 3);
});
