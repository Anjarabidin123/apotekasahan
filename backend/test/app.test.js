'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const request = require('supertest');
const { buatApp } = require('../src/app');
const { siapkan, loggerSenyap } = require('../test-support/fixture');

function app(opsi = {}) {
  const { bisnis } = siapkan();
  return buatApp({ bisnis, logger: loggerSenyap, ...opsi });
}

test('GET /api/v1/health tanpa login', async () => {
  const r = await request(app()).get('/api/v1/health').expect(200);
  assert.equal(r.body.sukses, true);
  assert.equal(r.body.data.status, 'ok');
});

test('endpoint tidak dikenal balikin 404 format standar', async () => {
  const r = await request(app()).get('/api/v1/nggak-ada').expect(404);
  assert.equal(r.body.sukses, false);
  assert.equal(r.body.error_kode, 'ERR_TIDAK_DITEMUKAN');
});

test('body JSON rusak balikin 400', async () => {
  const r = await request(app())
    .post('/api/v1/penyesuaian-stok')
    .set('Content-Type', 'application/json')
    .send('{rusak')
    .expect(400);
  assert.equal(r.body.error_kode, 'ERR_VALIDASI');
});

test('router bisnis kepasang dan tetap minta login', async () => {
  await request(app()).get('/api/v1/pengingat').expect(401);
});

test('header X-Peran cuma jalan kalo diizinin', async () => {
  await request(app()).get('/api/v1/pengingat').set('X-Peran', 'admin').expect(401);
  await request(app({ izinkanHeaderPeran: true })).get('/api/v1/pengingat').set('X-Peran', 'admin').expect(200);
});

test('cors cuma buat origin yang didaftarin', async () => {
  const a = app({ asalCors: ['https://demosimaaf.web.id'] });
  const ok = await request(a).get('/api/v1/health').set('Origin', 'https://demosimaaf.web.id');
  assert.equal(ok.headers['access-control-allow-origin'], 'https://demosimaaf.web.id');
  const lain = await request(a).get('/api/v1/health').set('Origin', 'https://jahat.example');
  assert.equal(lain.headers['access-control-allow-origin'], undefined);
});
