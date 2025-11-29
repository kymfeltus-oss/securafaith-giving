import { NextRequest, NextResponse } from "next/server";
import { getAdminClient } from "../../../lib/supabase";
import { Resend } from "resend";
import { receiptEmailTemplate } from "../../../../emails/receipt";

const resend = new Resend(process.env.RESEND_API_KEY!);

const BASE_URL = process.env.MOOV_BASE_URL!;
const ACCOUNT_ID = process.env.MOOV_ACCOUNT_ID!;
const SECRET = process.env.MOOV_SECRET_KEY!;
const EMAIL_FROM = process.env.EMAIL_FROM!;
const FALLBACK_ORG_ID = process.env.DEFAULT_ORGANIZATION_ID || null;

const FEE_PERCENT = 0.01;
const FEE_FIXED = 0.3;

type MethodType = "card" | "ach";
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

async function moovCharge(
  amount: number,
  paymentMethodId: string,
  method: MethodType
) {
  const payload = {
    amount: { value: toCents(amount), currency: "USD" },
    paymentMethod: { paymentMethodId },
    description: method === "card" ? "Donation (Card)" : "Donation (ACH)",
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
  if (!res.ok) throw new Error(json.message || "Moov payment failed");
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

export async function POST(req: NextRequest) {
  try {
    const {
      organizationId,
      fundId,
      amount,
      donorName,
      donorEmail,
      method,
      paymentMethodId,
      makeRecurring,
      interval,
      draftRule,
    } = (await req.json()) as {
      organizationId?: string;
      fundId: string;
      amount: number;
      donorName?: string;
      donorEmail?: string;
      method: MethodType;
      paymentMethodId: string;
      makeRecurring?: boolean;
      interval?: IntervalType;
      draftRule?: DraftRuleType;
    };

    const orgId = organizationId || FALLBACK_ORG_ID;
    if (!orgId) {
      return NextResponse.json(
        { error: "Missing organizationId" },
        { status: 400 }
      );
    }

    if (!fundId || !amount || !method || !paymentMethodId) {
      return NextResponse.json(
        { error: "Missing fields" },
        { status: 400 }
      );
    }

    const supabase = getAdminClient();

    // 1️⃣ Charge via Moov
    const charge = await moovCharge(amount, paymentMethodId, method);

    // 2️⃣ Fees
    const feeAmount = round2(amount * FEE_PERCENT + FEE_FIXED);
    const netAmount = round2(amount - feeAmount);

    // 3️⃣ Donor lookup / create under THIS org
    let personId: string | null = null;

    if (donorEmail) {
      const { data: existing } = await supabase
        .from("people")
        .select("id")
        .eq("email", donorEmail)
        .eq("organization_id", orgId)
        .maybeSingle();

      if (existing?.id) {
        personId = existing.id;
      } else {
        const [first, ...rest] = (donorName || "Donor").split(" ");
        const last = rest.join(" ") || null;

        const { data: created } = await supabase
          .from("people")
          .insert({
            organization_id: orgId,
            first_name: first,
            last_name: last,
            email: donorEmail,
            status: "visitor",
          })
          .select("id")
          .single();

        personId = created?.id || null;
      }
    }

    // 4️⃣ Get fund name for receipt
    const { data: fundRow } = await supabase
      .from("funds")
      .select("name")
      .eq("id", fundId)
      .eq("organization_id", orgId)
      .maybeSingle();
    const fundName = fundRow?.name ?? null;

    const donatedAt = new Date().toISOString().slice(0, 10);

    // 5️⃣ Insert donation
    const { data: inserted, error: insertErr } = await supabase
      .from("donations")
      .insert({
        organization_id: orgId,
        person_id: personId,
        fund_id: fundId,
        amount,
        method,
        donated_at: donatedAt,
        platform_fee_amount: feeAmount,
        net_amount: netAmount,
        notes: `Moov payment ID: ${charge.paymentId}`,
      })
      .select("id")
      .single();

    if (insertErr || !inserted?.id) {
      return NextResponse.json(
        { error: "Failed to store donation" },
        { status: 500 }
      );
    }

    const donationId = inserted.id;

    // 6️⃣ Platform fees
    await supabase.from("platform_fees").insert({
      donation_id: donationId,
      organization_id: orgId,
      gross_amount: amount,
      fee_amount: feeAmount,
      net_amount: netAmount,
    });

    // 7️⃣ Recurring schedule, if any
    if (makeRecurring && interval && draftRule) {
      const nextDate = computeNextFromDraftRule(
        draftRule,
        interval,
        new Date()
      );

      await supabase.from("recurring_giving").insert({
        organization_id: orgId,
        person_id: personId,
        fund_id: fundId,
        amount,
        interval,
        next_charge_date: nextDate,
        payment_method_id: paymentMethodId,
        draft_rule: draftRule,
      });
    }

    // 8️⃣ Email receipt
    if (donorEmail) {
      await resend.emails.send({
        from: EMAIL_FROM,
        to: donorEmail,
        subject: "Your Donation Receipt",
        html: receiptEmailTemplate({
          name: donorName,
          amount,
          fundName,
          date: donatedAt,
          transactionId: charge.paymentId,
        }),
      });
    }

    return NextResponse.json({
      success: true,
      transactionId: charge.paymentId,
      feeAmount,
      netAmount,
    });
  } catch (err: any) {
    console.error("Donate error:", err);
    return NextResponse.json(
      { error: err.message || "Unexpected error" },
      { status: 500 }
    );
  }
}
