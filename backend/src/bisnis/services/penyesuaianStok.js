'use strict';

const { rencanakanPenyesuaian } = require('../domain/penyesuaian');
const retur = require('../domain/retur');
const { galat } = require('../lib/galat');

/**
 * POST /penyesuaian-stok (docs/03 §6.1, TC-STK-001/002).
 * 1. Dalam SATU transaksi: kunci baris batch, catat riwayat, ubah jumlah & nilai_total.
 * 2. Setelah commit: hitung ulang skor (HTTP tidak boleh menahan kunci DB).
 *    Pengingat tidak perlu "diperbarui" karena selalu dihitung dari data terbaru.
 */
function buatLayananPenyesuaian(ctx) {
  const { repo, konfigurasi } = ctx;

  async function sesuaikan({ batch_id, jumlah_sesudah, alasan }, pengguna, { hitungSkor = true } = {}) {
    const { log, batch } = await repo.transaksi(async (r) => {
      const b = await r.ambilBatch(batch_id, { kunci: true });
      const rencana = rencanakanPenyesuaian(b, { jumlah_sesudah, alasan, user_id: pengguna && pengguna.id }, konfigurasi);
      const tersimpan = await r.catatPenyesuaian(rencana.log);
      await r.perbaruiBatch(b.id, rencana.perubahanBatch);
      return { log: tersimpan, batch: { ...b, ...rencana.perubahanBatch } };
    });

    let skor = { skor_risiko: batch.skor_risiko === undefined ? null : batch.skor_risiko, status_risiko: batch.status_risiko };
    // Stok 0 = batch tidak aktif lagi; tidak perlu memanggil model [A-23]
    if (hitungSkor && retur.batchAktif(batch)) {
      const pengaturan = await ctx.pengaturan.ambil();
      skor = await ctx.risiko.hitungDanSimpan(batch, pengaturan);
    }

    return {
      batch_id: log.batch_id,
      jumlah_sebelum: log.jumlah_sebelum,
      jumlah_sesudah: log.jumlah_sesudah,
      selisih: log.selisih,
      alasan: log.alasan,
      skor_risiko_baru: skor.skor_risiko === null || skor.skor_risiko === undefined ? null : Number(skor.skor_risiko),
      status_risiko: skor.status_risiko,
      waktu_penyesuaian: new Date(log.created_at).toISOString(),
    };
  }

  async function riwayat(batchId) {
    return repo.daftarPenyesuaian(batchId);
  }

  async function daftarSemua(opsi = {}) {
    if (typeof repo.daftarSemuaPenyesuaian !== 'function') return [];
    return repo.daftarSemuaPenyesuaian(opsi);
  }

  /**
   * Opname massal (docs/03 §10.1). Tiap baris = satu transaksi sendiri, jadi baris
   * yang salah tidak menggagalkan baris lain. Pencocokan baris:
   *   1. batch_id bila ada;
   *   2. kalau tidak, nomor_batch + nama_obat (huruf besar/kecil & spasi berlebih diabaikan), harus tepat satu.
   * Batch tidak ditemukan dilaporkan gagal, TIDAK dibuatkan batch baru [A-30].
   * Skor tidak dihitung ulang per baris (stok tidak memengaruhi fitur model).
   */
  async function sesuaikanMassal({ items, alasan }, pengguna) {
    const norm = (x) => String(x ?? '').trim().replace(/\s+/g, ' ').toLowerCase();
    const semua = await repo.daftarBatch({});
    const sudah = new Set();
    const berhasil = [];
    const gagal = [];
    for (let i = 0; i < items.length; i += 1) {
      const it = items[i];
      const baris = i + 1;
      try {
        let id = it.batch_id;
        if (id === undefined || id === null) {
          const cocok = semua.filter((b) => norm(b.nomor_batch) === norm(it.nomor_batch) && (!it.nama_obat || norm(b.nama_obat) === norm(it.nama_obat)));
          if (cocok.length === 0) throw galat.logika('ERR_BATCH_TIDAK_DITEMUKAN', 'Batch tidak ditemukan untuk nomor batch tersebut');
          if (cocok.length > 1) throw galat.logika('ERR_PENCOCOKAN_AMBIGU', `Ada ${cocok.length} batch dengan nomor tersebut, isi nama_obat atau batch_id`);
          id = cocok[0].id;
        }
        const kunciId = String(id);
        if (sudah.has(kunciId)) throw galat.logika('ERR_BARIS_GANDA', 'Batch yang sama muncul lebih dari sekali di file');
        sudah.add(kunciId);
        const h = await sesuaikan({ batch_id: kunciId, jumlah_sesudah: it.jumlah_sesudah, alasan: it.alasan ?? alasan }, pengguna, { hitungSkor: false });
        berhasil.push({ baris, batch_id: h.batch_id, jumlah_sebelum: h.jumlah_sebelum, jumlah_sesudah: h.jumlah_sesudah, selisih: h.selisih });
      } catch (e) {
        if (!e || e.name !== 'GalatBisnis') throw e;
        gagal.push({ baris, error_kode: e.kode, pesan: e.message });
      }
    }
    return { total_baris: items.length, jumlah_berhasil: berhasil.length, jumlah_gagal: gagal.length, berhasil, gagal };
  }

  return { sesuaikan, sesuaikanMassal, riwayat, daftarSemua };
}

module.exports = { buatLayananPenyesuaian };
