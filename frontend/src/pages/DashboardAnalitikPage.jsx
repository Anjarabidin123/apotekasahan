import React, { useEffect, useState } from 'react';
import { AlertTriangle, Boxes, CalendarDays, LayoutDashboard, PackageX, RefreshCw, TrendingUp } from 'lucide-react';
import { api, USE_MOCK } from '../services/api';
import { formatRupiah } from '../utils/formatters';

function bulanLokalSekarang() {
  const sekarang = new Date();
  return `${sekarang.getFullYear()}-${String(sekarang.getMonth() + 1).padStart(2, '0')}`;
}

export function DashboardAnalitikPage({ onNavigateToOldDashboard }) {
  const [bulan, setBulan] = useState(bulanLokalSekarang);
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [refreshing, setRefreshing] = useState(false);

  const muatAnalitik = async (manual = false) => {
    if (manual) setRefreshing(true);
    else setLoading(true);
    setError('');
    try {
      setData(await api.getDashboardAnalytics(bulan));
    } catch (e) {
      console.error('Gagal memuat analitik dashboard:', e);
      setError(e.message || 'Gagal memuat data analitik.');
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  };

  useEffect(() => {
    muatAnalitik();
  }, [bulan]);

  const periode = new Intl.DateTimeFormat('id-ID', { month: 'long', year: 'numeric' })
    .format(new Date(`${bulan}-01T00:00:00`));
  const rupiahAtauKosong = (nilai) => nilai === null || nilai === undefined ? '—' : formatRupiah(nilai);
  const metrics = [
    {
      label: 'Nilai Persediaan Aktif',
      description: 'Sisa stok aktif × harga acuan obat',
      value: rupiahAtauKosong(data?.nilai_persediaan_aktif),
      icon: Boxes,
      iconClass: 'bg-emerald-50 text-emerald-700',
    },
    {
      label: 'Nilai Stok Berisiko',
      description: `${Number(data?.jumlah_batch_berisiko || 0)} batch berisiko • ED ${periode}`,
      value: rupiahAtauKosong(data?.nilai_stok_berisiko),
      icon: AlertTriangle,
      iconClass: 'bg-amber-50 text-amber-700',
    },
    {
      label: 'Nilai Stok Kedaluwarsa',
      description: `Sisa stok lewat jendela retur • ED ${periode}`,
      value: rupiahAtauKosong(data?.nilai_stok_kedaluwarsa),
      icon: PackageX,
      iconClass: 'bg-rose-50 text-rose-700',
    },
    {
      label: 'Omzet Penjualan Bulanan',
      description: data?.omzet_penjualan === null || data?.omzet_penjualan === undefined
        ? 'Transaksi atau harga acuan belum tersedia'
        : `Jumlah transaksi × harga acuan obat • ${periode}`,
      value: rupiahAtauKosong(data?.omzet_penjualan),
      icon: TrendingUp,
      iconClass: 'bg-sky-50 text-sky-700',
    },
  ];
  const adaNilaiBelumTersedia = data && !USE_MOCK && [
    data.nilai_persediaan_aktif,
    data.nilai_stok_berisiko,
    data.nilai_stok_kedaluwarsa,
    data.omzet_penjualan,
  ].some((nilai) => nilai === null || nilai === undefined);
  const penjualanKategori = Array.isArray(data?.penjualan_per_kategori)
    ? data.penjualan_per_kategori
    : [];
  const penjualan12Bulan = Array.isArray(data?.penjualan_12_bulan)
    ? data.penjualan_12_bulan
    : [];
  const distribusiStatusRisiko = Array.isArray(data?.distribusi_status_risiko)
    ? data.distribusi_status_risiko
    : [];
  const labelStatusRisiko = (status) => ({
    tinggi: 'Risiko Tinggi',
    sedang: 'Risiko Sedang',
    rendah: 'Risiko Rendah',
    belum_tersedia: 'Belum Tersedia',
  }[status] || status.replace(/_/g, ' '));

  return (
    <div className="space-y-3">
      <section className="relative overflow-hidden rounded-2xl border border-[#BEE5D2] bg-gradient-to-br from-[#F3FBF7] via-[#E5F6EE] to-[#D2EFE1] p-4 sm:p-5 shadow-[0_4px_18px_rgba(5,150,105,0.07)]">
        <div aria-hidden="true" className="pointer-events-none absolute -right-10 -top-16 h-48 w-48 rounded-full bg-white/40 blur-2xl" />
        <div className="relative z-10 flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-200/80 bg-white/90 px-2.5 py-0.5 text-[11px] font-bold text-emerald-700 shadow-2xs">
              <span className={`h-1.5 w-1.5 rounded-full ${USE_MOCK ? 'bg-amber-500' : 'bg-emerald-600'}`} />
              {USE_MOCK ? 'Mode Simulasi' : 'Data Backend'}
            </span>
            <h1 className="mt-2 text-lg font-black tracking-tight text-slate-950 sm:text-xl">
              Analitik Persediaan & Penjualan
            </h1>
            <p className="mt-0.5 text-xs font-medium leading-relaxed text-slate-600">
              Ringkasan nilai stok aktif, risiko, kedaluwarsa, dan omzet berdasarkan periode.
            </p>
          </div>
          <label className="flex items-center gap-2 rounded-xl border border-white bg-white/90 px-3 py-2 shadow-2xs">
            <CalendarDays className="h-4 w-4 shrink-0 text-emerald-700" />
            <span className="text-xs font-bold text-slate-600">Bulan</span>
            <input
              type="month"
              value={bulan}
              onChange={(event) => setBulan(event.target.value)}
              className="min-w-0 rounded-lg border border-slate-200 bg-white px-2 py-1 text-xs font-bold text-slate-800 outline-none focus:border-emerald-500 focus:ring-2 focus:ring-emerald-100"
              aria-label="Pilih bulan analitik"
            />
          </label>
        </div>
      </section>

      {USE_MOCK && (
        <p className="rounded-xl border border-amber-200 bg-amber-50 px-3 py-2 text-xs font-medium text-amber-800">
          Tampilan sedang memakai data simulasi. Untuk membaca PostgreSQL, atur <code className="font-bold">VITE_USE_MOCK=false</code> dan jalankan backend dengan <code className="font-bold">DATABASE_URL</code>.
        </p>
      )}

      {error && (
        <div role="alert" className="flex items-center gap-2 rounded-xl border border-rose-200 bg-rose-50 px-3 py-2.5 text-xs font-semibold text-rose-800">
          <AlertTriangle className="h-4 w-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}
      {adaNilaiBelumTersedia && (
        <p role="status" className="rounded-xl border border-amber-200 bg-amber-50 px-3 py-2 text-xs font-medium text-amber-800">
          Sebagian nilai belum dapat dihitung. Pastikan harga acuan obat tersedia di tabel obat dan data transaksi bulan terpilih sudah tercatat.
        </p>
      )}

      <div className="flex items-center justify-between gap-3">
        <p className="text-xs font-semibold text-slate-500">Periode laporan: <span className="font-extrabold text-slate-700">{periode}</span></p>
        <div className="flex items-center gap-2">
          {onNavigateToOldDashboard && (
            <button
              type="button"
              onClick={onNavigateToOldDashboard}
              className="inline-flex h-8 items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 text-xs font-bold text-slate-700 shadow-2xs transition hover:border-emerald-300 hover:text-emerald-700"
            >
              <LayoutDashboard className="h-3.5 w-3.5" />
              Dashboard Old
            </button>
          )}
          <button
            type="button"
            onClick={() => muatAnalitik(true)}
            disabled={refreshing || loading}
            className="inline-flex h-8 items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 text-xs font-bold text-slate-700 shadow-2xs transition hover:border-emerald-300 hover:text-emerald-700 disabled:cursor-not-allowed disabled:opacity-60"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${refreshing ? 'animate-spin' : ''}`} />
            Muat Ulang
          </button>
        </div>
      </div>

      <section aria-label="Ringkasan analitik" className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
        {loading
          ? [1, 2, 3, 4].map((item) => (
            <div key={item} className="h-32 animate-pulse rounded-2xl border border-slate-200 bg-white" />
          ))
          : metrics.map(({ label, description, value, icon: Icon, iconClass }) => (
            <article key={label} className="flex min-h-32 flex-col justify-between space-y-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-[0_1px_3px_rgba(15,23,42,0.04)] transition-all duration-200 hover:border-emerald-200 hover:shadow-md">
              <div className="flex items-start justify-between gap-3">
                <h2 className="text-xs font-bold text-slate-500">{label}</h2>
                <span className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-xl ${iconClass}`}>
                  <Icon className="h-4 w-4" />
                </span>
              </div>
              <p className="whitespace-nowrap text-sm font-black tracking-tight text-slate-950 tabular-nums xl:text-lg">
                {error ? '—' : value}
              </p>
              <p className="text-[11px] font-medium text-slate-500">{description}</p>
            </article>
          ))}
      </section>

      <section aria-label="Persentase status risiko batch" className="rounded-2xl border border-slate-200 bg-white p-4 shadow-[0_1px_3px_rgba(15,23,42,0.04)]">
        <div className="flex flex-wrap items-start justify-between gap-2">
          <div>
            <h2 className="text-sm font-extrabold text-slate-900">Persentase Status Risiko Batch</h2>
            <p className="mt-0.5 text-[11px] font-medium text-slate-500">
              Distribusi status risiko seluruh batch pada data saat ini.
            </p>
          </div>
        </div>

        {loading ? (
          <div className="mt-4 h-10 animate-pulse rounded-lg bg-slate-100" />
        ) : error ? (
          <p className="mt-4 rounded-lg bg-rose-50 px-3 py-2 text-xs font-medium text-rose-700">
            Distribusi status risiko tidak dapat dimuat.
          </p>
        ) : distribusiStatusRisiko.length === 0 ? (
          <p className="mt-4 rounded-lg bg-slate-50 px-3 py-3 text-xs font-medium text-slate-500">
            Belum ada data batch.
          </p>
        ) : (
          <div className="mt-3 overflow-x-auto">
            <table className="w-full border-collapse text-xs">
              <thead>
                <tr className="border-b border-slate-200 text-left text-slate-500">
                  <th scope="col" className="px-3 py-2 font-bold">Status Risiko</th>
                  <th scope="col" className="px-3 py-2 text-right font-bold">Jumlah Batch</th>
                  <th scope="col" className="px-3 py-2 text-right font-bold">Persentase</th>
                </tr>
              </thead>
              <tbody>
                {distribusiStatusRisiko.map((item) => (
                  <tr key={item.status_risiko} className="border-b border-slate-100 last:border-0">
                    <th scope="row" className="px-3 py-2.5 text-left font-semibold capitalize text-slate-700">
                      {labelStatusRisiko(item.status_risiko)}
                    </th>
                    <td className="px-3 py-2.5 text-right font-semibold tabular-nums text-slate-700">
                      {new Intl.NumberFormat('id-ID').format(item.jumlah_batch)}
                    </td>
                    <td className="px-3 py-2.5 text-right font-extrabold tabular-nums text-slate-900">
                      {new Intl.NumberFormat('id-ID', { minimumFractionDigits: 2, maximumFractionDigits: 2 }).format(item.persentase)}%
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      <section aria-label="Matriks penjualan per kategori" className="rounded-2xl border border-slate-200 bg-white p-4 shadow-[0_1px_3px_rgba(15,23,42,0.04)]">
        <div className="flex flex-wrap items-start justify-between gap-2">
          <div>
            <h2 className="text-sm font-extrabold text-slate-900">Penjualan per Kategori</h2>
            <p className="mt-0.5 text-[11px] font-medium text-slate-500">
              Jumlah transaksi × harga acuan obat (`harga_beli_ref`), dikelompokkan menurut kategori.
            </p>
          </div>
          <span className="rounded-full bg-emerald-50 px-2.5 py-1 text-[11px] font-bold text-emerald-700">
            {periode}
          </span>
        </div>

        {loading ? (
          <div className="mt-4 h-10 animate-pulse rounded-lg bg-slate-100" />
        ) : error ? (
          <p className="mt-4 rounded-lg bg-rose-50 px-3 py-2 text-xs font-medium text-rose-700">
            Matriks penjualan tidak dapat dimuat.
          </p>
        ) : penjualanKategori.length === 0 ? (
          <p className="mt-4 rounded-lg bg-slate-50 px-3 py-3 text-xs font-medium text-slate-500">
            Belum ada transaksi keluar pada bulan {periode}.
          </p>
        ) : (
          <div className="mt-3 overflow-x-auto">
            <table className="w-full border-collapse text-xs">
              <thead>
                <tr className="border-b border-slate-200 text-left text-slate-500">
                  <th scope="col" className="px-3 py-2 font-bold">Kategori</th>
                  <th scope="col" className="px-3 py-2 text-right font-bold">Total Penjualan</th>
                </tr>
              </thead>
              <tbody>
                {penjualanKategori.map((item) => (
                  <tr key={item.kategori} className="border-b border-slate-100 last:border-0">
                    <th scope="row" className="px-3 py-2.5 text-left font-semibold text-slate-700">
                      {item.kategori || 'Tanpa Kategori'}
                    </th>
                    <td className="px-3 py-2.5 text-right font-bold tabular-nums text-slate-900">
                      {rupiahAtauKosong(item.total_penjualan)}
                    </td>
                  </tr>
                ))}
              </tbody>
              <tfoot>
                <tr className="border-t-2 border-emerald-100 bg-emerald-50/70">
                  <th scope="row" className="px-3 py-2.5 text-left font-extrabold text-emerald-900">
                    Total Penjualan Bulanan
                  </th>
                  <td className="px-3 py-2.5 text-right font-black tabular-nums text-emerald-900">
                    {rupiahAtauKosong(data?.omzet_penjualan)}
                  </td>
                </tr>
              </tfoot>
            </table>
          </div>
        )}
      </section>

      <section aria-label="Penjualan 12 bulan terakhir" className="rounded-2xl border border-slate-200 bg-white p-4 shadow-[0_1px_3px_rgba(15,23,42,0.04)]">
        <div className="flex flex-wrap items-start justify-between gap-2">
          <div>
            <h2 className="text-sm font-extrabold text-slate-900">Penjualan 12 Bulan Terakhir</h2>
            <p className="mt-0.5 text-[11px] font-medium text-slate-500">
              Jumlah unit terjual per bulan (SUM transaksi_keluar.jumlah), hingga {periode}.
            </p>
          </div>
          <span className="rounded-full bg-sky-50 px-2.5 py-1 text-[11px] font-bold text-sky-700">
            12 bulan
          </span>
        </div>

        {loading ? (
          <div className="mt-4 h-10 animate-pulse rounded-lg bg-slate-100" />
        ) : error ? (
          <p className="mt-4 rounded-lg bg-rose-50 px-3 py-2 text-xs font-medium text-rose-700">
            Riwayat penjualan tidak dapat dimuat.
          </p>
        ) : (
          <div className="mt-3 overflow-x-auto">
            <table className="w-full border-collapse text-xs">
              <thead>
                <tr className="border-b border-slate-200 text-left text-slate-500">
                  <th scope="col" className="px-3 py-2 font-bold">Bulan</th>
                  <th scope="col" className="px-3 py-2 text-right font-bold">Jumlah Terjual</th>
                </tr>
              </thead>
              <tbody>
                {penjualan12Bulan.map((item) => {
                  const namaBulan = new Intl.DateTimeFormat('id-ID', { month: 'long', year: 'numeric' })
                    .format(new Date(`${item.bulan}-01T00:00:00`));
                  return (
                    <tr key={item.bulan} className="border-b border-slate-100 last:border-0">
                      <th scope="row" className="px-3 py-2.5 text-left font-semibold text-slate-700">
                        {namaBulan}
                      </th>
                      <td className="px-3 py-2.5 text-right font-bold tabular-nums text-slate-900">
                        {new Intl.NumberFormat('id-ID').format(Number(item.total_penjualan || 0))} unit
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}
