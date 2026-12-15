import { createRandomToken } from "@/lib/crypto";

const CROCKFORD = "0123456789ABCDEFGHJKMNPQRSTVWXYZ"; // no I, L, O, U — avoids misreads

function block(len: number): string {
  const bytes = createRandomToken(len);
  let out = "";
  for (let i = 0; i < len; i++) out += CROCKFORD[bytes[i] % CROCKFORD.length];
  return out;
}

/** Unique, non-guessable voucher code e.g. MS-7K2Q-9VXT */
export function voucherCode(): string {
  return `MS-${block(4)}-${block(4)}`;
}

/** Booking reference e.g. MSB-260911-7K2Q9V */
export function bookingReference(): string {
  const d = new Date();
  const ymd = `${String(d.getFullYear()).slice(2)}${String(d.getMonth() + 1).padStart(2, "0")}${String(d.getDate()).padStart(2, "0")}`;
  return `MSB-${ymd}-${block(6)}`;
}

/** Payout reference e.g. MSP-000482 */
export function payoutReference(): string {
  return `MSP-${block(6)}`;
}

/** Support ticket no e.g. MST-000482 */
export function ticketNumber(): string {
  return `MST-${block(6)}`;
}

/** Gateway order id (sandbox stand-in for real gateway order ids) */
export function gatewayOrderId(): string {
  return `order_${block(14).toLowerCase()}`;
}

export function gatewayPaymentId(): string {
  return `pay_${block(14).toLowerCase()}`;
}

export function refundId(): string {
  return `rfnd_${block(14).toLowerCase()}`;
}
