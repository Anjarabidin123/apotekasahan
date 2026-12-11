'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const express = require('express');
const request = require('supertest');
const {
  SPEK_ID,
  formatId,
  validId,
  ekstrakNomorId,
  idBerikutnyaDariMaks,
  idBerikutnyaDariDaftar,
  bandingkanId,
  buatRepoMemori,
  buatRepoPostgres,
} = require('../../src/bisnis');
const { buatRouterBisnis } = require('../../src/bisnis/http/router');
const { siapkan } = require('../../test-support/fixture');

test('formatId, validId, dan ekstrakNomorId untuk batch, obat, dan distributor', () => {
  assert.equal(formatId('batch', 1), 'B00001');
  assert.equal(formatId('batch', 1409), 'B01409');
  assert.equal(formatId('batch', 100000), 'B100000');

  assert.equal(formatId('obat', 1), 'OBT001');
  assert.equal(formatId('obat', 212), 'OBT212');
  assert.equal(formatId('obat', 1000), 'OBT1000');

  assert.equal(formatId('distributor', 1), 'D01');
  assert.equal(formatId('distributor', 14), 'D14');
  assert.equal(formatId('distributor', 100), 'D100');

  assert.equal(validId('batch', 'B00001'), true);
  assert.equal(validId('batch', 'B100000'), true);
  assert.equal(validId('obat', 'OBT001'), true);
  assert.equal(validId('distributor', 'D01'), true);

  // Format asal-asalan harus ditolak
  for (const [entitas, buruk] of [
    ['batch', 'b00001'],
    ['batch', 'B0001'],
    ['batch', 'B00000'],
    ['batch', 'B-00001'],
    ['batch', '1'],
    ['batch', 1],
    ['batch', ' B00001 '],
    ['obat', 'OBT-001'],
    ['obat', 'OBT01'],
    ['obat', 'OBT000'],
    ['obat', 'obt001'],
    ['distributor', 'DST-001'],
    ['distributor', 'D1'],
    ['distributor', 'D00'],
    ['distributor', 'd01'],
  ]) {
    assert.equal(validId(entitas, buruk), false, `${entitas} harus menolak ${JSON.stringify(buruk)}`);
    assert.equal(ekstrakNomorId(entitas, buruk), null);
  }

  assert.equal(ekstrakNomorId('batch', 'B01409'), 1409);
  assert.equal(ekstrakNomorId('obat', 'OBT212'), 212);
  assert.equal(ekstrakNomorId('distributor', 'D14'), 14);
  assert.throws(() => formatId('batch', 0));
  assert.throws(() => formatId('tidak_ada', 1));
});

test('bandingkanId mengurutkan secara numerik bukan alfabetis murni', () => {
  const acak = ['B00010', 'B100000', 'B00002', 'B00001', 'B99999'];
  assert.deepEqual([...acak].sort(bandingkanId), ['B00001', 'B00002', 'B00010', 'B99999', 'B100000']);

  const dist = ['D10', 'D100', 'D02', 'D01', 'D99'];
  assert.deepEqual([...dist].sort(bandingkanId), ['D01', 'D02', 'D10', 'D99', 'D100']);

  assert.ok(bandingkanId('B00001', null) < 0);
  assert.ok(bandingkanId(null, 'B00001') > 0);
  assert.equal(bandingkanId(null, null), 0);
});

test('idBerikutnyaDariMaks & idBerikutnyaDariDaftar menghasilkan urutan inkremen dari ID terakhir', () => {
  assert.deepEqual(idBerikutnyaDariMaks('batch', 0, 2), ['B00001', 'B00002']);
  assert.deepEqual(idBerikutnyaDariMaks('batch', 99999, 2), ['B100000', 'B100001']);
  assert.deepEqual(idBerikutnyaDariMaks('distributor', 99, 2), ['D100', 'D101']);
  assert.deepEqual(idBerikutnyaDariMaks('obat', 999, 2), ['OBT1000', 'OBT1001']);

  assert.deepEqual(
    idBerikutnyaDariDaftar('batch', ['B00001', 'B01409', 'B00002', 'TIDAK-VALID', null], 3),
    ['B01410', 'B01411', 'B01412']
  );
  assert.throws(() => idBerikutnyaDariMaks('batch', 0, 0));
  assert.throws(() => idBerikutnyaDariMaks('batch', -1, 1));
});

