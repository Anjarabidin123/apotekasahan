'use strict';

const express = require('express');
const Joi = require('joi');
const { GalatBisnis } = require('../bisnis/lib/galat');
const { validId } = require('../bisnis/domain/id');

const skemaTambahDistributor = Joi.object({
  nama: Joi.string().trim().min(2).max(150).required().messages({
    'any.required': 'Nama distributor wajib diisi',
    'string.empty': 'Nama distributor wajib diisi',
  }),
  aturan_retur_bulan: Joi.number().integer().valid(0, 1, 3, 6).default(0),
  diskon_umum_persen: Joi.number().min(0).max(100).default(0),
  alamat: Joi.string().allow('', null).max(500),
  telepon: Joi.string().allow('', null).max(30),
  email: Joi.string().allow('', null).max(150),
  kontak_person: Joi.string().allow('', null).max(100),
  keterangan_retur: Joi.string().allow('', null).max(500),
});

function buatRouterMaster({ repo, bisnis, auth }) {
  const r = express.Router();
  const { wajibLogin, wajibAdmin } = auth;
  const h = (fn) => (req, res, next) => Promise.resolve(fn(req, res)).catch(next);

  // ---- Master Obat ----
  r.get('/obat', wajibLogin, h(async (req, res) => {
    if (!repo || typeof repo.daftarObat !== 'function') {
      return res.status(503).json({ sukses: false, pesan: 'Repository obat belum tersedia', error_kode: 'ERR_SERVER' });
    }
    const { search, kategori, distributor_id } = req.query;
    const data = await repo.daftarObat({
      search: search ? String(search) : undefined,
      kategori: kategori ? String(kategori) : undefined,
      distributor_id: distributor_id ? String(distributor_id) : undefined,
    });
    return res.json({ sukses: true, pesan: 'Daftar master obat berhasil dimuat', data });
  }));

  // ---- Master Distributor ----
  r.get('/distributor', wajibLogin, h(async (_req, res) => {
    if (!repo || typeof repo.daftarDistributor !== 'function') {
      return res.status(503).json({ sukses: false, pesan: 'Repository distributor belum tersedia', error_kode: 'ERR_SERVER' });
    }
    const data = await repo.daftarDistributor();
    return res.json({ sukses: true, pesan: 'Daftar distributor berhasil dimuat', data });
  }));

  r.post('/distributor', wajibAdmin, h(async (req, res) => {
    const { error, value } = skemaTambahDistributor.validate(req.body || {}, { abortEarly: false, stripUnknown: true });
    if (error) {
      throw new GalatBisnis(
        400,
        'ERR_VALIDASI',
        'Validasi distributor gagal',
        error.details.map((d) => ({ field: d.path.join('.'), pesan: d.message }))
      );
    }
    const created = await repo.transaksi(async (tx) => {
      const distId = await tx.buatIdBerikutnya('distributor');
      return tx.buatDistributor({ id: distId, ...value });
    });
    return res.status(201).json({ sukses: true, pesan: 'Distributor baru berhasil ditambahkan', data: created });
  }));

  r.delete('/distributor/:id', wajibAdmin, h(async (req, res) => {
    const { id } = req.params;
    if (!validId('distributor', id)) {
      throw new GalatBisnis(400, 'ERR_VALIDASI', 'Format ID distributor tidak valid (contoh: D01)');
    }
    const deleted = await repo.hapusDistributor(id);
    if (!deleted) {
      throw new GalatBisnis(404, 'ERR_TIDAK_DITEMUKAN', 'Distributor tidak ditemukan');
    }
    return res.json({ sukses: true, pesan: 'Distributor berhasil dinonaktifkan', data: deleted });
  }));

  // ---- Input Batch / Faktur Baru ----
  r.post('/batches', wajibLogin, h(async (req, res) => {
    const body = req.body || {};
    const rawItems = Array.isArray(body) ? body : body.items;
    if (!Array.isArray(rawItems) || rawItems.length === 0) {
      throw new GalatBisnis(400, 'ERR_VALIDASI', 'Daftar item batch wajib diisi', [{ field: 'items', pesan: 'Minimal satu item' }]);
    }

    const pengaturan = await bisnis.pengaturan.ambil();
    const obatList = typeof repo.daftarObat === 'function' ? await repo.daftarObat({}) : [];
    const petaObat = new Map(obatList.map((o) => [String(o.id), o]));

    // Kelompokkan item menurut (distributor_id, tanggal_masuk) agar tiap item bisa membawa distributor & tanggal sendiri
    const grupMap = new Map();
    for (const it of rawItems) {
      const obat = it.obat_id !== undefined && it.obat_id !== null ? petaObat.get(String(it.obat_id)) : null;
      const distId = it.distributor_id || body.distributor_id || (obat && obat.distributor_id);
      const tglMasuk = it.tanggal_masuk || body.tanggal_masuk || pengaturan.tanggal_acuan;
      const kunci = `${distId || ''}__${tglMasuk || ''}`;
      if (!grupMap.has(kunci)) grupMap.set(kunci, { distributor_id: distId, tanggal_masuk: tglMasuk, items: [] });
      grupMap.get(kunci).items.push({
        obat_id: it.obat_id,
        nomor_batch: it.nomor_batch,
        tanggal_kedaluwarsa: it.tanggal_kedaluwarsa,
        jumlah: it.jumlah,
        harga_beli_satuan: it.harga_beli_satuan,
        keterangan: it.keterangan,
      });
    }

    const semuaBaris = [];
    for (const grup of grupMap.values()) {
      const siap = await bisnis.batchMasuk.siapkan(grup);
      semuaBaris.push(...siap.baris);
    }

    const idsBaru = await repo.transaksi(async (tx) => {
      const ids = await tx.buatDaftarIdBerikutnya('batch', semuaBaris.length);
      const denganId = semuaBaris.map((baris, idx) => ({ ...baris, id: ids[idx] }));
      await tx.buatBanyakBatch(denganId, req.user && req.user.id);
      return ids;
    });

    // Hitung prediksi risiko setelah commit; kegagalan prediksi tidak membatalkan simpan batch
    await bisnis.batchMasuk.setelahTersimpan(idsBaru);

    const hasilDetail = [];
    for (const id of idsBaru) {
      hasilDetail.push(await bisnis.laporan.detailBatch(id));
    }

    return res.status(201).json({
      sukses: true,
      pesan: `${hasilDetail.length} batch baru berhasil disimpan`,
      data: hasilDetail,
    });
  }));

  r.use((err, req, res, next) => {
    if (err instanceof GalatBisnis) {
      return res.status(err.status).json({
        sukses: false,
        pesan: err.message,
        error_kode: err.kode,
        ...(err.detail ? { detail: err.detail } : {}),
      });
    }
    return next(err);
  });

  return r;
}

module.exports = { buatRouterMaster };
