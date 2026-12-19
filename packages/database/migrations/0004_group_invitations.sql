CREATE TABLE group_invitations (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
 group_id uuid NOT NULL REFERENCES groups(id) ON DELETE CASCADE,
 token_hash char(64) NOT NULL UNIQUE,
 created_by uuid NOT NULL REFERENCES users(id),
 expires_at timestamptz NOT NULL,
 max_uses smallint NOT NULL DEFAULT 1 CHECK (max_uses BETWEEN 1 AND 30),
 uses smallint NOT NULL DEFAULT 0 CHECK (uses >= 0 AND uses <= max_uses),
 revoked_at timestamptz,
 created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX group_invitations_group_idx ON group_invitations(group_id, created_at DESC);
