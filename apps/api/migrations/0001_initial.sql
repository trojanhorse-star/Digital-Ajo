CREATE EXTENSION IF NOT EXISTS pgcrypto;

CREATE TABLE users (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  phone_e164 varchar(20) NOT NULL UNIQUE,
  full_name varchar(120),
  verification_tier smallint NOT NULL DEFAULT 0 CHECK (verification_tier BETWEEN 0 AND 2),
  language varchar(12) NOT NULL DEFAULT 'en',
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE groups (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  organizer_id uuid NOT NULL REFERENCES users(id),
  name varchar(100) NOT NULL,
  contribution_kobo bigint NOT NULL CHECK (contribution_kobo BETWEEN 50000 AND 50000000),
  frequency varchar(12) NOT NULL CHECK (frequency IN ('daily','weekly','biweekly','monthly')),
  member_count smallint NOT NULL CHECK (member_count BETWEEN 3 AND 30),
  start_date date NOT NULL,
  payout_method varchar(12) NOT NULL CHECK (payout_method IN ('fixed','random','swap')),
  status varchar(16) NOT NULL DEFAULT 'draft',
  rules_version integer NOT NULL DEFAULT 1,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE group_rules (
  group_id uuid NOT NULL REFERENCES groups(id),
  version integer NOT NULL,
  grace_period_hours integer NOT NULL DEFAULT 24 CHECK (grace_period_hours BETWEEN 0 AND 168),
  late_fee_kobo bigint NOT NULL DEFAULT 0 CHECK (late_fee_kobo >= 0),
  default_policy varchar(32) NOT NULL CHECK (default_policy IN ('reduced_pot','delay_payout','deposit_or_guarantor')),
  deposit_required boolean NOT NULL DEFAULT false,
  guarantor_required boolean NOT NULL DEFAULT false,
  platform_fee_kobo bigint NOT NULL DEFAULT 0 CHECK (platform_fee_kobo >= 0),
  created_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (group_id, version)
);

CREATE TABLE memberships (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  group_id uuid NOT NULL REFERENCES groups(id),
  user_id uuid NOT NULL REFERENCES users(id),
  position smallint NOT NULL,
  status varchar(16) NOT NULL DEFAULT 'invited',
  joined_at timestamptz,
  accepted_rules_version integer,
  deposit_kobo bigint NOT NULL DEFAULT 0 CHECK (deposit_kobo >= 0),
  guarantor_id uuid REFERENCES users(id),
  UNIQUE (group_id, user_id),
  UNIQUE (group_id, position)
);

CREATE TABLE cycles (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  group_id uuid NOT NULL REFERENCES groups(id),
  cycle_number smallint NOT NULL,
  opens_at timestamptz NOT NULL,
  due_at timestamptz NOT NULL,
  grace_ends_at timestamptz NOT NULL,
  recipient_membership_id uuid NOT NULL REFERENCES memberships(id),
  status varchar(16) NOT NULL DEFAULT 'scheduled',
  UNIQUE (group_id, cycle_number),
  CHECK (opens_at <= due_at AND due_at <= grace_ends_at)
);

CREATE TABLE contributions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  cycle_id uuid NOT NULL REFERENCES cycles(id),
  membership_id uuid NOT NULL REFERENCES memberships(id),
  amount_kobo bigint NOT NULL CHECK (amount_kobo > 0),
  status varchar(16) NOT NULL DEFAULT 'pending',
  paid_at timestamptz,
  payment_reference varchar(120),
  UNIQUE (cycle_id, membership_id),
  UNIQUE (payment_reference)
);

CREATE TABLE payouts (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  cycle_id uuid NOT NULL UNIQUE REFERENCES cycles(id),
  membership_id uuid NOT NULL REFERENCES memberships(id),
  amount_kobo bigint NOT NULL CHECK (amount_kobo >= 0),
  status varchar(16) NOT NULL DEFAULT 'held',
  partner_reference varchar(120) UNIQUE,
  sent_at timestamptz
);

CREATE TABLE ledger_accounts (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  account_code varchar(80) NOT NULL UNIQUE,
  owner_type varchar(24) NOT NULL,
  owner_id uuid,
  currency char(3) NOT NULL DEFAULT 'NGN',
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE ledger_transactions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  reference varchar(120) NOT NULL UNIQUE,
  occurred_at timestamptz NOT NULL,
  reversal_of uuid REFERENCES ledger_transactions(id),
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE ledger_entries (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  transaction_id uuid NOT NULL REFERENCES ledger_transactions(id),
  account_id uuid NOT NULL REFERENCES ledger_accounts(id),
  side varchar(6) NOT NULL CHECK (side IN ('debit','credit')),
  amount_kobo bigint NOT NULL CHECK (amount_kobo > 0),
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX ledger_entries_account_idx ON ledger_entries(account_id, created_at);
CREATE INDEX cycles_due_idx ON cycles(status, due_at);
CREATE INDEX contributions_status_idx ON contributions(status, cycle_id);

CREATE TABLE payment_events (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  provider varchar(40) NOT NULL,
  provider_event_id varchar(160) NOT NULL,
  event_type varchar(80) NOT NULL,
  payload jsonb NOT NULL,
  processed_at timestamptz,
  received_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (provider, provider_event_id)
);

CREATE TABLE idempotency_keys (
  key varchar(160) PRIMARY KEY,
  operation varchar(80) NOT NULL,
  response jsonb,
  created_at timestamptz NOT NULL DEFAULT now(),
  expires_at timestamptz
);

CREATE TABLE disputes (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  cycle_id uuid NOT NULL REFERENCES cycles(id),
  raised_by uuid NOT NULL REFERENCES users(id),
  status varchar(20) NOT NULL DEFAULT 'open',
  evidence jsonb NOT NULL DEFAULT '[]'::jsonb,
  resolution text,
  created_at timestamptz NOT NULL DEFAULT now(),
  resolved_at timestamptz
);

CREATE TABLE audit_log (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  actor_user_id uuid REFERENCES users(id),
  action varchar(100) NOT NULL,
  entity_type varchar(60) NOT NULL,
  entity_id uuid,
  before_state jsonb,
  after_state jsonb,
  ip_address inet,
  device_id varchar(120),
  created_at timestamptz NOT NULL DEFAULT now()
);
