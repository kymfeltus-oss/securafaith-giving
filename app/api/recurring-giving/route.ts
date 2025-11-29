import { NextRequest, NextResponse } from "next/server";
import { getAdminClient } from "../../../lib/supabase";

type DraftRule =
  | "monthly_1"
  | "monthly_15"
  | "monthly_1_15"
  | "weekly_SUN"
  | "weekly_FRI";

export async function PUT(req: NextRequest) {
  try {
    const supabase = getAdminClient();
    const body = await req.json();

    const { id, amount, fundId, draftRule } = body;

    if (!id || !amount || !fundId || !draftRule) {
      return NextResponse.json(
        { error: "Missing required fields" },
        { status: 400 }
      );
    }

    const { error } = await supabase
      .from("recurring_giving")
      .update({
        amount,
        fund_id: fundId,
        draft_rule: draftRule,
      })
      .eq("id", id);

    if (error) {
      return NextResponse.json(
        { error: error.message },
        { status: 500 }
      );
    }

    return NextResponse.json({ success: true });
  } catch (err: any) {
    return NextResponse.json(
      { error: err.message },
      { status: 500 }
    );
  }
}
