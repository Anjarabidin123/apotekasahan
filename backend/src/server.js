'use strict';

const { buatApp } = require('./app');
const { buatBisnis, buatRepoMemori, buatRepoPostgres, buatKlienDariEnv } = require('./bisnis');
const { buatPool } = require('./db');

const env = process.env;

function buatRepo() {
  if (env.DATABASE_URL) return { repo: buatRepoPostgres(buatPool(env.DATABASE_URL)), sumber: 'postgres' };
  if (env.NODE_ENV === 'production') throw new Error('DATABASE_URL wajib diisi di production');
  const { dataAwal } = require('../test-support/fixture');
  return { repo: buatRepoMemori(dataAwal()), sumber: 'memori (DATABASE_URL kosong)' };
}

const { repo, sumber } = buatRepo();
const bisnis = buatBisnis({ repo, prediksi: buatKlienDariEnv(env) });

const app = buatApp({
  bisnis,
  asalCors: (env.CORS_ORIGIN || '').split(',').map((s) => s.trim()).filter(Boolean),
  izinkanHeaderPeran: env.IZINKAN_HEADER_PERAN === 'true',
});

const port = Number(env.PORT) || 5000;
const server = app.listen(port, () => {
  console.log(`[simaaf] server jalan di http://localhost:${port}/api/v1, data: ${sumber}`);
});

for (const sinyal of ['SIGTERM', 'SIGINT']) {
  process.on(sinyal, () => server.close(() => process.exit(0)));
}
