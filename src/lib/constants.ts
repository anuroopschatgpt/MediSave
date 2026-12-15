// Shared status constants & label maps (SQLite has no enums — keep values in sync with prisma/schema.prisma)

export const ROLES = { CUSTOMER: "CUSTOMER", AGENCY: "AGENCY", ADMIN: "ADMIN" } as const;
export type Role = (typeof ROLES)[keyof typeof ROLES];

export const PAY_ROUTES = { ONLINE: "ONLINE", PAY_AT_AGENCY: "PAY_AT_AGENCY" } as const;
export type PayRoute = (typeof PAY_ROUTES)[keyof typeof PAY_ROUTES];

/** Anchor-offer title created per agency for the walk-in bill-discount flow. */
export const WALKIN_OFFER_TITLE = "Walk-in Bill Discount";
/** Walk-in discount vouchers are valid for 30 days (both payment paths). */
export const WALKIN_VOUCHER_DAYS = 30;

export const BOOKING_STATUS = {
  PENDING_PAYMENT: "PENDING_PAYMENT",
  CONFIRMED: "CONFIRMED",
  RESERVED: "RESERVED",
  REDEEMED: "REDEEMED",
  COMPLETED: "COMPLETED",
  CANCELLED: "CANCELLED",
  NO_SHOW: "NO_SHOW",
  EXPIRED: "EXPIRED",
} as const;

export const PAYMENT_STATUS = {
  PENDING: "PENDING",
  PAID_ONLINE: "PAID_ONLINE",
  PAY_AT_AGENCY: "PAY_AT_AGENCY",
  REFUND_INITIATED: "REFUND_INITIATED",
  REFUNDED: "REFUNDED",
} as const;

export const AGENCY_STATUS = {
  DRAFT: "DRAFT",
  PENDING: "PENDING",
  APPROVED: "APPROVED",
  CHANGES_REQUESTED: "CHANGES_REQUESTED",
  REJECTED: "REJECTED",
  SUSPENDED: "SUSPENDED",
} as const;

export const OFFER_STATUS = {
  DRAFT: "DRAFT",
  PENDING_REVIEW: "PENDING_REVIEW",
  ACTIVE: "ACTIVE",
  PAUSED: "PAUSED",
  REJECTED: "REJECTED",
} as const;

export const VOUCHER_STATUS = {
  ACTIVE: "ACTIVE",
  REDEEMED: "REDEEMED",
  EXPIRED: "EXPIRED",
  CANCELLED: "CANCELLED",
} as const;

export const PAYMENT_GATEWAYS = { SANDBOX: "SANDBOX", RAZORPAY: "RAZORPAY", FLEXIPAY: "FLEXIPAY" } as const;

export const BOOKING_STATUS_LABEL: Record<string, string> = {
  PENDING_PAYMENT: "Payment pending",
  CONFIRMED: "Confirmed",
  RESERVED: "Reserved",
  REDEEMED: "Redeemed",
  COMPLETED: "Completed",
  CANCELLED: "Cancelled",
  NO_SHOW: "No-show",
  EXPIRED: "Expired",
};

export const PAYMENT_STATUS_LABEL: Record<string, string> = {
  PENDING: "Payment pending",
  PAID_ONLINE: "Paid online",
  PAY_AT_AGENCY: "Pay at agency",
  REFUND_INITIATED: "Refund initiated",
  REFUNDED: "Refunded",
};

export const AGENCY_STATUS_LABEL: Record<string, string> = {
  DRAFT: "Draft",
  PENDING: "Pending approval",
  APPROVED: "Approved",
  CHANGES_REQUESTED: "Changes requested",
  REJECTED: "Rejected",
  SUSPENDED: "Suspended",
};

export const OFFER_STATUS_LABEL: Record<string, string> = {
  DRAFT: "Draft",
  PENDING_REVIEW: "Pending review",
  ACTIVE: "Active",
  PAUSED: "Paused",
  REJECTED: "Rejected",
};

export const AUTOMATION_WORKFLOWS = {
  SIGNUP_WELCOME: "SIGNUP_WELCOME",
  AGENCY_APPLICATION: "AGENCY_APPLICATION",
  AGENCY_STATUS: "AGENCY_STATUS",
  BOOKING_ONLINE: "BOOKING_ONLINE",
  BOOKING_PAY_AT_AGENCY: "BOOKING_PAY_AT_AGENCY",
  VOUCHER_REMINDER: "VOUCHER_REMINDER",
  VOUCHER_REDEEMED: "VOUCHER_REDEEMED",
  BOOKING_CANCELLED: "BOOKING_CANCELLED",
  REFUND: "REFUND",
  PAYOUT_REMINDER: "PAYOUT_REMINDER",
  ABANDONED_CHECKOUT: "ABANDONED_CHECKOUT",
} as const;

// Medical disclaimer shown across the platform (product rule)
export const MEDICAL_DISCLAIMER =
  "MediSave does not provide medical advice or emergency services. For emergencies, contact your local emergency service immediately.";
