-- PostgreSQL gallery content is isolated from authentication tables in its own schema.
CREATE SCHEMA IF NOT EXISTS gallery;
CREATE TABLE IF NOT EXISTS gallery.site_settings (id integer PRIMARY KEY CHECK (id = 1), revision integer NOT NULL CHECK (revision >= 0), data jsonb NOT NULL);
CREATE TABLE IF NOT EXISTS gallery.artworks (position integer PRIMARY KEY, data jsonb NOT NULL);
CREATE TABLE IF NOT EXISTS gallery.small_works (position integer PRIMARY KEY, data jsonb NOT NULL);
CREATE TABLE IF NOT EXISTS gallery.filters (id text PRIMARY KEY, position integer NOT NULL UNIQUE, data jsonb NOT NULL);
CREATE TABLE IF NOT EXISTS gallery.exhibitions (id text PRIMARY KEY, position integer NOT NULL UNIQUE, data jsonb NOT NULL);
CREATE TABLE IF NOT EXISTS gallery.interviews (position integer PRIMARY KEY, data jsonb NOT NULL);
CREATE TABLE IF NOT EXISTS gallery.timeline_entries (position integer PRIMARY KEY, data jsonb NOT NULL);
CREATE TABLE IF NOT EXISTS gallery.artwork_filters (
  artwork_position integer NOT NULL REFERENCES gallery.artworks(position) ON DELETE CASCADE,
  position integer NOT NULL, filter_id text NOT NULL REFERENCES gallery.filters(id),
  PRIMARY KEY (artwork_position, position)
);
CREATE TABLE IF NOT EXISTS gallery.artwork_exhibitions (
  artwork_position integer NOT NULL REFERENCES gallery.artworks(position) ON DELETE CASCADE,
  position integer NOT NULL, exhibition_id text NOT NULL REFERENCES gallery.exhibitions(id),
  PRIMARY KEY (artwork_position, position)
);
CREATE INDEX IF NOT EXISTS artwork_filters_filter_id_idx ON gallery.artwork_filters(filter_id);
CREATE INDEX IF NOT EXISTS artwork_exhibitions_exhibition_id_idx ON gallery.artwork_exhibitions(exhibition_id);
