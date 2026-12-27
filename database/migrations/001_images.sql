-- Images are stored separately from gallery metadata to avoid loading image bytes
-- when fetching the gallery content.
CREATE TABLE IF NOT EXISTS gallery.images (
  id uuid PRIMARY KEY,
  content_type text NOT NULL CHECK (content_type IN ('image/jpeg', 'image/png', 'image/webp')),
  data bytea NOT NULL CHECK (octet_length(data) BETWEEN 1 AND 4194304),
  created_at timestamptz NOT NULL DEFAULT now()
);
