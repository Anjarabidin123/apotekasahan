# Draft migration (belum final)

Nomor 010+ supaya tidak bentrok dengan 001-009 di docs/02 §4.4. Semua file bersifat menambah.
Per aturan tim, perubahan skema diumumkan dulu ke Charlene sebelum dijalankan. Setelah disepakati,
pindahkan file ke folder migration final milik Charlene (lihat docs/02 §4.4) dan hapus folder draft ini.

| File | Isi | Dipakai fitur |
| --- | --- | --- |
| 010 | kolom `jenis` di penyesuaian_stok, tabel retur_batch, pembuangan_batch | catat retur, catat dibuang |
| 011 | kolom prioritas_jual di batch | prioritas jual |
| 012 | kunci nilai status_retur/status_risiko (A-15) | semua; butuh persetujuan Charlene |
| 013 | tabel catatan_kalender | catatan harian di kalender |

Opname massal tidak butuh tabel baru (memakai penyesuaian_stok), tapi ada keputusan terbuka soal pencocokan baris.
