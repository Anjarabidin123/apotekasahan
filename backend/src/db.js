'use strict';

const { Pool, types } = require('pg');

types.setTypeParser(types.builtins.DATE, (s) => s);

function perluSsl(connectionString, opsiSsl) {
  if (opsiSsl !== undefined) return opsiSsl;
  const envSsl = String(process.env.DATABASE_SSL || '').trim().toLowerCase();
  if (envSsl === 'true' || envSsl === '1') return { rejectUnauthorized: false };
  if (envSsl === 'false' || envSsl === '0') return false;
  if (/supabase\.(co|com)|sslmode=require/i.test(String(connectionString || ''))) {
    return { rejectUnauthorized: false };
  }
  return false;
}

function buatPool(connectionString, { logger = console, ssl } = {}) {
  if (!connectionString) throw new Error('DATABASE_URL belum diisi');
  const opsiSsl = perluSsl(connectionString, ssl);
  const pool = new Pool({
    connectionString,
    max: 5,
    idleTimeoutMillis: 30000,
    ...(opsiSsl ? { ssl: opsiSsl } : {}),
  });
  // Pooler cloud (Supabase / Neon) bisa memutus koneksi idle; tangani agar proses server tidak mati
  pool.on('error', (err) => logger.error('[db] koneksi idle error:', err.message));
  return pool;
}

module.exports = { buatPool };
