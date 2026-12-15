import { runDueScheduledAutomations } from "@/lib/automations";
import { ok, handleError } from "@/lib/api";

// GET /api/cron — scheduled automation runner (voucher expiry reminders, payout reminders,
// expiring vouchers & stale pending-payment bookings). Idempotent; safe to call repeatedly.
// In production, schedule this via a FlexiFunnels automation / external cron pinging this URL hourly.
export async function GET() {
  try {
    const result = await runDueScheduledAutomations();
    return ok({ success: true, ranAt: new Date().toISOString(), ...result });
  } catch (err) {
    return handleError(err);
  }
}
