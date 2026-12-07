CREATE TABLE pengaturan (
    id SERIAL PRIMARY KEY,
    kunci VARCHAR(50) NOT NULL UNIQUE,
    nilai VARCHAR(255) NOT NULL,
    keterangan TEXT,
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
