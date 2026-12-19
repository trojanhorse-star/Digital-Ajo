import { randomUUID } from "node:crypto";
import { buildCyclePlan, type GroupConfig, type CyclePlan } from "./group.js";
import { decideCycleOutcome } from "./default-policy.js";
import { validateLedgerTransaction, type LedgerTransaction } from "./ledger.js";
import type { Kobo } from "./money.js";

export interface AjoGroup {
  id: string;
  config: GroupConfig;
  payoutOrder: number[];
  cycles: CyclePlan[];
  status: "active" | "completed";
}

export interface MockPayment {
  reference: string;
  groupId: string;
  cycleNumber: number;
  memberPosition: number;
  amountKobo: Kobo;
  status: "confirmed";
  receivedAt: Date;
}

export interface AjoPayout {
  reference: string;
  groupId: string;
  cycleNumber: number;
  recipientPosition: number;
  amountKobo: Kobo;
  status: "simulated";
  createdAt: Date;
}

export interface AjoServiceSnapshot {
  groups: AjoGroup[];
  payments: MockPayment[];
  payouts: AjoPayout[];
  ledger: LedgerTransaction[];
}

export class AjoService {
  private readonly groups = new Map<string, AjoGroup>();
  private readonly payments = new Map<string, MockPayment>();
  private readonly payouts = new Map<string, AjoPayout>();
  private readonly ledger: LedgerTransaction[] = [];
  private readonly idempotency = new Map<string, { fingerprint: string; payment: MockPayment }>();

  createGroup(config: GroupConfig, payoutOrder: number[]): AjoGroup {
    const cycles = buildCyclePlan(config, payoutOrder);
    const group: AjoGroup = {
      id: randomUUID(),
      config: structuredClone(config),
      payoutOrder: [...payoutOrder],
      cycles,
      status: "active"
    };
    this.groups.set(group.id, group);
    return structuredClone(group);
  }

  recordMockContribution(input: {
    groupId: string;
    cycleNumber: number;
    memberPosition: number;
    amountKobo: Kobo;
    idempotencyKey: string;
  }): MockPayment {
    if (!input.idempotencyKey.trim()) throw new Error("Idempotency key is required");
    const fingerprint = [input.groupId, input.cycleNumber, input.memberPosition, input.amountKobo].join(":");
    const previous = this.idempotency.get(input.idempotencyKey);
    if (previous) {
      if (previous.fingerprint !== fingerprint) throw new Error("Idempotency key was already used for a different request");
      return structuredClone(previous.payment);
    }

    const group = this.requireGroup(input.groupId);
    const cycle = group.cycles.find((item) => item.number === input.cycleNumber);
    if (!cycle) throw new Error("Cycle not found");
    if (!Number.isInteger(input.memberPosition) ||
        input.memberPosition < 1 || input.memberPosition > group.config.memberCount) {
      throw new RangeError("Member position is invalid");
    }
    if (input.amountKobo !== group.config.contributionKobo) {
      throw new Error("Contribution must equal the group's agreed amount");
    }
    const duplicate = [...this.payments.values()].some((payment) =>
      payment.groupId === input.groupId &&
      payment.cycleNumber === input.cycleNumber &&
      payment.memberPosition === input.memberPosition
    );
    if (duplicate) throw new Error("This member already has a confirmed contribution for this cycle");

    const payment: MockPayment = {
      reference: `MOCK-PAY-${randomUUID()}`,
      groupId: input.groupId,
      cycleNumber: input.cycleNumber,
      memberPosition: input.memberPosition,
      amountKobo: input.amountKobo,
      status: "confirmed",
      receivedAt: new Date()
    };
    this.payments.set(payment.reference, payment);
    this.idempotency.set(input.idempotencyKey, { fingerprint, payment });
    const transaction: LedgerTransaction = {
      reference: payment.reference,
      occurredAt: payment.receivedAt,
      postings: [
        { account: `mock_partner_clearing:${group.id}`, side: "debit", amountKobo: payment.amountKobo },
        { account: `group_funds:${group.id}`, side: "credit", amountKobo: payment.amountKobo }
      ]
    };
    validateLedgerTransaction(transaction);
    this.ledger.push(transaction);
    return structuredClone(payment);
  }

  closeCycle(groupId: string, cycleNumber: number): AjoPayout | ReturnType<typeof decideCycleOutcome> {
    const group = this.requireGroup(groupId);
    const cycle = group.cycles.find((item) => item.number === cycleNumber);
    if (!cycle) throw new Error("Cycle not found");
    const existing = [...this.payouts.values()].find((payout) =>
      payout.groupId === groupId && payout.cycleNumber === cycleNumber
    );
    if (existing) return structuredClone(existing);

    const contributions = [...this.payments.values()].filter((payment) =>
      payment.groupId === groupId && payment.cycleNumber === cycleNumber
    );
    const confirmed = contributions.reduce((sum, payment) => sum + payment.amountKobo, 0);
    const outcome = decideCycleOutcome({
      expectedPotKobo: cycle.grossPotKobo,
      confirmedContributionsKobo: confirmed,
      platformFeeKobo: cycle.platformFeeKobo,
      allMembersPaid: contributions.length === group.config.memberCount
    }, group.config.defaultPolicy);

    if (outcome.payoutKobo === 0) return outcome;
    const payout: AjoPayout = {
      reference: `MOCK-OUT-${randomUUID()}`,
      groupId,
      cycleNumber,
      recipientPosition: cycle.recipientPosition,
      amountKobo: outcome.payoutKobo,
      status: "simulated",
      createdAt: new Date()
    };
    this.payouts.set(payout.reference, payout);
    const transaction: LedgerTransaction = {
      reference: payout.reference,
      occurredAt: payout.createdAt,
      postings: [
        { account: `group_funds:${group.id}`, side: "debit", amountKobo: payout.amountKobo },
        { account: `mock_payouts:${group.id}`, side: "credit", amountKobo: payout.amountKobo }
      ]
    };
    validateLedgerTransaction(transaction);
    this.ledger.push(transaction);
    return structuredClone(payout);
  }

  snapshot(): AjoServiceSnapshot {
    return structuredClone({
      groups: [...this.groups.values()],
      payments: [...this.payments.values()],
      payouts: [...this.payouts.values()],
      ledger: this.ledger
    });
  }

  private requireGroup(groupId: string): AjoGroup {
    const group = this.groups.get(groupId);
    if (!group) throw new Error("Group not found");
    return group;
  }
}
