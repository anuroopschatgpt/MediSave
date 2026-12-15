// Money helpers — all amounts stored as integer paise.

export function formatINR(paise: number, opts?: { withDecimals?: boolean }): string {
  const rupees = paise / 100;
  const showDecimals = opts?.withDecimals ?? !Number.isInteger(rupees);
  return new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    minimumFractionDigits: showDecimals ? 2 : 0,
    maximumFractionDigits: showDecimals ? 2 : 0,
  }).format(rupees);
}

export function rupees(n: number): string {
  return new Intl.NumberFormat("en-IN").format(n);
}

export function toPaise(rupees: number): number {
  return Math.round(rupees * 100);
}

export function discountPct(original: number, discounted: number): number {
  if (original <= 0 || discounted >= original) return 0;
  return Math.round(((original - discounted) / original) * 100);
}
