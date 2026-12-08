CREATE TABLE IF NOT EXISTS exchange_state (
  id integer PRIMARY KEY CHECK (id = 1),
  version integer NOT NULL DEFAULT 0,
  payload jsonb NOT NULL DEFAULT '{}'::jsonb
);
INSERT INTO exchange_state (id) VALUES (1) ON CONFLICT DO NOTHING;
