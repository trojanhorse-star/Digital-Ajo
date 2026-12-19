import type { Kobo } from "./money.js";

export type LedgerSide = "debit" | "credit";

export interface LedgerPosting {
  account: string;
  side: LedgerSide;
  amountKobo: Kobo;
}

export interface LedgerTransaction {
  reference: string;
  occurredAt: Date;
  postings: LedgerPosting[];
  reversalOf?: string;
}

export function validateLedgerTransaction(transaction: LedgerTransaction): void {
  if (!transaction.reference.trim()) throw new Error("Ledger reference is required");
  if (!(transaction.occurredAt instanceof Date) || Number.isNaN(transaction.occurredAt.getTime())) {
    throw new Error("Ledger timestamp is invalid");
  }
  if (transaction.postings.length < 2) throw new Error("A ledger transaction needs at least two postings");
  let debits = 0;
  let credits = 0;
  for (const posting of transaction.postings) {
    if (!posting.account.trim()) throw new Error("Ledger account is required");
    if (!Number.isSafeInteger(posting.amountKobo) || posting.amountKobo <= 0) {
      throw new RangeError("Ledger posting amount must be a positive integer in kobo");
    }
    if (posting.side === "debit") debits += posting.amountKobo;
    else credits += posting.amountKobo;
  }
  if (!Number.isSafeInteger(debits) || !Number.isSafeInteger(credits) || debits !== credits) {
    throw new Error("Ledger transaction is not balanced");
  }
}

export function reverseLedgerTransaction(
  original: LedgerTransaction,
  reversalReference: string,
  occurredAt: Date
): LedgerTransaction {
  validateLedgerTransaction(original);
  return {
    reference: reversalReference,
    occurredAt,
    reversalOf: original.reference,
    postings: original.postings.map((posting) => ({
      account: posting.account,
      side: posting.side === "debit" ? "credit" : "debit",
      amountKobo: posting.amountKobo
    }))
  };
}