test('inMemory repo: buatIdBerikutnya & buatDaftarIdBerikutnya memeriksa DB otomatis', async () => {
  const kosong = buatRepoMemori();
  assert.equal(await kosong.buatIdBerikutnya('batch'), 'B00001');
  assert.equal(await kosong.buatIdBerikutnya('obat'), 'OBT001');
  assert.equal(await kosong.buatIdBerikutnya('distributor'), 'D01');

  const terisi = buatRepoMemori({
    distributor: [{ id: 'D01' }, { id: 'D14' }],
    obat: [{ id: 'OBT001' }, { id: 'OBT212' }],
    batch: [{ id: 'B00001' }, { id: 'B01409' }, { id: 'B00050' }],
  });
  assert.equal(await terisi.buatIdBerikutnya('distributor'), 'D15');
  assert.equal(await terisi.buatIdBerikutnya('obat'), 'OBT213');
  assert.deepEqual(await terisi.buatDaftarIdBerikutnya('batch', 3), ['B01410', 'B01411', 'B01412']);

  await assert.rejects(terisi.buatIdBerikutnya('pengguna'));
  await assert.rejects(terisi.buatDaftarIdBerikutnya('batch', 0));
});

test('postgres repo: buatDaftarIdBerikutnya mengunci advisory lock lalu membaca MAX numerik di transaksi', async () => {
  const log = [];
  const execMock = async (t, p) => {
    const sql = t.trim().replace(/\s+/g, ' ');
    log.push({ sql, p });
    if (sql.includes('MAX(CAST(SUBSTRING')) {
      if (sql.includes('FROM batch')) return { rows: [{ maks: 1409 }] };
      if (sql.includes('FROM obat')) return { rows: [{ maks: 212 }] };
      if (sql.includes('FROM distributor')) return { rows: [{ maks: 14 }] };
    }
    return { rows: [] };
  };
  const client = { query: execMock, release: () => log.push({ sql: 'RELEASE', p: undefined }) };
  const pool = { query: execMock, connect: async () => client };
  const repo = buatRepoPostgres(pool);

  const hasil = await repo.transaksi(async (tx) => ({
    batches: await tx.buatDaftarIdBerikutnya('batch', 2),
    obat: await tx.buatIdBerikutnya('obat'),
    dist: await tx.buatIdBerikutnya('distributor'),
  }));

  assert.deepEqual(hasil, {
    batches: ['B01410', 'B01411'],
    obat: 'OBT213',
    dist: 'D15',
  });

  // Verifikasi advisory lock dipanggil sebelum query MAX pada tiap entitas
  const idxLockBatch = log.findIndex((l) => l.sql === 'SELECT pg_advisory_xact_lock(hashtext($1))' && l.p[0] === 'id_seq:batch');
  const idxMaxBatch = log.findIndex((l) => l.sql.includes('FROM batch') && l.sql.includes('MAX(CAST(SUBSTRING'));
  assert.ok(idxLockBatch > 0 && idxMaxBatch === idxLockBatch + 1);
  assert.deepEqual(log[idxMaxBatch].p, [SPEK_ID.batch.sqlTangkap, SPEK_ID.batch.sqlCocok]);
});

test('batchMasuk.siapkan menolak distributor_id, obat_id, dan id manual yang tidak sesuai format', async () => {
  const { bisnis } = siapkan();
  await assert.rejects(
    bisnis.batchMasuk.siapkan({
      distributor_id: 2,
      tanggal_masuk: '2026-10-18',
      items: [{ obat_id: 'OBT001', nomor_batch: 'BMX', tanggal_kedaluwarsa: '2027-06-01', jumlah: 10, harga_beli_satuan: 1000 }],
    }),
    (e) => e.status === 400 && e.detail.some((d) => d.field === 'distributor_id')
  );

  await assert.rejects(
    bisnis.batchMasuk.siapkan({
      distributor_id: 'D02',
      tanggal_masuk: '2026-10-18',
      items: [{ id: 'BATCH-ASAL', obat_id: 'OBT-001', nomor_batch: 'BMX', tanggal_kedaluwarsa: '2027-06-01', jumlah: 10, harga_beli_satuan: 1000 }],
    }),
    (e) => {
      const fields = e.detail.map((d) => d.field);
      assert.ok(fields.includes('items[0].id'));
      assert.ok(fields.includes('items[0].obat_id'));
      return e.status === 400;
    }
  );
});

test('HTTP router menolak ID integer atau format asal-asalan dengan 400 ERR_VALIDASI', async () => {
  const { bisnis } = siapkan();
  const app = express();
  app.use(express.json());
  app.use((req, _res, next) => { req.user = { id: 1, role: 'admin' }; next(); });
  app.use('/api/v1', buatRouterBisnis({ bisnis }));

  for (const req of [
    request(app).get('/api/v1/batches/1'),
    request(app).get('/api/v1/batches/b00001'),
    request(app).get('/api/v1/batches?distributor_id=1'),
    request(app).get('/api/v1/batches?obat_id=OBT-001'),
    request(app).put('/api/v1/pengaturan/aturan-retur/1').send({ bulan_sebelum_kedaluwarsa: 3 }),
    request(app).post('/api/v1/penyesuaian-stok').send({ batch_id: 'B-1', jumlah_sesudah: 5 }),
    request(app).post('/api/v1/risiko/hitung-ulang').send({ batch_ids: ['1'] }),
  ]) {
    const res = await req.expect(400);
    assert.equal(res.body.error_kode, 'ERR_VALIDASI');
  }
});
