'use strict';

const { Pool, types } = require('pg');

types.setTypeParser(types.builtins.DATE, (s) => s);

function buatPool(connectionString, { logger = console } = {}) {
  if (!connectionString) throw new Error('DATABASE_URL belum diisi');
  const pool = new Pool({ connectionString, max: 5, idleTimeoutMillis: 30000 });
  // neon suka mutusin koneksi yg nganggur, jadi jangan sampe bikin server mati
  pool.on('error', (err) => logger.error('[db] koneksi idle error:', err.message));
  return pool;
}

module.exports = { buatPool };
