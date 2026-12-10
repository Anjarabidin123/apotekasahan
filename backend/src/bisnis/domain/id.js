'use strict';

/**
 * Spesifikasi & helper murni Primary Key VARCHAR untuk entitas inti SIMAAF:
 *   - batch       : B00001  (prefix 'B', minimal 5 digit)
 *   - obat        : OBT001  (prefix 'OBT', minimal 3 digit)
 *   - distributor : D01     (prefix 'D', minimal 2 digit)
 *
 * Mengikuti format dataset ai-service/data-apotek-bersih.xlsx.
 * Digit bertambah alami saat melampaui batas (mis. D99 -> D100, B99999 -> B100000).
 */

const SPEK_ID = Object.freeze({
  batch: Object.freeze({
    tabel: 'batch',
    prefix: 'B',
    digit: 5,
    regex: /^B(?!0+$)\d{5,}$/,
    sqlTangkap: '^B([0-9]+)$',
    sqlCocok: '^B[0-9]+$',
    contoh: 'B00001',
  }),
  obat: Object.freeze({
    tabel: 'obat',
    prefix: 'OBT',
    digit: 3,
    regex: /^OBT(?!0+$)\d{3,}$/,
    sqlTangkap: '^OBT([0-9]+)$',
    sqlCocok: '^OBT[0-9]+$',
    contoh: 'OBT001',
  }),
  distributor: Object.freeze({
    tabel: 'distributor',
    prefix: 'D',
    digit: 2,
    regex: /^D(?!0+$)\d{2,}$/,
    sqlTangkap: '^D([0-9]+)$',
    sqlCocok: '^D[0-9]+$',
    contoh: 'D01',
  }),
});

const POLA_ALFANUM = /^([A-Za-z]+)(\d+)$/;

function spesifikasiId(entitas) {
  const spek = SPEK_ID[entitas];
  if (!spek) {
    throw new Error(`Entitas ID tidak dikenal: ${entitas} (pilihan: ${Object.keys(SPEK_ID).join(', ')})`);
  }
  return spek;
}

function formatId(entitas, nomor) {
  const spek = spesifikasiId(entitas);
  const n = Number(nomor);
  if (!Number.isInteger(n) || n < 1) {
    throw new Error(`Nomor ID ${entitas} harus bilangan bulat >= 1`);
  }
  return `${spek.prefix}${String(n).padStart(spek.digit, '0')}`;
}

function validId(entitas, nilai) {
  const spek = spesifikasiId(entitas);
  return typeof nilai === 'string' && spek.regex.test(nilai);
}

/**
 * Validasi ID obat yang menerima format kode VARCHAR (`OBT001`) maupun integer
 * positif (`1..212`) sesuai skema tabel `public.obat` di Supabase.
 */
function validIdObat(nilai) {
  if (validId('obat', nilai)) return true;
  if (typeof nilai === 'number') return Number.isInteger(nilai) && nilai >= 1;
  if (typeof nilai === 'string' && /^[1-9]\d*$/.test(nilai)) return true;
  return false;
}

function ekstrakNomorId(entitas, nilai) {
  const spek = spesifikasiId(entitas);
  if (typeof nilai !== 'string') return null;
  if (!spek.regex.test(nilai)) return null;
  const n = Number(nilai.slice(spek.prefix.length));
  return Number.isInteger(n) && n >= 1 ? n : null;
}

function validasiJumlah(jumlah) {
  if (!Number.isInteger(jumlah) || jumlah < 1 || jumlah > 10000) {
    throw new Error('Jumlah ID yang diminta harus bilangan bulat antara 1 dan 10000');
  }
}

function idBerikutnyaDariMaks(entitas, maks, jumlah = 1) {
  spesifikasiId(entitas);
  validasiJumlah(jumlah);
  const awal = Number(maks ?? 0);
  if (!Number.isInteger(awal) || awal < 0) {
    throw new Error(`Nilai maksimum ID ${entitas} harus bilangan bulat >= 0`);
  }
  const hasil = [];
  for (let i = 1; i <= jumlah; i += 1) {
    hasil.push(formatId(entitas, awal + i));
  }
  return hasil;
}

function idBerikutnyaDariDaftar(entitas, daftarId, jumlah = 1) {
  spesifikasiId(entitas);
  validasiJumlah(jumlah);
  let maks = 0;
  for (const id of daftarId || []) {
    const n = ekstrakNomorId(entitas, id);
    if (n !== null && n > maks) maks = n;
  }
  return idBerikutnyaDariMaks(entitas, maks, jumlah);
}

function bandingkanId(a, b) {
  const kosongA = a === null || a === undefined;
  const kosongB = b === null || b === undefined;
  if (kosongA && kosongB) return 0;
  if (kosongA) return 1;
  if (kosongB) return -1;

  if (typeof a === 'number' && typeof b === 'number') return a - b;

  const sa = String(a);
  const sb = String(b);
  if (sa === sb) return 0;

  const ma = POLA_ALFANUM.exec(sa);
  const mb = POLA_ALFANUM.exec(sb);
  if (ma && mb && ma[1] === mb[1]) {
    const diff = Number(ma[2]) - Number(mb[2]);
    if (diff !== 0) return diff;
  }
  return sa < sb ? -1 : 1;
}

module.exports = {
  SPEK_ID,
  spesifikasiId,
  formatId,
  validId,
  validIdObat,
  ekstrakNomorId,
  idBerikutnyaDariMaks,
  idBerikutnyaDariDaftar,
  bandingkanId,
};
