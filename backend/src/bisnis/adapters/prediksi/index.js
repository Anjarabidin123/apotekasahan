'use strict';

/**
 * ADAPTER layanan prediksi risiko.
 *
 * Semua klien punya bentuk yang sama:
 *   async prediksi(fitur) => { skor_risiko, kategori_risiko?, ...respons mentah }
 *   melempar Error (err.jenis = 'timeout' | 'gagal') kalau gagal.
 *
 * Siapa pun yang akhirnya menulis klien HTTP final (Charlene atau Dio, lihat [A-20]),
 * cukup menyediakan objek dengan method `prediksi` ini. Logika di services/ tidak berubah.
 */

class GalatPrediksi extends Error {
  constructor(jenis, pesan, respons) {
    super(pesan);
    this.name = 'GalatPrediksi';
    this.jenis = jenis; // 'timeout' | 'gagal'
    this.respons = respons;
  }
}


const LEVEL_KE_LABEL = Object.freeze({ KRITIS: 'tinggi', WASPADA: 'sedang', AMAN: 'rendah' });

/**
 * Pemeta format FastAPI Fachri (ai-service/main.py, POST /predict-risk). [A-16]
 * Request : qty_masuk, harga, umur_exp_hari_saat_masuk, aturan_retur_bulan,
 *           rata_rata_penjualan_harian (wajib), boleh_retur, perlu_resep, kategori, satuan.
 * Respons : risk_probability, risk_level (KRITIS|WASPADA|AMAN), ...
 * `bawaan.rata_rata_penjualan_harian` dan `bawaan.perlu_resep` adalah ASUMSI sementara
 * karena backend belum punya sumber datanya.
 */
function keRequestFastApi(fitur, batch = {}, bawaan = {}) {
  const hari = (a, b) => Math.round((Date.parse(a) - Date.parse(b)) / 86400000);
  let umur = batch.tanggal_masuk && batch.tanggal_kedaluwarsa ? hari(batch.tanggal_kedaluwarsa, batch.tanggal_masuk) : null;
  if (!Number.isFinite(umur) || umur <= 0) {
    umur = fitur.sisa_hari_ke_kedaluwarsa !== null && fitur.sisa_hari_ke_kedaluwarsa !== undefined
      ? Math.round(Number(fitur.sisa_hari_ke_kedaluwarsa))
      : null;
  }
  const aturan = Math.max(0, Math.round(Number(fitur.aturan_retur_bulan) || 0));
  const qty = Math.round(Number(fitur.jumlah_awal));
  const harga = Number(fitur.harga_beli_satuan);
  if (!Number.isFinite(qty) || !(qty > 0) || !Number.isFinite(harga) || !(harga > 0) || !Number.isFinite(umur) || !(umur > 0)) {
    throw new GalatPrediksi('gagal', 'Data batch belum layak dikirim ke model (qty, harga, dan umur kedaluwarsa harus > 0)');
  }
  const rataMentah = batch.rata_rata_penjualan_harian ?? bawaan.rata_rata_penjualan_harian ?? 0;
  const rataPenjualan = Number(rataMentah);
  if (rataMentah === '' || !Number.isFinite(rataPenjualan) || rataPenjualan < 0) {
    throw new GalatPrediksi('gagal', 'rata_rata_penjualan_harian harus berupa angka >= 0');
  }
  const kategori = typeof batch.kategori === 'string' ? batch.kategori.trim() : '';
  const satuan = typeof batch.satuan === 'string' ? batch.satuan.trim() : '';
  if (!kategori || !satuan) {
    throw new GalatPrediksi('gagal', 'Data batch belum layak dikirim ke model (kategori dan satuan wajib diisi)');
  }
  return {
    qty_masuk: qty,
    harga,
    umur_exp_hari_saat_masuk: umur,
    aturan_retur_bulan: aturan,
    rata_rata_penjualan_harian: rataPenjualan,
    boleh_retur: aturan > 0,
    perlu_resep: Boolean(batch.perlu_resep ?? bawaan.perlu_resep ?? false),
    kategori,
    satuan,
  };
}

function dariResponsFastApi(body) {
  if (!body || typeof body !== 'object' || body.risk_probability === undefined) return body;
  return {
    ...body,
    skor_risiko: body.risk_probability,
    kategori_risiko: LEVEL_KE_LABEL[String(body.risk_level || '').toUpperCase()],
  };
}

