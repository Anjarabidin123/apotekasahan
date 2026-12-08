'use strict';

const { buatApp } = require('./app');
const { buatBisnis, buatRepoMemori, buatRepoPostgres, buatKlienDariEnv, buatPenjadwalRisiko } = require('./bisnis');
const { buatPool } = require('./db');

const env = process.env;

function buatRepo() {
  if (env.DATABASE_URL) {
    const pool = buatPool(env.DATABASE_URL);
    return { repo: buatRepoPostgres(pool), pool, sumber: 'postgres' };
  }
  if (env.NODE_ENV === 'production') throw new Error('DATABASE_URL wajib diisi di production');
  const { dataAwal } = require('../test-support/fixture');
  return { repo: buatRepoMemori(dataAwal()), pool: null, sumber: 'memori (DATABASE_URL kosong)' };
}

function bacaOpsiJadwal(sumberEnv) {
  const aktif = String(sumberEnv.JADWAL_RISIKO_AKTIF || '').toLowerCase() === 'true';
  const jam = sumberEnv.JADWAL_RISIKO_JAM || undefined;
  const offsetMentah = sumberEnv.JADWAL_RISIKO_ZONA_OFFSET_MENIT;
  const zonaOffsetMenit = offsetMentah !== undefined && String(offsetMentah).trim() !== '' ? Number(offsetMentah) : undefined;
  return { aktif, ...(jam ? { jam } : {}), ...(Number.isFinite(zonaOffsetMenit) ? { zonaOffsetMenit } : {}) };
}

const { repo, pool, sumber } = buatRepo();
const jadwalMalam = bacaOpsiJadwal(env);
const bisnis = buatBisnis({
  repo,
  prediksi: buatKlienDariEnv(env),
  konfigurasi: { risiko: { jadwalMalam } },
});

const app = buatApp({
  bisnis,
  cronSecret: env.CRON_SECRET,
  asalCors: (env.CORS_ORIGIN || '').split(',').map((s) => s.trim()).filter(Boolean),
  izinkanHeaderPeran: env.IZINKAN_HEADER_PERAN === 'true',
});

const penjadwal = buatPenjadwalRisiko({ risiko: bisnis.risiko, konfigurasi: bisnis.konfigurasi });
if (bisnis.konfigurasi.risiko.jadwalMalam.aktif) {
  penjadwal.mulai();
}

const port = Number(env.PORT) || 5000;
const server = app.listen(port, () => {
  console.log(`[simaaf] server jalan di http://localhost:${port}/api/v1, data: ${sumber}`);
});

for (const sinyal of ['SIGTERM', 'SIGINT']) {
  process.on(sinyal, () => {
    penjadwal.hentikan();
    server.close(async () => {
      if (pool) await pool.end().catch(() => {});
      process.exit(0);
    });
  });
}
