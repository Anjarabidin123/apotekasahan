'use strict';

const { galat } = require('../lib/galat');
const tgl = require('../lib/tanggal');
const uang = require('../lib/uang');
const retur = require('./retur');

/**
 * Aturan catat retur, catat dibuang, dan prioritas jual (triage #7-#9).
 * Fungsi murni: menerima baris batch + tanggal acuan, mengembalikan rencana
 * tulis (log stok, baris retur/pembuangan, perubahan batch). Belum menyentuh DB.
 */
const JENIS_LOG = Object.freeze({ RETUR: 'retur', DIBUANG: 'dibuang', PRIORITAS_JUAL: 'prioritas_jual' });

function wajibBatch(batch) {
  if (!batch) throw galat.tidakDitemukan('Batch tidak ditemukan');
}

function wajibAktif(batch) {
  if (!retur.batchAktif(batch)) {
    throw galat.logika('ERR_BATCH_TIDAK_AKTIF', 'Stok batch sudah kosong atau batch sudah diretur/dibuang');
  }
}

function ambilJumlah(nilai, { nama, bawaan, minimum }) {
  if (nilai === undefined || nilai === null || nilai === '') return bawaan;
  const n = Number(nilai);
  if (!Number.isInteger(n) || n < minimum) {
    throw galat.logika('ERR_VALIDASI_JUMLAH', `${nama} harus bilangan bulat minimal ${minimum}`);
  }
  return n;
}

function kurangi(batch, qty) {
  const sebelum = Number(batch.jumlah_saat_ini);
  if (qty > sebelum) {
    throw galat.logika('ERR_JUMLAH_MELEBIHI_STOK', `Jumlah ${qty} melebihi stok saat ini (${sebelum})`);
  }
  const sesudah = sebelum - qty;
  return {
    sebelum,
    sesudah,
    ubah: { jumlah_saat_ini: sesudah, nilai_total: uang.dariSen(uang.nilaiBatchSen(sesudah, batch.harga_beli_satuan)) },
  };
}

const nilaiSen = (qty, harga) => uang.dariSen(uang.nilaiBatchSen(qty, harga));

function logStok(batch, k, jenis, alasan, userId) {
  return {
    batch_id: batch.id,
    jumlah_sebelum: k.sebelum,
    jumlah_sesudah: k.sesudah,
    selisih: k.sesudah - k.sebelum,
    alasan,
    user_id: userId,
    jenis,
  };
}

/** Stok habis => batch selesai: status terminal, risiko 'rendah' skor 0 (mengikuti frontend & triage #9). */
function tandaiSelesai(status) {
  return { status_retur: status, status_risiko: 'rendah', skor_risiko: 0 };
}

function rencanakanRetur(batch, { jumlah_retur, catatan, user_id }, { tanggalAcuan }) {
  wajibBatch(batch);
  wajibAktif(batch);
  const status = retur.tentukanStatusRetur(batch, tanggalAcuan);
  if (status === retur.STATUS_RETUR.TIDAK_BISA) {
    throw galat.logika('ERR_RETUR_TIDAK_DITERIMA', 'Distributor batch ini tidak menerima retur');
  }
  if (status === retur.STATUS_RETUR.LEWAT) {
    throw galat.logika('ERR_LEWAT_BATAS_RETUR', 'Batch sudah melewati batas retur. Gunakan Prioritas Jual atau Catat Dibuang');
  }
  const qty = ambilJumlah(jumlah_retur, { nama: 'Jumlah retur', bawaan: Number(batch.jumlah_saat_ini), minimum: 1 });
  const k = kurangi(batch, qty);
  const cat = catatan ? String(catatan).trim() : '';
  const ubah = { ...k.ubah, ...(k.sesudah === 0 ? tandaiSelesai(retur.STATUS_RETUR.SUDAH) : {}) };
  return {
    perubahanBatch: ubah,
    log: logStok(batch, k, JENIS_LOG.RETUR, cat ? `Retur PBF: ${cat}` : `Retur batch ke ${batch.nama_distributor || 'PBF'}`, user_id),
    baris: {
      batch_id: batch.id,
      distributor_id: batch.distributor_id,
      jumlah_diretur: qty,
      nilai_retur: nilaiSen(qty, batch.harga_beli_satuan),
      catatan: cat || 'Pengembalian batch ke distributor PBF',
      user_id,
    },
  };
}

/** Dibuang hanya untuk batch yang sudah kedaluwarsa [A-19] (triage #7). */
function rencanakanDibuang(batch, { jumlah_dibuang, alasan, user_id }, { tanggalAcuan }) {
  wajibBatch(batch);
  wajibAktif(batch);
  const sisaExp = tgl.selisihHari(batch.tanggal_kedaluwarsa, tanggalAcuan);
  if (sisaExp === null || sisaExp > 0) {
    throw galat.logika('ERR_BELUM_KEDALUWARSA', 'Batch belum kedaluwarsa. Pembuangan hanya untuk obat yang sudah kedaluwarsa');
  }
  const qty = ambilJumlah(jumlah_dibuang, { nama: 'Jumlah dibuang', bawaan: Number(batch.jumlah_saat_ini), minimum: 1 });
  const k = kurangi(batch, qty);
  const ket = alasan && String(alasan).trim() ? String(alasan).trim() : 'Obat kedaluwarsa / lewat batas retur';
  return {
    perubahanBatch: { ...k.ubah, ...(k.sesudah === 0 ? tandaiSelesai(retur.STATUS_RETUR.DIBUANG) : {}) },
    log: logStok(batch, k, JENIS_LOG.DIBUANG, `Catat Dibuang: ${ket}`, user_id),
    baris: { batch_id: batch.id, jumlah_dibuang: qty, nilai_dibuang: nilaiSen(qty, batch.harga_beli_satuan), alasan: ket, user_id },
  };
}

/** Prioritas jual: batch lewat batas (atau tidak bisa diretur) yang belum ED [A-29]. */
function rencanakanPrioritasJual(batch, { jumlah_terjual, catatan, user_id }, { tanggalAcuan }) {
  wajibBatch(batch);
  wajibAktif(batch);
  const status = retur.tentukanStatusRetur(batch, tanggalAcuan);
  if (status === retur.STATUS_RETUR.BISA) {
    throw galat.logika('ERR_MASIH_BISA_DIRETUR', 'Batch masih bisa diretur, prioritas jual hanya untuk batch lewat batas retur');
  }
  const sisaExp = tgl.selisihHari(batch.tanggal_kedaluwarsa, tanggalAcuan);
  if (sisaExp !== null && sisaExp <= 0) {
    throw galat.logika('ERR_SUDAH_KEDALUWARSA', 'Batch sudah kedaluwarsa. Gunakan Catat Dibuang');
  }
  const qty = ambilJumlah(jumlah_terjual, { nama: 'Jumlah terjual', bawaan: 0, minimum: 0 });
  const perubahan = { prioritas_jual: true, prioritas_jual_pada: new Date().toISOString() };
  let log = null;
  if (qty > 0) {
    const k = kurangi(batch, qty);
    Object.assign(perubahan, k.ubah);
    const cat = catatan ? String(catatan).trim() : '';
    log = logStok(batch, k, JENIS_LOG.PRIORITAS_JUAL, cat ? `Prioritas Jual: ${cat}` : 'Penjualan prioritas FEFO (lewat batas retur)', user_id);
  }
  return { perubahanBatch: perubahan, log };
}

module.exports = { JENIS_LOG, rencanakanRetur, rencanakanDibuang, rencanakanPrioritasJual };
