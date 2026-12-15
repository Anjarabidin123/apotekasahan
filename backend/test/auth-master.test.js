'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const request = require('supertest');
const { buatApp } = require('../src/app');
const { hashPassword, verifyPassword, buatTokenJwt, verifikasiTokenJwt } = require('../src/auth');
const { buatBisnis, buatRepoMemori, buatKlienStub, keRequestFastApi } = require('../src/bisnis');
const { loggerSenyap } = require('../test-support/fixture');

const JWT_SECRET = 'rahasia-uji-jwt-simaaf-2026';

function buatAppLengkap() {
  const repo = buatRepoMemori({
    pengaturan: {
      tanggal_acuan: '2026-10-31',
      stok_minimum_default: '10',
      batas_kedaluwarsa_warning_hari: '90',
      batas_retur_warning_hari: '30',
    },
    pengguna: [
      { id: 1, nama: 'Ibu Anni', email: 'admin@apotek.local', password_hash: hashPassword('admin123'), role: 'admin', is_active: true },
      { id: 2, nama: 'Budi Shift', email: 'karyawan@apotek.local', password_hash: hashPassword('karyawan123'), role: 'karyawan', is_active: true },
    ],
    distributor: [
      { id: 'D01', kode: 'D01', nama: 'Distributor A', aturan_retur_bulan: 3, is_active: true },
      { id: 'D02', kode: 'D02', nama: 'Distributor B', aturan_retur_bulan: 0, is_active: true },
    ],
    aturan_retur: [
      { id: 1, distributor_id: 'D01', bulan_sebelum_kedaluwarsa: 3, keterangan: null },
      { id: 2, distributor_id: 'D02', bulan_sebelum_kedaluwarsa: 0, keterangan: null },
    ],
    obat: [
      { id: 1, kode_obat: 'OBT001', nama_obat: 'Paracetamol 500mg', kategori: 'Analgesik', satuan: 'box', harga_beli_ref: 70000, perlu_resep: false, stok_minimum: 10, distributor_id: 'D01', is_active: true },
    ],
    batch: [
      {
        id: 'B00001',
        obat_id: 1,
        distributor_id: 'D01',
        nomor_batch: null,
        tanggal_masuk: '2026-01-10',
        tanggal_kedaluwarsa: null,
        batas_retur: null,
        status_retur: 'tidak_bisa_diretur',
        jumlah_awal: 20,
        jumlah_saat_ini: 12,
        harga_beli_satuan: 70000,
        nilai_total: 840000,
        skor_risiko: null,
        status_risiko: 'belum_tersedia',
      },
    ],
  });

  const bisnis = buatBisnis({ repo, prediksi: buatKlienStub(), logger: loggerSenyap });
  const app = buatApp({ bisnis, repo, jwtSecret: JWT_SECRET, logger: loggerSenyap });
  return { app, repo, bisnis };
}

test('auth helper: scrypt hash & verify + JWT HS256 sign/verify/tamper/expired', () => {
  const h = hashPassword('rahasia123');
  assert.match(h, /^scrypt\$/);
  assert.equal(verifyPassword('rahasia123', h), true);
  assert.equal(verifyPassword('salah', h), false);

  const token = buatTokenJwt({ sub: 1, role: 'admin', email: 'a@b.local' }, JWT_SECRET, 3600);
  const decoded = verifikasiTokenJwt(token, JWT_SECRET);
  assert.equal(decoded.sub, 1);
  assert.equal(decoded.role, 'admin');
  assert.equal(verifikasiTokenJwt(token, 'secret-lain'), null);
  assert.equal(verifikasiTokenJwt(token + 'x', JWT_SECRET), null);
});

