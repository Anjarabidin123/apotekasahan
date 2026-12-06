'use strict';

const { buatApp } = require('./app');
const { buatBisnis, buatRepoMemori, buatKlienDariEnv } = require('./bisnis');
const { dataAwal } = require('../test-support/fixture');

const env = process.env;

// sementara pake data memori dulu, nanti ganti ke postgres kalo db nya udah jadi
const bisnis = buatBisnis({ repo: buatRepoMemori(dataAwal()), prediksi: buatKlienDariEnv(env) });

const app = buatApp({
  bisnis,
  asalCors: (env.CORS_ORIGIN || '').split(',').map((s) => s.trim()).filter(Boolean),
  izinkanHeaderPeran: env.IZINKAN_HEADER_PERAN === 'true',
});

const port = Number(env.PORT) || 5000;
const server = app.listen(port, () => {
  console.log(`[simaaf] server jalan di http://localhost:${port}/api/v1`);
});

for (const sinyal of ['SIGTERM', 'SIGINT']) {
  process.on(sinyal, () => server.close(() => process.exit(0)));
}
