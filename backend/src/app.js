'use strict';

const express = require('express');
const cors = require('cors');
const { buatRouterBisnis } = require('./bisnis/http/router');

const gagal = (res, status, pesan, error_kode) => res.status(status).json({ sukses: false, pesan, error_kode });

function headerPeran(req, _res, next) {
  const peran = req.get('X-Peran');
  if (peran === 'admin' || peran === 'karyawan') req.user = { id: peran === 'admin' ? 1 : 2, role: peran };
  next();
}

function buatApp({ bisnis, auth, cronSecret, asalCors = [], izinkanHeaderPeran = false, logger = console } = {}) {
  if (!bisnis) throw new Error('bisnis wajib diisi');

  const app = express();
  app.disable('x-powered-by');
  app.set('trust proxy', 1);
  app.set('logger', logger);

  app.use(cors({ origin: asalCors.length ? asalCors : false }));
  app.use(express.json({ limit: '1mb' }));

  // header X-Peran cuma buat ngetes lokal sebelum login jwt jadi, jangan dinyalain di render
  if (izinkanHeaderPeran) app.use(headerPeran);

  const api = express.Router();
  api.get('/health', (_req, res) => res.json({
    sukses: true,
    pesan: 'Server berjalan normal',
    data: { status: 'ok', waktu: new Date().toISOString() },
  }));
  api.use(buatRouterBisnis({ bisnis, auth, cronSecret }));

  app.use('/api/v1', api);

  app.use((req, res) => gagal(res, 404, `Endpoint ${req.method} ${req.path} tidak ditemukan`, 'ERR_TIDAK_DITEMUKAN'));

  app.use((err, req, res, _next) => {
    if (err.type === 'entity.parse.failed') return gagal(res, 400, 'Body JSON tidak valid', 'ERR_VALIDASI');
    if (err.type === 'entity.too.large') return gagal(res, 413, 'Ukuran body terlalu besar', 'ERR_VALIDASI');
    logger.error(err);
    return gagal(res, 500, 'Terjadi gangguan pada server', 'ERR_SERVER');
  });

  return app;
}

module.exports = { buatApp };