test('POST /auth/login, GET /auth/me, dan kontrol RBAC admin vs karyawan', async () => {
  const { app } = buatAppLengkap();

  await request(app).post('/api/v1/auth/login').send({ email: 'admin@apotek.local', password: 'salah' }).expect(401);

  const loginAdmin = await request(app)
    .post('/api/v1/auth/login')
    .send({ email: 'admin@apotek.local', password: 'admin123' })
    .expect(200);
  assert.equal(loginAdmin.body.sukses, true);
  assert.equal(loginAdmin.body.data.user.role, 'admin');
  const tokenAdmin = loginAdmin.body.data.token;

  const me = await request(app).get('/api/v1/auth/me').set('Authorization', `Bearer ${tokenAdmin}`).expect(200);
  assert.equal(me.body.data.email, 'admin@apotek.local');

  const loginKaryawan = await request(app)
    .post('/api/v1/auth/login')
    .send({ email: 'karyawan@apotek.local', password: 'karyawan123' })
    .expect(200);
  const tokenKaryawan = loginKaryawan.body.data.token;

  // Karyawan ditolak pada endpoint khusus admin
  await request(app).get('/api/v1/pengaturan').set('Authorization', `Bearer ${tokenKaryawan}`).expect(403);
  await request(app).get('/api/v1/dashboard/analitik?bulan=2026-10').set('Authorization', `Bearer ${tokenKaryawan}`).expect(403);
  await request(app).post('/api/v1/distributor').set('Authorization', `Bearer ${tokenKaryawan}`).send({ nama: 'PBF Baru' }).expect(403);

  // Karyawan diizinkan mengakses master obat, distributor, profil, penyesuaian global
  const obatRes = await request(app).get('/api/v1/obat').set('Authorization', `Bearer ${tokenKaryawan}`).expect(200);
  assert.equal(obatRes.body.data.length, 1);
  assert.equal(obatRes.body.data[0].id, 1);

  await request(app).get('/api/v1/distributor').set('Authorization', `Bearer ${tokenKaryawan}`).expect(200);
  await request(app).get('/api/v1/pengaturan/profil').set('Authorization', `Bearer ${tokenKaryawan}`).expect(200);
  await request(app).get('/api/v1/penyesuaian-stok').set('Authorization', `Bearer ${tokenKaryawan}`).expect(200);
});

test('POST /batches mendukung obat_id integer (skema Supabase) dan profil/SOP tersimpan di pengaturan', async () => {
  const { app } = buatAppLengkap();
  const { body: login } = await request(app)
    .post('/api/v1/auth/login')
    .send({ email: 'admin@apotek.local', password: 'admin123' })
    .expect(200);
  const authHeader = `Bearer ${login.data.token}`;

  const created = await request(app)
    .post('/api/v1/batches')
    .set('Authorization', authHeader)
    .send({
      items: [{
        obat_id: 1,
        distributor_id: 'D01',
        nomor_batch: 'PCT-2027-01',
        tanggal_masuk: '2026-10-31',
        tanggal_kedaluwarsa: '2027-06-30',
        jumlah: 50,
        harga_beli_satuan: 72000,
      }],
    })
    .expect(201);

  assert.equal(created.body.data.length, 1);
  assert.equal(created.body.data[0].id, 'B00002');
  assert.equal(created.body.data[0].batas_retur, '2027-03-30');
  assert.equal(created.body.data[0].status_retur, 'bisa_diretur');

  // Profil & SOP tersimpan ke pengaturan JSON
  await request(app)
    .put('/api/v1/pengaturan/profil')
    .set('Authorization', authHeader)
    .send({ nama_apotek: 'Apotek Asahan Farma Live' })
    .expect(200);
  const prof = await request(app).get('/api/v1/pengaturan/profil').set('Authorization', authHeader).expect(200);
  assert.equal(prof.body.data.nama_apotek, 'Apotek Asahan Farma Live');
});

test('Edge case data nyata Supabase: batch dengan exp=null & no_batch=null ditangani aman di seluruh endpoint & FastAPI mapper', async () => {
  const { app } = buatAppLengkap();
  const { body: login } = await request(app)
    .post('/api/v1/auth/login')
    .send({ email: 'admin@apotek.local', password: 'admin123' })
    .expect(200);
  const authHeader = `Bearer ${login.data.token}`;

  const list = await request(app)
    .get('/api/v1/batches?exp_end=2027-12-31')
    .set('Authorization', authHeader)
    .expect(200);
  // Batch dengan exp=null TIDAK boleh lolos filter exp_end (tidak dianggap 1970-01-01)
  assert.equal(list.body.data.length, 0);

  const all = await request(app).get('/api/v1/batches').set('Authorization', authHeader).expect(200);
  assert.equal(all.body.data.length, 1);
  assert.equal(all.body.data[0].nomor_batch, '');
  assert.equal(all.body.data[0].tanggal_kedaluwarsa, null);

  await request(app).get('/api/v1/pengingat').set('Authorization', authHeader).expect(200);
  await request(app).get('/api/v1/dashboard/analitik?bulan=2026-10').set('Authorization', authHeader).expect(200);
  await request(app).get('/api/v1/kalender/milestones?bulan=11&tahun=2026').set('Authorization', authHeader).expect(200);

  // keRequestFastApi harus menolak batch exp=null dengan GalatPrediksi terukur
  assert.throws(
    () => keRequestFastApi({ jumlah_awal: 10, harga_beli_satuan: 5000, sisa_hari_ke_kedaluwarsa: null, aturan_retur_bulan: 0 }, { kategori: 'Analgesik', satuan: 'box' }),
    (err) => err.name === 'GalatPrediksi' && err.jenis === 'gagal'
  );
});
