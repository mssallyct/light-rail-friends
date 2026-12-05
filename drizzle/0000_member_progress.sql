CREATE TABLE members (
  id TEXT PRIMARY KEY NOT NULL,
  display_name TEXT NOT NULL,
  created_at INTEGER NOT NULL
);
--> statement-breakpoint
CREATE TABLE quiz_rounds (
  user_id TEXT NOT NULL REFERENCES members(id),
  id TEXT NOT NULL,
  status TEXT NOT NULL CHECK (status IN ('active', 'completed', 'abandoned')),
  revision INTEGER NOT NULL DEFAULT 0 CHECK (revision >= 0),
  round_json TEXT NOT NULL CHECK (json_valid(round_json)),
  perfect INTEGER NOT NULL DEFAULT 0 CHECK (perfect IN (0, 1) AND (perfect = 0 OR status = 'completed')),
  created_at INTEGER NOT NULL,
  updated_at INTEGER NOT NULL,
  finished_at INTEGER,
  PRIMARY KEY (user_id, id)
);
--> statement-breakpoint
CREATE UNIQUE INDEX quiz_rounds_one_active ON quiz_rounds(user_id) WHERE status = 'active';
--> statement-breakpoint
CREATE INDEX quiz_rounds_history ON quiz_rounds(user_id, status, finished_at DESC);
--> statement-breakpoint
CREATE TABLE quiz_rewards (
  user_id TEXT NOT NULL,
  round_id TEXT NOT NULL,
  reward_key TEXT NOT NULL,
  created_at INTEGER NOT NULL,
  PRIMARY KEY (user_id, round_id),
  UNIQUE (user_id, reward_key),
  FOREIGN KEY (user_id, round_id) REFERENCES quiz_rounds(user_id, id)
);
