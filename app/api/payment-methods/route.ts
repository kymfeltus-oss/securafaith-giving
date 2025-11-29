import { NextRequest, NextResponse } from "next/server";
import { getAdminClient } from "../../../lib/supabase";

/* ============================
   GET: Fetch donor payment methods
============================ */
export async function GET(req: NextRequest) {
  const supabase = getAdminClient();
  const personId = req.nextUrl.searchParams.get("personId");

  if (!personId) {
    return NextResponse.json(
      { error: "Missing personId" },
      { status: 400 }
    );
  }

  const { data, error } = await supabase
    .from("donor_payment_methods")
    .select("*")
    .eq("person_id", personId)
    .order("created_at", { ascending: false });

  if (error) {
    return NextResponse.json(
      { error: error.message },
      { status: 500 }
    );
  }

  return NextResponse.json({ paymentMethods: data });
}

/* ============================
   POST: Save new payment method (card or ach)
============================ */
export async function POST(req: NextRequest) {
  const supabase = getAdminClient();
  const body = await req.json();

  const {
    personId,
    moovPaymentMethodId,
    brand,
    last4,
    method_type, // "card" or "ach"
    bank_name,
    account_type
  } = body;

  if (!personId || !moovPaymentMethodId) {
    return NextResponse.json(
      { error: "Missing required fields" },
      { status: 400 }
    );
  }

  const { data, error } = await supabase
    .from("donor_payment_methods")
    .insert({
      person_id: personId,
      moov_payment_method_id: moovPaymentMethodId,
      brand,
      last4,
      method_type,
      bank_name,
      account_type,
    })
    .select("*")
    .single();

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  return NextResponse.json({
    success: true,
    paymentMethod: data,
  });
}

/* ============================
   PUT: Set default method + update recurring gifts
============================ */
export async function PUT(req: NextRequest) {
  const supabase = getAdminClient();
  const body = await req.json();

  const { personId, methodId } = body;

  if (!personId || !methodId) {
    return NextResponse.json(
      { error: "Missing personId or methodId" },
      { status: 400 }
    );
  }

  // 1️⃣ Clear previous defaults
  await supabase
    .from("donor_payment_methods")
    .update({ is_default: false })
    .eq("person_id", personId);

  // 2️⃣ Set the new default
  const { error: defErr } = await supabase
    .from("donor_payment_methods")
    .update({ is_default: true })
    .eq("id", methodId);

  if (defErr) {
    return NextResponse.json(
      { error: defErr.message },
      { status: 500 }
    );
  }

  // 3️⃣ Get paymentMethodId
  const { data: methodRow } = await supabase
    .from("donor_payment_methods")
    .select("moov_payment_method_id")
    .eq("id", methodId)
    .single();

  // 4️⃣ Update recurring gifts
  await supabase
    .from("recurring_giving")
    .update({ payment_method_id: methodRow.moov_payment_method_id })
    .eq("person_id", personId)
    .eq("active", true);

  return NextResponse.json({ success: true });
}
