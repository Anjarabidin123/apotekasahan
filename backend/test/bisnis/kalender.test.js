'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const request = require('supertest');
const express = require('express');
const kalender = require('../../src/bisnis/domain/kalender');
const { buatRouterBisnis } = require('../../src/bisnis/http/router');
const { siapkan } = require('../../test-support/fixture');

function app() {
  const { bisnis } = siapkan();
  const a = express();
  a.use((req, _res, next) => { req.user = { id: 2, role: 'karyawan' }; next(); });
  a.use('/api/v1', buatRouterBisnis({ bisnis }));
  return a;
}

test('parameter bulan: dua bentuk, tahun penuh, dan validasi', () => {
  assert.deepEqual(kalender.uraiParameterBulan({ bulan: '11', tahun: '2026' }), { tahun: 2026, bulan: 11, bulan_awal: '2026-11', bulan_akhir: '2026-11' });
  assert.equal(kalender.uraiParameterBulan({ bulan: '2026-02' }).bulan_awal, '2026-02');
  assert.deepEqual(kalender.uraiParameterBulan({}, '2026-10-31'), { tahun: 2026, bulan: null, bulan_awal: '2026-01', bulan_akhir: '2026-12' });
  assert.throws(() => kalender.uraiParameterBulan({ bulan: '13', tahun: '2026' }), { kode: 'ERR_VALIDASI' });
  assert.throws(() => kalender.uraiParameterBulan({ bulan: 'abc' }), { kode: 'ERR_VALIDASI' });
});

test('GET /kalender/milestones mengikuti skema MilestonesResponse', async () => {
  const r = await request(app()).get('/api/v1/kalender/milestones?bulan=11&tahun=2026').expect(200);
  assert.equal(r.body.sukses, true);
  assert.equal(r.body.bulan, 11);
  assert.equal(r.body.tahun, 2026);
  assert.equal(r.body.total_kejadian, r.body.data.length);
  assert.ok(r.body.data.length > 0, 'fixture punya tenggat di Nov 2026');
  for (const it of r.body.data) {
    assert.ok(['retur', 'exp'].includes(it.type));
    assert.match(it.date, /^2026-11-\d\d$/);
    for (const k of ['title', 'batch_id', 'nama_obat', 'nomor_batch', 'nama_distributor', 'stok', 'color']) assert.ok(it[k] !== undefined, k);
  }
  const tanggal = r.body.data.map((i) => i.date);
  assert.deepEqual(tanggal, [...tanggal].sort());
});

test('milestone bulan tak valid => 400; ics: header & isi RFC 5545', async () => {
  await request(app()).get('/api/v1/kalender/milestones?bulan=13&tahun=2026').expect(400);
  const r = await request(app()).get('/api/v1/kalender/export.ics?bulan=11&tahun=2026').expect(200);
  assert.match(r.headers['content-type'], /text\/calendar/);
  assert.match(r.headers['content-disposition'], /simaaf-kalender-2026-11\.ics/);
  assert.ok(r.text.startsWith('BEGIN:VCALENDAR\r\n'));
  assert.ok(r.text.endsWith('END:VCALENDAR\r\n'));
  assert.equal((r.text.match(/BEGIN:VEVENT/g) || []).length, (r.text.match(/END:VEVENT/g) || []).length);
  await request(app()).get('/api/v1/kalender/ekspor-ics?bulan=2026-11').expect(200);
});

test('ics: karakter khusus di-escape dan baris panjang dilipat', () => {
  const teks = kalender.buatIcs([{ type: 'retur', batch_id: 'B00001', date: '2026-11-05', title: 'Retur: A, B; C ' + 'x'.repeat(100), nomor_batch: 'N1', nama_distributor: 'PBF', stok: 3 }], { stempel: '2026-12-07T00:00:00.000Z' });
  assert.match(teks, /DTSTAMP:20261207T000000Z/);
  assert.match(teks, /DTEND;VALUE=DATE:20261106/);
  assert.match(teks, /A\\, B\; C/);
  for (const baris of teks.split('\r\n')) assert.ok(Buffer.byteLength(baris) <= 75, baris);
});

test('hari libur: ada untuk 2026, tahun lain ditandai belum tersedia', async () => {
  const a = app();
  const r = await request(a).get('/api/v1/kalender/hari-libur?tahun=2026').expect(200);
  assert.ok(r.body.data.some((h) => h.tanggal === '2026-08-17'));
  assert.equal(r.body.meta.data_tersedia, true);
  const r2 = await request(a).get('/api/v1/kalender/hari-libur?tahun=2030').expect(200);
  assert.deepEqual(r2.body.data, []);
  assert.equal(r2.body.meta.data_tersedia, false);
  await request(a).get('/api/v1/kalender/hari-libur').expect(400);
});
