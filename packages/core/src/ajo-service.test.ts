import { describe, expect, it } from "vitest";
import { AjoService, type GroupConfig } from "./index.js";

const config: GroupConfig = {
  name: "Test Ajo",
  contributionKobo: 500_000,
  frequency: "weekly",
  memberCount: 3,
  startDate: new Date("2027-01-04T09:00:00.000Z"),
  payoutMethod: "fixed",
  platformFeeKobo: 0,
  gracePeriodHours: 24,
  lateFeeKobo: 0,
  defaultPolicy: "delay_payout"
};

describe("AjoService sandbox lifecycle", () => {
  it("creates a group with one cycle per member", () => {
    const service = new AjoService();
    const group = service.createGroup(config, [2, 1, 3]);
    expect(group.cycles).toHaveLength(3);
    expect(group.cycles[0]?.recipientPosition).toBe(2);
  });

  it("is idempotent for repeated mock payment requests", () => {
    const service = new AjoService();
    const group = service.createGroup(config, [1, 2, 3]);
    const input = {
      groupId: group.id,
      cycleNumber: 1,
      memberPosition: 1,
      amountKobo: config.contributionKobo,
      idempotencyKey: "same-request"
    };
    const first = service.recordMockContribution(input);
    const second = service.recordMockContribution(input);
    expect(second.reference).toBe(first.reference);
    expect(service.snapshot().payments).toHaveLength(1);
  });

  it("rejects reuse of an idempotency key with different payment details", () => {
    const service = new AjoService();
    const group = service.createGroup(config, [1, 2, 3]);
    service.recordMockContribution({ groupId: group.id, cycleNumber: 1, memberPosition: 1, amountKobo: config.contributionKobo, idempotencyKey: "collision" });
    expect(() => service.recordMockContribution({ groupId: group.id, cycleNumber: 1, memberPosition: 2, amountKobo: config.contributionKobo, idempotencyKey: "collision" })).toThrow("different request");
  });

  it("simulates a payout only when all members have paid", () => {
    const service = new AjoService();
    const group = service.createGroup(config, [3, 1, 2]);
    for (let position = 1; position <= 3; position += 1) {
      service.recordMockContribution({
        groupId: group.id,
        cycleNumber: 1,
        memberPosition: position,
        amountKobo: config.contributionKobo,
        idempotencyKey: `p-${position}`
      });
    }
    const payout = service.closeCycle(group.id, 1);
    expect("status" in payout && payout.status).toBe("simulated");
    expect("amountKobo" in payout && payout.amountKobo).toBe(1_500_000);
  });

  it("does not release a payout when the delay policy has a shortfall", () => {
    const service = new AjoService();
    const group = service.createGroup(config, [1, 2, 3]);
    service.recordMockContribution({
      groupId: group.id,
      cycleNumber: 1,
      memberPosition: 1,
      amountKobo: config.contributionKobo,
      idempotencyKey: "only-one"
    });
    const outcome = service.closeCycle(group.id, 1);
    expect("action" in outcome && outcome.action).toBe("hold_payout");
  });
});
