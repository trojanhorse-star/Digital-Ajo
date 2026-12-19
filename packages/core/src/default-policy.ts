import type { DefaultPolicy } from "./group.js";
import type { Kobo } from "./money.js";

export type CycleDecision =
  | { action: "release_full_pot"; payoutKobo: Kobo; shortfallKobo: 0 }
  | { action: "release_reduced_pot"; payoutKobo: Kobo; shortfallKobo: Kobo }
  | { action: "hold_payout"; payoutKobo: 0; shortfallKobo: Kobo }
  | { action: "review_deposit_or_guarantor"; payoutKobo: 0; shortfallKobo: Kobo };

export interface CycleFunding {
  expectedPotKobo: Kobo;
  confirmedContributionsKobo: Kobo;
  platformFeeKobo: Kobo;
  allMembersPaid: boolean;
}

export function decideCycleOutcome(
  funding: CycleFunding,
  policy: DefaultPolicy
): CycleDecision {
  for (const [name, amount] of Object.entries(funding)) {
    if (name === "allMembersPaid") continue;
    if (!Number.isSafeInteger(amount) || amount < 0) {
      throw new RangeError(`${name} must be a non-negative integer in kobo`);
    }
  }
  if (funding.confirmedContributionsKobo > funding.expectedPotKobo) {
    throw new Error("Confirmed contributions cannot exceed the expected pot");
  }
  if (funding.platformFeeKobo > funding.confirmedContributionsKobo) {
    throw new Error("Platform fee cannot exceed confirmed contributions");
  }

  const shortfallKobo = funding.expectedPotKobo - funding.confirmedContributionsKobo;
  if (funding.allMembersPaid && shortfallKobo !== 0) {
    throw new Error("allMembersPaid conflicts with a contribution shortfall");
  }
  if (funding.allMembersPaid) {
    return {
      action: "release_full_pot",
      payoutKobo: funding.expectedPotKobo - funding.platformFeeKobo,
      shortfallKobo: 0
    };
  }
  if (policy === "reduced_pot") {
    return {
      action: "release_reduced_pot",
      payoutKobo: funding.confirmedContributionsKobo - funding.platformFeeKobo,
      shortfallKobo
    };
  }
  if (policy === "delay_payout") {
    return { action: "hold_payout", payoutKobo: 0, shortfallKobo };
  }
  return { action: "review_deposit_or_guarantor", payoutKobo: 0, shortfallKobo };
}

export function calculateLateFee(baseFeeKobo: Kobo, isLate: boolean): Kobo {
  if (!Number.isSafeInteger(baseFeeKobo) || baseFeeKobo < 0) {
    throw new RangeError("baseFeeKobo must be a non-negative integer");
  }
  return isLate ? baseFeeKobo : 0;
}
