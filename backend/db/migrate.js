'use strict';

const fs = require('node:fs');
const path = require('node:path');
const { buatPool } = require('../src/db');

const FOLDER = path.join(__dirname, 'migrations');

async function jalankanMigrasi(pool, { logger = console } = {}) {
  await pool.query(`CREATE TABLE IF NOT EXISTS _migrasi (
    nama VARCHAR(255) PRIMARY KEY,
    dijalankan_pada TIMESTAMPTZ NOT NULL DEFAULT NOW()
  )`);

  const sudah = new Set((await pool.query('SELECT nama FROM _migrasi')).rows.map((r) => r.nama));
  const file = fs.readdirSync(FOLDER).filter((f) => f.endsWith('.sql')).sort();
  const baru = file.filter((f) => !sudah.has(f));

  for (const nama of baru) {
    const sql = fs.readFileSync(path.join(FOLDER, nama), 'utf8');
    const client = await pool.connect();
    try {
      await client.query('BEGIN');
      await client.query(sql);
      await client.query('INSERT INTO _migrasi (nama) VALUES ($1)', [nama]);
      await client.query('COMMIT');
      logger.log(`[migrasi] ok  ${nama}`);
    } catch (err) {
      await client.query('ROLLBACK');
      throw new Error(`migrasi ${nama} gagal: ${err.message}`);
    } finally {
      client.release();
    }
  }

  if (!baru.length) logger.log('[migrasi] udah paling baru, ga ada yg dijalanin');
  return baru;
}

if (require.main === module) {
  const pool = buatPool(process.env.DATABASE_URL);
  jalankanMigrasi(pool)
    .catch((err) => {
      console.error(`[migrasi] ${err.message}`);
      process.exitCode = 1;
    })
    .finally(() => pool.end());
}

module.exports = { jalankanMigrasi };
