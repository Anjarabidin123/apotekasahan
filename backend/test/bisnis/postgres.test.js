'use strict';

// Uji bentuk SQL repository PostgreSQL terhadap skema Supabase (`batch_stok`, `distributor`, `obat`, `transaksi_keluar`, `retur`).
const test = require('node:test');
const assert = require('node:assert/strict');
const { buatRepoPostgres } = require('../../src/bisnis/repositories/postgres');

function poolPalsu() {
  const log = [];
  const client = {
    query: async (t, p) => (log.push({ t: t.trim(), p, via: 'client' }), { rows: [] }),
    release: () => log.push({ t: 'RELEASE' }),
  };
  return {
    log,
    query: async (t, p) => (log.push({ t: t.trim(), p, via: 'pool' }), { rows: [] }),
    connect: async () => client,
  };
}

test('daftarBatch menyusun WHERE + parameter berurutan pada skema Supabase batch_stok', async () => {
  const pool = poolPalsu();
  await buatRepoPostgres(pool).daftarBatch({ distributor_id: 'D03', ids: ['B00001', 'B00002'], hanya_aktif: true });
  const { t, p } = pool.log[0];
  assert.match(t, /FROM batch_stok b/);
  assert.match(t, /transaksi_keluar/);
  assert.match(t, /WHERE COALESCE\(b\.dist_id, o\.dist_id\) = \$1 AND b\.batch_id = ANY\(\$2::varchar\[\]\) AND b\.sisa_akhir > 0/);
  assert.deepEqual(p, ['D03', ['B00001', 'B00002']]);
});

test('perbaruiBatch hanya mengizinkan kolom yang dikenal dan menyinkronkan status_aktif', async () => {
  const pool = poolPalsu();
  await buatRepoPostgres(pool).perbaruiBatch('B00007', { jumlah_saat_ini: 5, 'id; DROP TABLE batch_stok': 1, nilai_total: 10 });
  const { t, p } = pool.log[0];
  assert.equal(t, 'UPDATE batch_stok SET sisa_akhir = $2, nilai_total = $3, status_aktif = $4, updated_at = NOW() WHERE batch_id = $1');
  assert.deepEqual(p, ['B00007', 5, 10, true]);

  pool.log.length = 0;
  await buatRepoPostgres(pool).perbaruiBatch('B00007', { jumlah_saat_ini: 0, status_retur: 'sudah_diretur' });
  assert.equal(pool.log[0].t, 'UPDATE batch_stok SET sisa_akhir = $2, status_retur = $3, status_aktif = $4, updated_at = NOW() WHERE batch_id = $1');
  assert.deepEqual(pool.log[0].p, ['B00007', 0, 'sudah_diretur', false]);
});

test('transaksi: BEGIN/COMMIT di client yang sama, FOR UPDATE OF b pada ambilBatch, ROLLBACK saat gagal', async () => {
  const pool = poolPalsu();
  const repo = buatRepoPostgres(pool);
  await repo.transaksi(async (tx) => tx.ambilBatch('B00001', { kunci: true }));
  assert.deepEqual(pool.log.map((l) => l.t.split(/\s+/)[0]), ['BEGIN', 'SELECT', 'COMMIT', 'RELEASE']);
  assert.match(pool.log[1].t, /WHERE b\.batch_id = \$1 FOR UPDATE OF b$/);
  assert.equal(pool.log[1].via, 'client');

  pool.log.length = 0;
  await assert.rejects(repo.transaksi(async () => { throw new Error('x'); }));
  assert.deepEqual(pool.log.map((l) => l.t), ['BEGIN', 'ROLLBACK', 'RELEASE']);
});

test('catatan_kalender: filter parameter, insert, update whitelist, dan delete', async () => {
  const pool = poolPalsu();
  const repo = buatRepoPostgres(pool);

  await repo.daftarCatatanKalender({ bulan_awal: '2026-11', bulan_akhir: '2026-11', kategori: 'pbf' });
  assert.match(pool.log[0].t, /FROM catatan_kalender c/);
  assert.match(pool.log[0].t, /WHERE c\.tanggal >= \$1::date AND c\.tanggal < \(\$2::date \+ INTERVAL '1 month'\) AND c\.kategori = \$3/);
  assert.deepEqual(pool.log[0].p, ['2026-11-01', '2026-11-01', 'pbf']);

  pool.log.length = 0;
  await repo.perbaruiCatatanKalender(5, { selesai: true, teks: 'Baru', 'id; DROP TABLE catatan_kalender': 1 });
  assert.match(pool.log[0].t, /^UPDATE catatan_kalender\s+SET selesai = \$2, teks = \$3, updated_at = NOW\(\)\s+WHERE id = \$1/);
  assert.deepEqual(pool.log[0].p, [5, true, 'Baru']);

  pool.log.length = 0;
  await repo.hapusCatatanKalender(5);
  assert.match(pool.log[0].t, /^DELETE FROM catatan_kalender\s+WHERE id = \$1/);
  assert.deepEqual(pool.log[0].p, [5]);
});
