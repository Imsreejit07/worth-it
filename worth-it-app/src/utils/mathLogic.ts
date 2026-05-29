/**
 * Core Mathematical Logic for "Worth It?"
 * 
 * Determines: Sweat Factor, Monthly Bleed, Future Regret
 */

export function calculateSweatFactor(price: number, monthlyWage: number): number | null {
  if (monthlyWage <= 0) return null;
  // How many working hours does this item cost?
  // Use monthly wage directly, no work-schedule assumption.
  // Approximate: monthly wage / ~22 working days / ~8 hours = hourly rate
  const hourlyWage = monthlyWage / (22 * 8);
  return Number((price / hourlyWage).toFixed(1));
}

export function calculateWeeklyBleed(price: number, monthlyWage: number): number | null {
  if (monthlyWage <= 0) return null;
  return Number(((price / monthlyWage) * 100).toFixed(1));
}

export function calculateFutureRegret(price: number, years: number = 10, annualReturnRate: number = 0.07): number {
  // Compound interest formula: A = P(1 + r)^t
  const futureValue = price * Math.pow((1 + annualReturnRate), years);
  return Number(futureValue.toFixed(2));
}
