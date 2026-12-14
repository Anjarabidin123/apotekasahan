'use strict';

const tgl = require('../lib/tanggal');
const uang = require('../lib/uang');
const retur = require('./retur');
const risiko = require('./risiko');
const { berisiko } = require('./inventori');

const AMBANG_UMUR_SIMPAN_PENDEK_HARI = 180;

function formatRupiahBulat(nilai) {
  const bulat = Math.round(Number(nilai) || 0);
  const negatif = bulat < 0;
  const teks = String(Math.abs(bulat)).replace(/\B(?=(\d{3})+(?!\d))/g, '.');
  return `${negatif ? '-Rp ' : 'Rp '}${teks}`;
}

/**
 * Menyusun temuan utama dan rekomendasi aksi Data Science secara dinamis
 * dari data batch aktual (konsisten dengan perkayaBatch + ringkasanDashboard).
 */
function susunAnalisisDs(batches, pengingat, pengaturan, konfigurasi) {
  const aktif = batches.filter((b) => b.aktif);
  const bahaya = aktif.filter((b) => berisiko(b, konfigurasi));

  let totalSen = 0;
  for (const b of aktif) totalSen += b._nilaiSen;

  let bahayaSen = 0;
  for (const b of bahaya) bahayaSen += b._nilaiSen;

  // 1. Kontribusi distributor dengan aturan retur singkat (<= 1 bulan, termasuk 0 / tidak bisa diretur)
  const returSingkat = bahaya.filter((b) => Number(b.distributor.aturan_retur_bulan ?? 0) <= 1);
  let returSingkatSen = 0;
  const perDistSingkat = new Map();
  for (const b of returSingkat) {
    returSingkatSen += b._nilaiSen;
    const key = b.distributor.id;
    if (!perDistSingkat.has(key)) {
      perDistSingkat.set(key, {
        distributor_id: key,
        nama_distributor: b.distributor.nama || String(key),
        aturan_retur_bulan: Number(b.distributor.aturan_retur_bulan ?? 0),
        jumlah_batch: 0,
        _sen: 0,
      });
    }
    const d = perDistSingkat.get(key);
    d.jumlah_batch += 1;
    d._sen += b._nilaiSen;
  }
  const distSingkatUrut = [...perDistSingkat.values()].sort(
    (a, b) => b._sen - a._sen || b.jumlah_batch - a.jumlah_batch || String(a.distributor_id).localeCompare(String(b.distributor_id))
  );
  const distributorReturSingkatTeratas = distSingkatUrut.length
    ? {
        distributor_id: distSingkatUrut[0].distributor_id,
        nama_distributor: distSingkatUrut[0].nama_distributor,
        aturan_retur_bulan: distSingkatUrut[0].aturan_retur_bulan,
        jumlah_batch: distSingkatUrut[0].jumlah_batch,
        nilai_berisiko: uang.dariSen(distSingkatUrut[0]._sen),
      }
    : null;
  const persenNilaiReturSingkat = bahayaSen > 0 ? Number(((returSingkatSen / bahayaSen) * 100).toFixed(1)) : 0;

  // 2. Konsentrasi risiko per kategori obat
  const perKategori = new Map();
  for (const b of bahaya) {
    const kat = (b.obat && b.obat.kategori) || 'Lainnya';
    if (!perKategori.has(kat)) perKategori.set(kat, { kategori: kat, jumlah_batch: 0, _sen: 0 });
    const item = perKategori.get(kat);
    item.jumlah_batch += 1;
    item._sen += b._nilaiSen;
  }
  const kategoriTeratas = [...perKategori.values()]
    .sort((a, b) => b._sen - a._sen || b.jumlah_batch - a.jumlah_batch || a.kategori.localeCompare(b.kategori))
    .slice(0, 2)
    .map(({ _sen, ...k }) => ({ ...k, nilai_berisiko: uang.dariSen(_sen) }));

  // 3. Batch berisiko dengan umur simpan pendek saat masuk (<= 180 hari)
  const umurSimpanPendek = bahaya.filter((b) => {
    if (!b.tanggal_masuk || !b.tanggal_kedaluwarsa) return false;
    const umur = tgl.selisihHari(b.tanggal_kedaluwarsa, b.tanggal_masuk);
    return umur !== null && umur <= AMBANG_UMUR_SIMPAN_PENDEK_HARI;
  });

  // 4. Sebaran skor risiko AI & antrean operasional
  const ambangTinggi = konfigurasi.risiko.ambangTinggi;
  const skorTinggi = aktif.filter((b) => b.skor_risiko !== null && b.skor_risiko >= ambangTinggi);
  const skorBelumTersedia = aktif.filter((b) => b.status_risiko === risiko.STATUS_RISIKO.BELUM);
  const lewatBatasBelumEd = aktif.filter((b) => b.status_retur === retur.STATUS_RETUR.LEWAT && !b.sudah_kedaluwarsa);
  const mendesakRetur = (pengingat && pengingat.daftar && pengingat.daftar.mendesak_retur) || [];
  let nilaiMendesakRetur = 0;
  for (const item of mendesakRetur) nilaiMendesakRetur += Number(item.nilai_stok || 0);

  const temuan_utama = [];
  const rekomendasi_aksi = [];

  if (aktif.length === 0) {
    temuan_utama.push('Belum ada batch obat aktif yang tercatat pada tanggal acuan saat ini.');
    rekomendasi_aksi.push('Input faktur pembelian atau impor stok awal agar analisis pola risiko kedaluwarsa dapat dihitung.');
  } else if (bahaya.length === 0) {
    temuan_utama.push(
      `Seluruh ${aktif.length} batch aktif (total nilai ${formatRupiahBulat(uang.dariSen(totalSen))}) berada dalam kondisi aman tanpa batch berisiko tinggi atau lewat batas retur.`
    );
    if (skorBelumTersedia.length > 0) {
      temuan_utama.push(`Sebanyak ${skorBelumTersedia.length} dari ${aktif.length} batch aktif belum memiliki skor prediksi AI.`);
      rekomendasi_aksi.push('Jalankan pembaruan skor risiko AI agar penilaian prediktif mencakup seluruh batch aktif.');
    }
    if (mendesakRetur.length > 0) {
      rekomendasi_aksi.push(
        `Pantau ${mendesakRetur.length} batch yang mendekati batas retur (nilai ${formatRupiahBulat(nilaiMendesakRetur)}) agar tidak melewati tenggat PBF.`
      );
    } else {
      rekomendasi_aksi.push('Pertahankan disiplin FEFO dan opname rutin berkala untuk menjaga tingkat kedaluwarsa tetap nol.');
    }
  } else {
    const persenBahaya = totalSen > 0 ? Number(((bahayaSen / totalSen) * 100).toFixed(1)) : 0;
    if (returSingkat.length > 0) {
      temuan_utama.push(
        `Distributor dengan aturan retur singkat (≤ 1 bulan atau tanpa retur) menyumbang ${persenNilaiReturSingkat}% (${formatRupiahBulat(uang.dariSen(returSingkatSen))} dari ${returSingkat.length} batch) terhadap total nilai persediaan berisiko.`
      );
    } else {
      temuan_utama.push(
        `Terdapat ${bahaya.length} batch berisiko tinggi atau lewat batas retur dengan total nilai ${formatRupiahBulat(uang.dariSen(bahayaSen))} (${persenBahaya}% dari total persediaan aktif).`
      );
    }

    if (kategoriTeratas.length === 2) {
      temuan_utama.push(
        `Kategori ${kategoriTeratas[0].kategori} (${kategoriTeratas[0].jumlah_batch} batch, ${formatRupiahBulat(kategoriTeratas[0].nilai_berisiko)}) dan ${kategoriTeratas[1].kategori} (${kategoriTeratas[1].jumlah_batch} batch, ${formatRupiahBulat(kategoriTeratas[1].nilai_berisiko)}) mendominasi eksposur risiko kedaluwarsa saat ini.`
      );
    } else if (kategoriTeratas.length === 1) {
      temuan_utama.push(
        `Kategori ${kategoriTeratas[0].kategori} mendominasi eksposur risiko dengan ${kategoriTeratas[0].jumlah_batch} batch senilai ${formatRupiahBulat(kategoriTeratas[0].nilai_berisiko)}.`
      );
    }

    if (umurSimpanPendek.length > 0) {
      temuan_utama.push(
        `Sebanyak ${umurSimpanPendek.length} batch berisiko terdeteksi memiliki umur simpan ≤ 6 bulan sejak pertama kali diterima dari distributor.`
      );
    } else if (skorTinggi.length > 0) {
      temuan_utama.push(
        `Model risiko mengidentifikasi ${skorTinggi.length} batch aktif dengan skor risiko ≥ ${ambangTinggi.toFixed(2)} yang memerlukan pengawasan perputaran stok.`
      );
    }

    if (skorBelumTersedia.length > 0) {
      temuan_utama.push(
        `Masih terdapat ${skorBelumTersedia.length} dari ${aktif.length} batch aktif yang skor prediksi AI-nya berstatus belum tersedia.`
      );
    }

    // Rekomendasi aksi terukur
    if (distributorReturSingkatTeratas) {
      const aturanTeks =
        distributorReturSingkatTeratas.aturan_retur_bulan === 0
          ? 'tanpa retur'
          : `${distributorReturSingkatTeratas.aturan_retur_bulan} bulan`;
      rekomendasi_aksi.push(
        `Negosiasikan ulang klausul retur minimal 3 bulan sebelum kedaluwarsa untuk ${distributorReturSingkatTeratas.nama_distributor} (saat ini ${aturanTeks}, ${distributorReturSingkatTeratas.jumlah_batch} batch berisiko senilai ${formatRupiahBulat(distributorReturSingkatTeratas.nilai_berisiko)}).`
      );
    }

    if (mendesakRetur.length > 0) {
      rekomendasi_aksi.push(
        `Segera proses Berita Acara Pengembalian (BAP) untuk ${mendesakRetur.length} batch mendesak retur guna menyelamatkan nilai stok hingga ${formatRupiahBulat(nilaiMendesakRetur)}.`
      );
    }

    if (lewatBatasBelumEd.length > 0) {
      rekomendasi_aksi.push(
        `Tandai Prioritas Jual (FEFO) pada ${lewatBatasBelumEd.length} batch yang sudah lewat batas retur namun belum kedaluwarsa untuk menekan potensi kerugian hangus.`
      );
    }

    if (skorTinggi.length > 0) {
      rekomendasi_aksi.push(
        `Lakukan audit stok fisik berkala dan pembatasan kuantitas pesan ulang (reorder) pada ${skorTinggi.length} batch dengan skor risiko ≥ ${ambangTinggi.toFixed(2)}.`
      );
    }

    if (skorBelumTersedia.length > 0) {
      rekomendasi_aksi.push(
        `Jalankan hitung ulang skor risiko AI untuk melengkapi prediksi pada ${skorBelumTersedia.length} batch yang belum memiliki skor.`
      );
    }
  }

  return {
    tanggal_acuan: pengaturan.tanggal_acuan,
    temuan_utama,
    rekomendasi_aksi,
    metrik: {
      total_batch_aktif: aktif.length,
      jumlah_batch_berisiko: bahaya.length,
      total_nilai_persediaan: uang.dariSen(totalSen),
      total_nilai_berisiko: uang.dariSen(bahayaSen),
      persen_nilai_retur_singkat: persenNilaiReturSingkat,
      jumlah_batch_retur_singkat: returSingkat.length,
      jumlah_umur_simpan_pendek: umurSimpanPendek.length,
      jumlah_skor_tinggi: skorTinggi.length,
      jumlah_skor_belum_tersedia: skorBelumTersedia.length,
      jumlah_mendesak_retur: mendesakRetur.length,
      jumlah_lewat_batas_belum_ed: lewatBatasBelumEd.length,
      kategori_teratas: kategoriTeratas,
      distributor_retur_singkat_teratas: distributorReturSingkatTeratas,
    },
  };
}

module.exports = { susunAnalisisDs, AMBANG_UMUR_SIMPAN_PENDEK_HARI };
