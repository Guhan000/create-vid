-- D1-only support tables (no Postgres counterpart). Written by hand.
--
-- d1_locks: stands in for Postgres row and advisory locks. An operation reads the version of each
-- key it needs (one key per user's credits, per payment, per top-up row, ...), works out its
-- changes, and commits them in one batch that first bumps those versions. If another operation
-- committed under the same key in between, the bump matches no row, the guard below aborts the
-- whole batch, and the operation retries with fresh reads. See lib/db/d1/runtime.ts.
CREATE TABLE d1_locks (
  key TEXT NOT NULL PRIMARY KEY,
  version INTEGER NOT NULL CHECK (version >= 1)
) STRICT;

-- d1_guard: stays empty. A batch inserts into it only to abort itself
-- ("CHECK constraint failed: optimistic_conflict = 0").
CREATE TABLE d1_guard (
  optimistic_conflict INTEGER NOT NULL CHECK (optimistic_conflict = 0)
) STRICT;
