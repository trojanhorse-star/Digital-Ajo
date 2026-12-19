-- Enforce balanced double-entry postings at transaction commit.
CREATE OR REPLACE FUNCTION assert_ledger_transaction_balanced()
RETURNS trigger
LANGUAGE plpgsql
AS $$
DECLARE
  target_transaction_id uuid;
  entry_count bigint;
  debit_total numeric;
  credit_total numeric;
BEGIN
  target_transaction_id := CASE
    WHEN TG_TABLE_NAME = 'ledger_transactions' THEN NEW.id
    ELSE NEW.transaction_id
  END;

  SELECT
    count(*),
    COALESCE(sum(amount_kobo) FILTER (WHERE side = 'debit'), 0),
    COALESCE(sum(amount_kobo) FILTER (WHERE side = 'credit'), 0)
  INTO entry_count, debit_total, credit_total
  FROM ledger_entries
  WHERE transaction_id = target_transaction_id;

  IF entry_count < 2 OR debit_total <> credit_total THEN
    RAISE EXCEPTION 'Ledger transaction % is not balanced (entries %, debits %, credits %)',
      target_transaction_id, entry_count, debit_total, credit_total;
  END IF;
  RETURN NULL;
END;
$$;

CREATE CONSTRAINT TRIGGER ledger_transaction_balance_check
AFTER INSERT ON ledger_transactions
DEFERRABLE INITIALLY DEFERRED
FOR EACH ROW EXECUTE FUNCTION assert_ledger_transaction_balanced();

CREATE CONSTRAINT TRIGGER ledger_entry_balance_check
AFTER INSERT ON ledger_entries
DEFERRABLE INITIALLY DEFERRED
FOR EACH ROW EXECUTE FUNCTION assert_ledger_transaction_balanced();