/** Klien HTTP ke FastAPI (docs/03 §9.1). Memakai fetch bawaan Node 18+. */
function buatKlienHttp({ baseUrl, rahasia, timeoutMs = 5000, path = '/predict-risk', format = 'fastapi', bawaan = {}, fetchFn = globalThis.fetch }) {
  if (!baseUrl) throw new Error('PREDIKSI_URL belum diisi');
  const url = baseUrl.replace(/\/$/, '') + path;
  return {
    nama: 'http',
    async prediksi(fitur, batch) {
      const payload = format === 'fastapi' ? keRequestFastApi(fitur, batch, bawaan) : fitur;
      const ctrl = new AbortController();
      const timer = setTimeout(() => ctrl.abort(), timeoutMs);
      let res;
      try {
        res = await fetchFn(url, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', ...(rahasia ? { 'X-Internal-Secret': rahasia } : {}) },
          body: JSON.stringify(payload),
          signal: ctrl.signal,
        });
      } catch (e) {
        if (e && e.name === 'AbortError') throw new GalatPrediksi('timeout', `Layanan prediksi tidak merespons dalam ${timeoutMs} ms`);
        throw new GalatPrediksi('gagal', `Layanan prediksi tidak bisa dihubungi: ${e.message}`);
      } finally {
        clearTimeout(timer);
      }
      let body = null;
      try {
        body = await res.json();
      } catch {
        body = null;
      }
      if (!res.ok || (body && body.sukses === false)) {
        throw new GalatPrediksi('gagal', `Layanan prediksi membalas HTTP ${res.status}`, body);
      }
      return format === 'fastapi' ? dariResponsFastApi(body) : body;
    },
  };
}

/**
 * Stub berbasis aturan sederhana, dipakai sebelum layanan Fachri online.
 * Meniru logika simulasi di frontend/src/services/api.js tapi deterministik.
 * Skor ini BUKAN hasil model; jangan dipakai saat demo ke PIC.
 */
function buatKlienStub() {
  return {
    nama: 'stub',
    async prediksi(f) {
      let skor = 0.25;
      const sisaRetur = f.sisa_hari_ke_batas_retur;
      const sisaExp = f.sisa_hari_ke_kedaluwarsa;
      if (sisaRetur !== null && sisaRetur < 0) skor = 0.72;
      else if (sisaRetur !== null && sisaRetur <= 30) skor = 0.85;
      else if (sisaRetur !== null && sisaRetur <= 60) skor = 0.6;
      else if (sisaRetur === null && sisaExp !== null && sisaExp <= 90) skor = 0.8;
      if (f.rasio_stok_tersisa !== undefined && f.rasio_stok_tersisa < 0.2) skor = Math.max(0, skor - 0.1);
      return { sukses: true, batch_id: f.batch_id, skor_risiko: Number(skor.toFixed(4)), sumber: 'stub' };
    },
  };
}

/** Klien yang selalu gagal, untuk menguji fallback "skor belum tersedia". */
function buatKlienMati(jenis = 'gagal') {
  return {
    nama: 'mati',
    async prediksi() {
      throw new GalatPrediksi(jenis, 'Layanan prediksi dimatikan');
    },
  };
}

/** Pilih klien dari env: PREDIKSI_MODE = http | stub | mati. */
function buatKlienDariEnv(env = process.env, konfigurasi, { fetchFn } = {}) {
  const mode = (env.PREDIKSI_MODE || (env.PREDIKSI_URL ? 'http' : 'stub')).toLowerCase();
  if (mode === 'http') {
    const bawaan = { ...((konfigurasi && konfigurasi.prediksi && konfigurasi.prediksi.bawaan) || {}) };
    if (env.PREDIKSI_RATA_PENJUALAN_HARIAN !== undefined && String(env.PREDIKSI_RATA_PENJUALAN_HARIAN).trim() !== '') {
      const rata = Number(env.PREDIKSI_RATA_PENJUALAN_HARIAN);
      if (Number.isFinite(rata) && rata >= 0) bawaan.rata_rata_penjualan_harian = rata;
    }
    if (env.PREDIKSI_PERLU_RESEP !== undefined && String(env.PREDIKSI_PERLU_RESEP).trim() !== '') {
      const val = String(env.PREDIKSI_PERLU_RESEP).trim().toLowerCase();
      if (val === 'true' || val === '1') bawaan.perlu_resep = true;
      else if (val === 'false' || val === '0') bawaan.perlu_resep = false;
    }
    return buatKlienHttp({
      baseUrl: env.PREDIKSI_URL,
      rahasia: env.PREDIKSI_SECRET,
      timeoutMs: Number(env.PREDIKSI_TIMEOUT_MS) || (konfigurasi && konfigurasi.prediksi.timeoutMs) || 5000,
      path: (konfigurasi && konfigurasi.prediksi.path) || '/predict-risk',
      format: env.PREDIKSI_FORMAT || (konfigurasi && konfigurasi.prediksi.format) || 'fastapi',
      bawaan,
      ...(fetchFn ? { fetchFn } : {}),
    });
  }
  if (mode === 'mati') return buatKlienMati();
  return buatKlienStub();
}

module.exports = { keRequestFastApi, dariResponsFastApi, GalatPrediksi, buatKlienHttp, buatKlienStub, buatKlienMati, buatKlienDariEnv };
