CREATE TABLE IF NOT EXISTS gallery_users (
    id VARCHAR(80) PRIMARY KEY,
    login VARCHAR(120) NOT NULL,
    blocked BOOLEAN NOT NULL DEFAULT FALSE
);
CREATE TABLE IF NOT EXISTS gallery_sessions (
    digest VARCHAR(64) PRIMARY KEY,
    user_id VARCHAR(80) NOT NULL REFERENCES gallery_users(id),
    expires_at BIGINT NOT NULL
);
CREATE INDEX IF NOT EXISTS gallery_session_expiry ON gallery_sessions(expires_at);
CREATE TABLE IF NOT EXISTS gallery_sites (
    site_id UUID PRIMARY KEY,
    site_url TEXT NOT NULL,
    linked BOOLEAN NOT NULL,
    user_id VARCHAR(80) REFERENCES gallery_users(id),
    -- Avoid H2 retaining the schema connection in an optimized IN constraint.
    stage VARCHAR(12) NOT NULL CHECK (CASE stage
        WHEN 'DRAFT' THEN TRUE WHEN 'PUBLIC' THEN TRUE WHEN 'HIDDEN' THEN TRUE
        WHEN 'TRASH' THEN TRUE WHEN 'PURGING' THEN TRUE ELSE FALSE END),
    slug VARCHAR(160) UNIQUE,
    payload TEXT,
    created_at BIGINT NOT NULL,
    published_at BIGINT,
    expires_at BIGINT,
    moderated BOOLEAN NOT NULL DEFAULT FALSE
);
CREATE INDEX IF NOT EXISTS gallery_public ON gallery_sites(stage, published_at);
CREATE INDEX IF NOT EXISTS gallery_creator ON gallery_sites(user_id);
CREATE INDEX IF NOT EXISTS gallery_expiry ON gallery_sites(expires_at);
CREATE TABLE IF NOT EXISTS gallery_imports (
    site_id UUID PRIMARY KEY
);
