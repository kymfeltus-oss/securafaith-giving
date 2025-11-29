import { NextRequest, NextResponse } from "next/server";
import { getAdminClient } from "../../../lib/supabase";
import { Resend } from "resend";
import { receiptEmailTemplate } from "../../../../emails/receipt";

const resend = new Resend(process.env.RESEND_API_KEY!);

const BASE_URL = process.env.MOOV_BASE_URL!;
const ACCOUNT_ID = process.env.MOOV_ACCOUNT_ID!;
const SECRET = process.env.MOOV_SECRET_KEY!;
const EMAIL_FROM = process.env.EMAIL_FROM!;

const FEE_PERCENT = 0.01;
const FEE_FIXED = 0.3;

type IntervalType = "weekly" | "biweekly" | "monthly";
type DraftRuleType =
  | "monthly_1"
  | "monthly_15"
  | "monthly_1_15"
  | "weekly_SUN"
  | "weekly_FRI";

function toCents(amount: number) {
  return Math.round(amount * 100);
}
function round2(n: number) {
  return Math.round(n * 100) / 100;
}

async function moovCharge(amount: number, paymentMethodId: string) {
  const payload = {
    amount: { value: toCents(amount), currency: "USD" },
    paymentMethod: { paymentMethodId },
    description: "Recurring Donation",
  };

  const res = await fetch(`${BASE_URL}/accounts/${ACCOUNT_ID}/payments`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization:
        "Basic " + Buffer.from(SECRET + ":").toString("base64"),
    },
    body: JSON.stringify(payload),
  });

  const json = await res.json();
  if (!res.ok) throw new Error(json.message || "Moov recurring failed");
  return json;
}

function addDays(date: Date, days: number) {
  const d = new Date(date);
  d.setDate(d.getDate() + days);
  return d;
}
function addMonths(date: Date, months: number) {
  const d = new Date(date);
  d.setMonth(d.getMonth() + months);
  return d;
}

function computeNextFromDraftRule(
  draftRule: DraftRuleType | null,
  interval: IntervalType,
  from: Date
): string {
  if (!draftRule) {
    if (interval === "weekly") return addDays(from, 7).toISOString().slice(0, 10);
    if (interval === "biweekly") return addDays(from, 14).toISOString().slice(0, 10);
    return addMonths(from, 1).toISOString().slice(0, 10);
  }

  const d = new Date(from);
  const year = d.getFullYear();
  const month = d.getMonth();
  const day = d.getDate();

  if (draftRule === "monthly_1") {
    const next = new Date(year, month, 1);
    if (next <= d) next.setMonth(next.getMonth() + 1);
    return next.toISOString().slice(0, 10);
  }

  if (draftRule === "monthly_15") {
    const next = new Date(year, month, 15);
    if (next <= d) next.setMonth(next.getMonth() + 1);
    return next.toISOString().slice(0, 10);
  }

  if (draftRule === "monthly_1_15") {
    if (day < 15) {
      const mid = new Date(year, month, 15);
      if (mid > d) return mid.toISOString().slice(0, 10);
    }
    const next = new Date(year, month + 1, 1);
    return next.toISOString().slice(0, 10);
  }

  if (draftRule === "weekly_SUN" || draftRule === "weekly_FRI") {
    const target = draftRule === "weekly_SUN" ? 0 : 5;
    const cur = d.getDay();
    let diff = (target - cur + 7) % 7;
    if (diff === 0) diff = 7;
    return addDays(d, diff).toISOString().slice(0, 10);
  }

  return addMonths(from, 1).toISOString().slice(0, 10);
}

export async function GET(_req: NextRequest) {
  try {
    const supabase = getAdminClient();
    const today = new Date().toISOString().slice(0, 10);

    const { data: recList, error } = await supabase
      .from("recurring_giving")
      .select(
        "id, organization_id, person_id, fund_id, amount, interval, draft_rule, next_charge_date, payment_method_id"
      )
      .eq("active", true)
      .lte("next_charge_date", today);

    if (error) {
      return NextResponse.json(
        { error: error.message },
        { status: 500 }
      );
    }

    if (!recList || recList.length === 0) {
      return NextResponse.json({ success: true, processed: 0 });
    }

    let successCount = 0;
    let failCount = 0;

    for (const rec of recList) {
      try {
        const charge = await moovCharge(rec.amount, rec.payment_method_id);

        const amount = Number(rec.amount);
        const feeAmount = round2(amount * FEE_PERCENT + FEE_FIXED);
        const netAmount = round2(amount - feeAmount);
        const runDate = new Date();
        const donatedAt = runDate.toISOString().slice(0, 10);

        // Insert donation
        const { data: inserted } = await supabase
          .from("donations")
          .insert({
            organization_id: rec.organization_id,
            person_id: rec.person_id,
            fund_id: rec.fund_id,
            amount,
            method: "online",
            donated_at,
            platform_fee_amount: feeAmount,
            net_amount: netAmount,
            notes: `Recurring payment ID: ${charge.paymentId}`,
          })
          .select("id")
          .single();

        if (!inserted?.id) {
          failCount++;
          continue;
        }

        const donationId = inserted.id;

        // Insert platform fee
        await supabase.from("platform_fees").insert({
          donation_id: donationId,
          organization_id: rec.organization_id,
          gross_amount: amount,
          fee_amount: feeAmount,
          net_amount: netAmount,
        });

        // Compute next run
        const next = computeNextFromDraftRule(
          rec.draft_rule as DraftRuleType | null,
          rec.interval as IntervalType,
          runDate
        );

        await supabase
          .from("recurring_giving")
          .update({
            next_charge_date: next,
            last_run_at: runDate.toISOString(),
          })
          .eq("id", rec.id);

        // Email donor
        const { data: donor } = await supabase
          .from("people")
          .select("first_name,last_name,email")
          .eq("id", rec.person_id)
          .maybeSingle();

        if (donor?.email) {
          await resend.emails.send({
            from: EMAIL_FROM,
            to: donor.email,
            subject: "Your Recurring Donation Receipt",
            html: receiptEmailTemplate({
              name: `${donor.first_name} ${donor.last_name}`,
              amount,
              fundName: "",
              date: donatedAt,
              transactionId: charge.paymentId,
            }),
          });
        }

        successCount++;
      } catch (err) {
        console.error("Recurring item failed:", err);
        failCount++;
      }
    }

    return NextResponse.json({
      success: true,
      processed: recList.length,
      successCount,
      failCount,
    });
  } catch (err: any) {
    return NextResponse.json(
      { error: err.message || "Unexpected error" },
      { status: 500 }
    );
  }
}
