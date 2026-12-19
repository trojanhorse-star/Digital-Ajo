import {
  MAX_CONTRIBUTION_KOBO,
  MAX_GROUP_SIZE,
  MIN_CONTRIBUTION_KOBO,
  MIN_GROUP_SIZE,
  calculatePot,
  type Kobo
} from "./money.js";

export type Frequency = "daily" | "weekly" | "biweekly" | "monthly";
export type PayoutMethod = "fixed" | "random" | "swap";
export type DefaultPolicy = "reduced_pot" | "delay_payout" | "deposit_or_guarantor";
export type GroupStatus = "draft" | "open" | "active" | "completed" | "cancelled";

export interface GroupConfig {
  name: string;
  contributionKobo: Kobo;
  frequency: Frequency;
  memberCount: number;
  startDate: Date;
  payoutMethod: PayoutMethod;
  platformFeeKobo: Kobo;
  gracePeriodHours: number;
  lateFeeKobo: Kobo;
  defaultPolicy: DefaultPolicy;
}

export interface CyclePlan {
  number: number;
  opensAt: Date;
  dueAt: Date;
  graceEndsAt: Date;
  recipientPosition: number;
  grossPotKobo: Kobo;
  platformFeeKobo: Kobo;
  expectedPayoutKobo: Kobo;
}

export function validateGroupConfig(config: GroupConfig): void {
  if (!config.name.trim()) throw new Error("Group name is required");
  if (!Number.isSafeInteger(config.contributionKobo) ||
      config.contributionKobo < MIN_CONTRIBUTION_KOBO ||
      config.contributionKobo > MAX_CONTRIBUTION_KOBO) {
    throw new RangeError("Contribution must be between ₦500 and ₦500,000");
  }
  if (!Number.isSafeInteger(config.memberCount) ||
      config.memberCount < MIN_GROUP_SIZE || config.memberCount > MAX_GROUP_SIZE) {
    throw new RangeError(`Group size must be between ${MIN_GROUP_SIZE} and ${MAX_GROUP_SIZE}`);
  }
  if (!(config.startDate instanceof Date) || Number.isNaN(config.startDate.getTime())) {
    throw new Error("A valid start date is required");
  }
  if (!Number.isSafeInteger(config.gracePeriodHours) || config.gracePeriodHours < 0 || config.gracePeriodHours > 168) {
    throw new RangeError("Grace period must be between 0 and 168 hours");
  }
  if (!Number.isSafeInteger(config.lateFeeKobo) || config.lateFeeKobo < 0) {
    throw new RangeError("Late fee must be a non-negative integer in kobo");
  }
  if (!Number.isSafeInteger(config.platformFeeKobo) || config.platformFeeKobo < 0) {
    throw new RangeError("Platform fee must be a non-negative integer in kobo");
  }
  const pot = calculatePot(config.contributionKobo, config.memberCount);
  if (config.platformFeeKobo > pot) throw new RangeError("Platform fee cannot exceed the pot");
}

export function addFrequency(date: Date, frequency: Frequency): Date {
  const next = new Date(date);
  switch (frequency) {
    case "daily": next.setUTCDate(next.getUTCDate() + 1); break;
    case "weekly": next.setUTCDate(next.getUTCDate() + 7); break;
    case "biweekly": next.setUTCDate(next.getUTCDate() + 14); break;
    case "monthly": {
      const originalDay = next.getUTCDate();
      next.setUTCDate(1);
      next.setUTCMonth(next.getUTCMonth() + 1);
      const lastDay = new Date(Date.UTC(next.getUTCFullYear(), next.getUTCMonth() + 1, 0)).getUTCDate();
      next.setUTCDate(Math.min(originalDay, lastDay));
      break;
    }
  }
  return next;
}

export function buildCyclePlan(config: GroupConfig, orderedPositions: number[]): CyclePlan[] {
  validateGroupConfig(config);
  if (orderedPositions.length !== config.memberCount ||
      new Set(orderedPositions).size !== config.memberCount ||
      orderedPositions.some((position) => !Number.isInteger(position) || position < 1 || position > config.memberCount)) {
    throw new Error("Payout order must contain every member position exactly once");
  }
  const grossPotKobo = calculatePot(config.contributionKobo, config.memberCount);
  const payout = grossPotKobo - config.platformFeeKobo;
  const cycles: CyclePlan[] = [];
  let dueAt = new Date(config.startDate);
  for (let index = 0; index < config.memberCount; index += 1) {
    const opensAt = index === 0 ? new Date(dueAt) : addFrequency(dueAt, config.frequency);
    if (index > 0) dueAt = opensAt;
    const closesAt = new Date(dueAt.getTime() + config.gracePeriodHours * 3_600_000);
    cycles.push({
      number: index + 1,
      opensAt,
      dueAt: new Date(dueAt),
      graceEndsAt: closesAt,
      recipientPosition: orderedPositions[index]!,
      grossPotKobo,
      platformFeeKobo: config.platformFeeKobo,
      expectedPayoutKobo: payout
    });
  }
  return cycles;
}
