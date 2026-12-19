export type Kobo = number;

export const MIN_CONTRIBUTION_KOBO = 50_000;
export const MAX_CONTRIBUTION_KOBO = 50_000_000;
export const MIN_GROUP_SIZE = 3;
export const MAX_GROUP_SIZE = 30;

function assertSafeNonNegativeInteger(value: number, field: string): void {
  if (!Number.isSafeInteger(value) || value < 0) {
    throw new RangeError(`${field} must be a non-negative safe integer`);
  }
}

export function nairaToKobo(naira: number): Kobo {
  if (!Number.isFinite(naira) || naira < 0) {
    throw new RangeError("naira must be a non-negative finite number");
  }
  const match = /^(\d+)(?:\.(\d{1,2}))?$/.exec(String(naira));
  if (!match) throw new RangeError("naira must have no more than two decimal places");
  const whole = Number(match[1]);
  const fraction = Number((match[2] ?? "").padEnd(2, "0"));
  const result = whole * 100 + fraction;
  if (!Number.isSafeInteger(result)) throw new RangeError("amount exceeds safe integer range");
  return result;
}

export function formatNaira(amountKobo: Kobo): string {
  assertSafeNonNegativeInteger(amountKobo, "amountKobo");
  const naira = Math.floor(amountKobo / 100);
  const kobo = amountKobo % 100;
  return kobo === 0
    ? `₦${naira.toLocaleString("en-NG")}`
    : `₦${naira.toLocaleString("en-NG")}.${String(kobo).padStart(2, "0")}`;
}

export function calculatePot(contributionKobo: Kobo, memberCount: number): Kobo {
  assertSafeNonNegativeInteger(contributionKobo, "contributionKobo");
  if (!Number.isSafeInteger(memberCount) || memberCount < MIN_GROUP_SIZE || memberCount > MAX_GROUP_SIZE) {
    throw new RangeError(`memberCount must be between ${MIN_GROUP_SIZE} and ${MAX_GROUP_SIZE}`);
  }
  const pot = contributionKobo * memberCount;
  if (!Number.isSafeInteger(pot)) throw new RangeError("pot exceeds safe integer range");
  return pot;
}

export function calculatePayout(potKobo: Kobo, platformFeeKobo: Kobo): Kobo {
  assertSafeNonNegativeInteger(potKobo, "potKobo");
  assertSafeNonNegativeInteger(platformFeeKobo, "platformFeeKobo");
  if (platformFeeKobo > potKobo) throw new RangeError("platform fee cannot exceed the pot");
  return potKobo - platformFeeKobo;
}
