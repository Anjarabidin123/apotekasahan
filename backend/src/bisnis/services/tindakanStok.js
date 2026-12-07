'use strict';

const { galat } = require('../lib/galat');
const tindakan = require('../domain/tindakanStok');

/**
 * Catat retur, catat dibuang, prioritas jual. Tiap tindakan = SATU transaksi:
 * kunci batch, tulis log stok + baris retur/pembuangan, ubah batch (triage #9: atomik).
 * Setelah commit tidak ada panggilan model: skor tidak bergantung pada stok [A-09].
 */
function buatLayananTindakanStok(ctx) {
  const { repo } = ctx;

  async function acuan() {
    return { tanggalAcuan: (await ctx.pengaturan.ambil()).tanggal_acuan };
  }

  async function catatRetur({ items, catatan }, pengguna) {
    const konteks = await acuan();
    const berhasil = [];
    const gagal = [];
    await repo.transaksi(async (r) => {
      for (const item of items) {
        try {
          const b = await r.ambilBatch(item.batch_id, { kunci: true });
          const rencana = tindakan.rencanakanRetur(b, { jumlah_retur: item.jumlah_retur, catatan: item.catatan ?? catatan, user_id: pengguna && pengguna.id }, konteks);
          const log = await r.catatPenyesuaian(rencana.log);
          const baris = await r.catatRetur({ ...rencana.baris, penyesuaian_id: log.id });
          await r.perbaruiBatch(b.id, rencana.perubahanBatch);
          berhasil.push({
            id: baris.id,
            batch_id: b.id,
            nama_obat: b.nama_obat,
            nomor_batch: b.nomor_batch,
            jumlah_diretur: rencana.baris.jumlah_diretur,
            nilai_retur: rencana.baris.nilai_retur,
            sisa_stok: rencana.perubahanBatch.jumlah_saat_ini,
            status_retur: rencana.perubahanBatch.status_retur || b.status_retur,
          });
        } catch (e) {
          if (!e || e.name !== 'GalatBisnis') throw e;
          gagal.push({ batch_id: item.batch_id, error_kode: e.kode, pesan: e.message });
        }
      }
    });
    if (!berhasil.length) {
      throw galat.logika('ERR_TIDAK_ADA_BATCH_VALID', 'Tidak ada batch valid yang dapat dicatat returnya', gagal);
    }
    return { jumlah_diproses: berhasil.length, retur: berhasil, gagal };
  }

  async function catatDibuang(batchId, { jumlah_dibuang, alasan }, pengguna) {
    const konteks = await acuan();
    return repo.transaksi(async (r) => {
      const b = await r.ambilBatch(batchId, { kunci: true });
      const rencana = tindakan.rencanakanDibuang(b, { jumlah_dibuang, alasan, user_id: pengguna && pengguna.id }, konteks);
      const log = await r.catatPenyesuaian(rencana.log);
      const baris = await r.catatPembuangan({ ...rencana.baris, penyesuaian_id: log.id });
      await r.perbaruiBatch(b.id, rencana.perubahanBatch);
      return {
        id: baris.id,
        batch_id: b.id,
        nama_obat: b.nama_obat,
        nomor_batch: b.nomor_batch,
        jumlah_dibuang: rencana.baris.jumlah_dibuang,
        nilai_dibuang: rencana.baris.nilai_dibuang,
        alasan: rencana.baris.alasan,
        sisa_stok: rencana.perubahanBatch.jumlah_saat_ini,
        status_retur: rencana.perubahanBatch.status_retur || b.status_retur,
      };
    });
  }

  async function tandaiPrioritasJual(batchId, { jumlah_terjual, catatan }, pengguna) {
    const konteks = await acuan();
    return repo.transaksi(async (r) => {
      const b = await r.ambilBatch(batchId, { kunci: true });
      const rencana = tindakan.rencanakanPrioritasJual(b, { jumlah_terjual, catatan, user_id: pengguna && pengguna.id }, konteks);
      if (rencana.log) await r.catatPenyesuaian(rencana.log);
      await r.perbaruiBatch(b.id, rencana.perubahanBatch);
      return {
        batch_id: b.id,
        prioritas_jual: true,
        jumlah_terjual: rencana.log ? -rencana.log.selisih : 0,
        sisa_stok: rencana.perubahanBatch.jumlah_saat_ini ?? Number(b.jumlah_saat_ini),
      };
    });
  }

  return {
    catatRetur,
    catatDibuang,
    tandaiPrioritasJual,
    riwayatRetur: () => repo.daftarRetur(),
    riwayatPembuangan: () => repo.daftarPembuangan(),
  };
}

module.exports = { buatLayananTindakanStok };
