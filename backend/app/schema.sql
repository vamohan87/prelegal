CREATE TABLE users (
    id            INTEGER PRIMARY KEY,
    email         TEXT NOT NULL UNIQUE COLLATE NOCASE,
    password_hash TEXT NOT NULL,
    created_at    TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);

-- Signed-in browsers. Only a hash of the cookie's token is kept.
CREATE TABLE sessions (
    token_hash TEXT PRIMARY KEY,
    user_id    INTEGER NOT NULL REFERENCES users (id) ON DELETE CASCADE
);

-- Saved documents, one per conversation. Ids are random, so that a page left
-- open across a restart cannot write over a newer draft.
CREATE TABLE drafts (
    id         TEXT PRIMARY KEY,
    user_id    INTEGER NOT NULL REFERENCES users (id) ON DELETE CASCADE,
    document   TEXT,
    field_values TEXT NOT NULL,
    skipped    TEXT NOT NULL,
    messages   TEXT NOT NULL,
    -- The date the user last saw in place of "today".
    shown_date TEXT NOT NULL,
    updated_at TEXT NOT NULL
);
