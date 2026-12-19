ALTER TABLE groups ADD COLUMN payout_order jsonb NOT NULL DEFAULT '[]'::jsonb;
ALTER TABLE contributions ADD COLUMN idempotency_key varchar(160);
CREATE UNIQUE INDEX contributions_idempotency_key_idx ON contributions(idempotency_key) WHERE idempotency_key IS NOT NULL;
CREATE INDEX memberships_group_status_idx ON memberships(group_id, status, position);
