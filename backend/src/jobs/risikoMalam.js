'use strict';

/**
 * Script CLI mandiri untuk pembaruan prediksi risiko malam hari.
 * Bisa dijalankan lewat Render Cron Job atau manual:
 *   npm run job:risiko
 */

const { buatBisnis, buatRepoMemori, buatRepoPostgres, buatKlienDariEnv } = require('../bisnis');

function buatRepoDariEnv(env) {
  if (env.DATABASE_URL) {
    const { buatPool } = require('../db');
    const pool = buatPool(env.DATABASE_URL);
    return { repo: buatRepoPostgres(pool), pool, sumber: 'postgres' };
  }
  if (env.NODE_ENV === 'production') {
    throw new Error('DATABASE_URL wajib diisi di production');
  }
  const { dataAwal } = require('../../test-support/fixture');
  return { repo: buatRepoMemori(dataAwal()), pool: null, sumber: 'memori (DATABASE_URL kosong)' };
}

async function jalankanJobRisikoMalam(env = process.env, { logger = console } = {}) {
  const { repo, pool, sumber } = buatRepoDariEnv(env);
  try {
    const prediksi = buatKlienDariEnv(env);
    const bisnis = buatBisnis({ repo, prediksi, logger });
    logger.info(`[job:risiko] mulai pembaruan malam (data: ${sumber}, prediksi: ${prediksi.nama})`);
    const hasil = await bisnis.risiko.jalankanPembaruanMalam({ pemicu: 'cli' });
    logger.info(`[job:risiko] hasil: ${JSON.stringify(hasil)}`);
    return hasil;
  } finally {
    if (pool) await pool.end();
  }
}

if (require.main === module) {
  jalankanJobRisikoMalam(process.env).catch((err) => {
    console.error(`[job:risiko] gagal: ${err.message}`);
    process.exitCode = 1;
  });
}

module.exports = { jalankanJobRisikoMalam };
