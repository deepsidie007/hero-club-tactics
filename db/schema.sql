CREATE TABLE IF NOT EXISTS users (id uuid PRIMARY KEY, username text UNIQUE NOT NULL, password_hash text NOT NULL);
CREATE TABLE IF NOT EXISTS sessions (token_hash text PRIMARY KEY, user_id uuid NOT NULL REFERENCES users(id), expires_at timestamptz NOT NULL);
CREATE TABLE IF NOT EXISTS worlds (id uuid PRIMARY KEY, name text NOT NULL, invite_hash text UNIQUE NOT NULL);
CREATE TABLE IF NOT EXISTS clubs (id uuid PRIMARY KEY, world_id uuid NOT NULL REFERENCES worlds(id), user_id uuid NOT NULL REFERENCES users(id), slot smallint NOT NULL CHECK(slot IN (1,2)), name text NOT NULL, UNIQUE(world_id,slot), UNIQUE(world_id,user_id));
CREATE TABLE IF NOT EXISTS wallets (club_id uuid PRIMARY KEY REFERENCES clubs(id), operating integer NOT NULL DEFAULT 500 CHECK(operating>=0), draft integer NOT NULL DEFAULT 600 CHECK(draft>=0));
