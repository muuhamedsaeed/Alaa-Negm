-- Legacy local preview database, retained to safely import existing content.
CREATE TABLE IF NOT EXISTS site_settings (
  id INTEGER PRIMARY KEY CHECK (id = 1),
  revision INTEGER NOT NULL CHECK (revision >= 0),
  data TEXT NOT NULL CHECK (json_valid(data))
);
CREATE TABLE IF NOT EXISTS artworks (position INTEGER PRIMARY KEY, data TEXT NOT NULL CHECK (json_valid(data)));
CREATE TABLE IF NOT EXISTS small_works (position INTEGER PRIMARY KEY, data TEXT NOT NULL CHECK (json_valid(data)));
CREATE TABLE IF NOT EXISTS filters (id TEXT PRIMARY KEY, position INTEGER NOT NULL UNIQUE, data TEXT NOT NULL CHECK (json_valid(data)));
CREATE TABLE IF NOT EXISTS exhibitions (id TEXT PRIMARY KEY, position INTEGER NOT NULL UNIQUE, data TEXT NOT NULL CHECK (json_valid(data)));
CREATE TABLE IF NOT EXISTS interviews (position INTEGER PRIMARY KEY, data TEXT NOT NULL CHECK (json_valid(data)));
CREATE TABLE IF NOT EXISTS timeline_entries (position INTEGER PRIMARY KEY, data TEXT NOT NULL CHECK (json_valid(data)));
CREATE TABLE IF NOT EXISTS artwork_filters (
  artwork_position INTEGER NOT NULL REFERENCES artworks(position) ON DELETE CASCADE,
  position INTEGER NOT NULL,
  filter_id TEXT NOT NULL REFERENCES filters(id),
  PRIMARY KEY (artwork_position, position)
);
CREATE TABLE IF NOT EXISTS artwork_exhibitions (
  artwork_position INTEGER NOT NULL REFERENCES artworks(position) ON DELETE CASCADE,
  position INTEGER NOT NULL,
  exhibition_id TEXT NOT NULL REFERENCES exhibitions(id),
  PRIMARY KEY (artwork_position, position)
);
