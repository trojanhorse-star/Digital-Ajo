import { describe, expect, it } from "vitest";
import {
  buildCyclePlan,
  calculateLateFee,
  calculatePot,
  calculatePayout,
  decideCycleOutcome,
  formatNaira,
  validateLedgerTransaction,
  validateGroupConfig,
  type GroupConfig
} from "./index.js";

const baseConfig: GroupConfig = {
  name: "Market Women Ajo",
  contributionKobo: 1_000_000,
  frequency: "weekly",
  memberCount: 10,
  startDate: new Date("2027-01-04T09:00:00.000Z"),
  payoutMethod: "fixed",
  platformFeeKobo: 0,
  gracePeriodHours: 24,
  lateFeeKobo: 50_000,
  defaultPolicy: "delay_payout"
};

describe("money calculations", () => {
  it("calculates a 10-member ₦10,000 pot exactly", () => {
    expect(calculatePot(1_000_000, 10)).toBe(10_000_000);
    expect(formatNaira(10_000_000)).toBe("₦100,000");
  });

  it("subtracts only the disclosed fee", () => {
    expect(calculatePayout(10_000_000, 100_000)).toBe(9_900_000);
  });

  it("converts decimal naira values exactly without floating-point drift", async () => {
    const { nairaToKobo } = await import("./index.js");
    expect(nairaToKobo(0.29)).toBe(29);
    expect(nairaToKobo(1250.5)).toBe(125050);
  });

  it("rejects invalid or unsafe money values", () => {
    expect(() => calculatePot(-1, 10)).toThrow();
    expect(() => calculatePot(1_000, 2)).toThrow();
    expect(() => calculatePayout(100, 101)).toThrow();
  });

  it("applies late fee only when late", () => {
    expect(calculateLateFee(50_000, true)).toBe(50_000);
    expect(calculateLateFee(50_000, false)).toBe(0);
  });
});

describe("group and cycle rules", () => {
  it("validates contribution and group size bounds", () => {
    expect(() => validateGroupConfig(baseConfig)).not.toThrow();
    expect(() => validateGroupConfig({ ...baseConfig, contributionKobo: 49_999 })).toThrow();
    expect(() => validateGroupConfig({ ...baseConfig, memberCount: 31 })).toThrow();
  });

  it("creates exactly one cycle per member in the configured payout order", () => {
    const cycles = buildCyclePlan(baseConfig, [3, 1, 2, 4, 5, 6, 7, 8, 9, 10]);
    expect(cycles).toHaveLength(10);
    expect(cycles[0]?.recipientPosition).toBe(3);
    expect(cycles[1]?.dueAt.toISOString()).toBe("2027-01-11T09:00:00.000Z");
    expect(cycles[0]?.graceEndsAt.toISOString()).toBe("2027-01-05T09:00:00.000Z");
  });

  it("rejects duplicate or incomplete payout orders", () => {
    expect(() => buildCyclePlan(baseConfig, [1, 1, 2, 3, 4, 5, 6, 7, 8, 9])).toThrow();
  });
});

describe("default policies", () => {
  const funding = {
    expectedPotKobo: 10_000_000,
    confirmedContributionsKobo: 9_000_000,
    platformFeeKobo: 0,
    allMembersPaid: false
  };

  it("records a shortfall while releasing only confirmed funds under reduced-pot policy", () => {
    expect(decideCycleOutcome(funding, "reduced_pot")).toEqual({
      action: "release_reduced_pot",
      payoutKobo: 9_000_000,
      shortfallKobo: 1_000_000
    });
  });

  it("holds payout under delay policy", () => {
    expect(decideCycleOutcome(funding, "delay_payout")).toEqual({
      action: "hold_payout",
      payoutKobo: 0,
      shortfallKobo: 1_000_000
    });
  });

  it("requires review before applying deposit or guarantor", () => {
    expect(decideCycleOutcome(funding, "deposit_or_guarantor").action).toBe("review_deposit_or_guarantor");
  });

  it("rejects contradictory all-paid state", () => {
    expect(() => decideCycleOutcome({ ...funding, allMembersPaid: true }, "delay_payout")).toThrow();
  });
});

describe("double-entry ledger", () => {
  it("accepts balanced transactions", () => {
    expect(() => validateLedgerTransaction({
      reference: "PAY-001",
      occurredAt: new Date(),
      postings: [
        { account: "partner_clearing", side: "debit", amountKobo: 1_000_000 },
        { account: "group_escrow", side: "credit", amountKobo: 1_000_000 }
      ]
    })).not.toThrow();
  });

  it("rejects unbalanced transactions", () => {
    expect(() => validateLedgerTransaction({
      reference: "PAY-002",
      occurredAt: new Date(),
      postings: [
        { account: "partner_clearing", side: "debit", amountKobo: 1_000_000 },
        { account: "group_escrow", side: "credit", amountKobo: 999_999 }
      ]
    })).toThrow("Ledger transaction is not balanced");
  });
});
