// Additive tables and a lossless widening of the existing integer operational wallet.
// No changes to draft funds, accounts, worlds or practice saves.
export const economySchema=`
DO $$ BEGIN
 IF EXISTS(SELECT 1 FROM information_schema.columns WHERE table_schema=current_schema() AND table_name='wallets' AND column_name='operating' AND data_type='integer') THEN
  ALTER TABLE wallets ALTER COLUMN operating TYPE numeric(14,2);
 END IF;
END $$;
CREATE UNIQUE INDEX IF NOT EXISTS economy_clubs_world_id ON clubs(world_id,id);
CREATE TABLE IF NOT EXISTS economy_worlds (
 world_id uuid PRIMARY KEY REFERENCES worlds(id), period integer NOT NULL DEFAULT 1 CHECK(period>0)
);
CREATE TABLE IF NOT EXISTS economy_materials (
 club_id uuid PRIMARY KEY REFERENCES clubs(id), fragments integer NOT NULL DEFAULT 0 CHECK(fragments>=0), cores integer NOT NULL DEFAULT 0 CHECK(cores>=0)
);
CREATE TABLE IF NOT EXISTS economy_stock (
 world_id uuid NOT NULL REFERENCES worlds(id), period integer NOT NULL, name text NOT NULL, remaining integer NOT NULL CHECK(remaining BETWEEN 0 AND 1),
 PRIMARY KEY(world_id,period,name)
);
CREATE TABLE IF NOT EXISTS economy_items (
 id uuid PRIMARY KEY, world_id uuid NOT NULL REFERENCES worlds(id), owner_id uuid REFERENCES clubs(id),
 name text NOT NULL, relic boolean NOT NULL, unlocked smallint NOT NULL DEFAULT 0 CHECK(unlocked BETWEEN 0 AND 3),
 upgrade_paid bigint NOT NULL DEFAULT 0 CHECK(upgrade_paid>=0), mod text CHECK(mod IN ('def','mdef')), state text NOT NULL DEFAULT 'owned' CHECK(state IN ('owned','system','destroyed')),
 CHECK((state='owned' AND owner_id IS NOT NULL) OR (state<>'owned' AND owner_id IS NULL)),
 CHECK(mod IS NULL OR unlocked=3), UNIQUE(world_id,id), FOREIGN KEY(world_id,owner_id) REFERENCES clubs(world_id,id)
);
CREATE UNIQUE INDEX IF NOT EXISTS economy_unique_relic ON economy_items(world_id,name) WHERE relic AND state <> 'destroyed';
-- Existing duplicates remain intact. Only the creation/reactivation of additional live copies is forbidden.
CREATE INDEX IF NOT EXISTS economy_live_name350 ON economy_items(world_id,name) WHERE state<>'destroyed';
CREATE OR REPLACE FUNCTION economy_unique_issue350() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
 IF NEW.state='destroyed' THEN RETURN NEW; END IF;
 IF TG_OP='UPDATE' THEN
  IF OLD.world_id=NEW.world_id AND OLD.name=NEW.name AND OLD.state<>'destroyed' THEN RETURN NEW; END IF;
 END IF;
 PERFORM id FROM worlds WHERE id=NEW.world_id FOR UPDATE;
 IF EXISTS(SELECT 1 FROM economy_items WHERE world_id=NEW.world_id AND name=NEW.name AND state<>'destroyed' AND id<>NEW.id) THEN
  RAISE EXCEPTION 'equipment name already exists in this world' USING ERRCODE='23505';
 END IF;
 RETURN NEW;
END $$;
DROP TRIGGER IF EXISTS economy_unique_issue350 ON economy_items;
CREATE TRIGGER economy_unique_issue350 BEFORE INSERT OR UPDATE OF world_id,name,state ON economy_items FOR EACH ROW EXECUTE FUNCTION economy_unique_issue350();
CREATE TABLE IF NOT EXISTS economy_auctions (
 id uuid PRIMARY KEY, world_id uuid NOT NULL REFERENCES worlds(id), period integer NOT NULL, name text NOT NULL, item_id uuid REFERENCES economy_items(id),
 base bigint NOT NULL CHECK(base>0), high bigint NOT NULL DEFAULT 0 CHECK(high>=0), leader_id uuid REFERENCES clubs(id),
 passed uuid[] NOT NULL DEFAULT '{}', closes_at timestamptz NOT NULL, state text NOT NULL DEFAULT 'open' CHECK(state IN ('open','sold','unsold')),
 CHECK((high=0 AND leader_id IS NULL) OR (high>0 AND leader_id IS NOT NULL)),
 UNIQUE(world_id,period,name), FOREIGN KEY(world_id,leader_id) REFERENCES clubs(world_id,id), FOREIGN KEY(world_id,item_id) REFERENCES economy_items(world_id,id)
);
CREATE UNIQUE INDEX IF NOT EXISTS economy_auction_item_open ON economy_auctions(item_id) WHERE state='open' AND item_id IS NOT NULL;
CREATE TABLE IF NOT EXISTS economy_listings (
 id uuid PRIMARY KEY, world_id uuid NOT NULL REFERENCES worlds(id), item_id uuid NOT NULL REFERENCES economy_items(id), seller_id uuid NOT NULL REFERENCES clubs(id),
 price bigint NOT NULL CHECK(price>0), state text NOT NULL DEFAULT 'open' CHECK(state IN ('open','sold','cancelled')),
 FOREIGN KEY(world_id,seller_id) REFERENCES clubs(world_id,id), FOREIGN KEY(world_id,item_id) REFERENCES economy_items(world_id,id)
);
CREATE UNIQUE INDEX IF NOT EXISTS economy_listing_open ON economy_listings(item_id) WHERE state='open';
CREATE TABLE IF NOT EXISTS economy_ledger (
 id bigserial PRIMARY KEY, world_id uuid NOT NULL REFERENCES worlds(id), club_id uuid NOT NULL REFERENCES clubs(id), action text NOT NULL, detail text NOT NULL,
 amount bigint NOT NULL, balance bigint NOT NULL CHECK(balance>=0), created_at timestamptz NOT NULL DEFAULT now(), FOREIGN KEY(world_id,club_id) REFERENCES clubs(world_id,id)
);
CREATE INDEX IF NOT EXISTS economy_ledger_club ON economy_ledger(club_id,id DESC);
CREATE TABLE IF NOT EXISTS economy_requests (
 club_id uuid NOT NULL REFERENCES clubs(id), request_id uuid NOT NULL, fingerprint text NOT NULL, PRIMARY KEY(club_id,request_id)
);
`;
