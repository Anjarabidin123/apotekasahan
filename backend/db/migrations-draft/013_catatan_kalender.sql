-- DRAFT 013. Pengingat harian di halaman Kalender (frontend: simaaf_calendar_notes di localStorage).
-- Dibuat bersama agar sinkron lintas shift/admin (docs/BACKEND_SPECIFICATION.md §2.7).
CREATE TABLE catatan_kalender (
    id SERIAL PRIMARY KEY,
    tanggal DATE NOT NULL,
    teks TEXT NOT NULL,
    kategori VARCHAR(20) NOT NULL DEFAULT 'merah' CHECK (kategori IN ('merah', 'pbf', 'opname')),
    selesai BOOLEAN NOT NULL DEFAULT false,
    user_id INTEGER REFERENCES pengguna(id) ON DELETE SET NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX idx_catatan_kalender_tanggal ON catatan_kalender(tanggal);
