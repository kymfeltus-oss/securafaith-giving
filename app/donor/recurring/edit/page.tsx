"use client";

import { useRouter, useSearchParams } from "next/navigation";
import { useEffect, useState } from "react";
import { getBrowserClient } from "../../../../lib/supabase";

type DraftRule =
  | "monthly_1"
  | "monthly_15"
  | "monthly_1_15"
  | "weekly_SUN"
  | "weekly_FRI";

export default function EditRecurringPage() {
  const supabase = getBrowserClient();
  const router = useRouter();
  const params = useSearchParams();

  const recurringId = params.get("id");

  const [rec, setRec] = useState<any>(null);
  const [funds, setFunds] = useState<any[]>([]);
  const [amount, setAmount] = useState("");
  const [fundId, setFundId] = useState("");
  const [draftRule, setDraftRule] = useState<DraftRule>("monthly_1");

  const [status, setStatus] = useState("");
  const [loading, setLoading] = useState(true);

  // Load recurring gift + funds
  useEffect(() => {
    async function load() {
      const { data: userData } = await supabase.auth.getUser();
      if (!userData.user) return router.push("/donor/login");

      // Load recurring gift
      const { data: recRow } = await supabase
        .from("recurring_giving")
        .select("*")
        .eq("id", recurringId)
        .single();

      setRec(recRow);
      setAmount(recRow.amount.toString());
      setFundId(recRow.fund_id);
      setDraftRule(recRow.draft_rule);

      // load funds
      const { data: fundsList } = await supabase
        .from("funds")
        .select("*")
        .order("name", { ascending: true });

      setFunds(fundsList || []);
      setLoading(false);
    }

    load();
  }, []);

  async function saveChanges() {
    setStatus("Saving...");

    const res = await fetch("/api/recurring-giving", {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        id: recurringId,
        amount: Number(amount),
        fundId,
        draftRule,
      }),
    });

    const json = await res.json();
    if (!json.success) {
      setStatus(json.error || "Update failed.");
      return;
    }

    setStatus("Changes saved!");
    setTimeout(() => router.push("/donor/dashboard"), 1500);
  }

  if (loading) {
    return (
      <div className="min-h-screen bg-slate-900 text-white flex items-center justify-center">
        Loading...
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-slate-900 text-white p-10 max-w-xl mx-auto">
      <h1 className="text-3xl font-bold mb-6">Edit Automatic Draft</h1>

      <div className="bg-slate-800 p-6 rounded-xl border border-slate-700 space-y-4">
        {/* Amount */}
        <div>
          <label className="text-slate-300 text-sm">Amount</label>
          <input
            type="number"
            step="0.01"
            className="w-full bg-slate-900 border border-slate-600 text-white rounded-lg p-2"
            value={amount}
            onChange={(e) => setAmount(e.target.value)}
          />
        </div>

        {/* Fund */}
        <div>
          <label className="text-slate-300 text-sm">Fund</label>
          <select
            value={fundId}
            onChange={(e) => setFundId(e.target.value)}
            className="w-full bg-slate-900 border border-slate-600 rounded-lg p-2 text-white"
          >
            {funds.map((f: any) => (
              <option key={f.id} value={f.id}>
                {f.name}
              </option>
            ))}
          </select>
        </div>

        {/* Draft Rule */}
        <div>
          <label className="text-slate-300 text-sm">Draft Schedule</label>
          <select
            value={draftRule}
            onChange={(e) => setDraftRule(e.target.value as DraftRule)}
            className="w-full bg-slate-900 border border-slate-600 rounded-lg p-2 text-white"
          >
            <option value="monthly_1">1st of each month</option>
            <option value="monthly_15">15th of each month</option>
            <option value="monthly_1_15">1st & 15th of each month</option>
            <option value="weekly_SUN">Every Sunday</option>
            <option value="weekly_FRI">Every Friday</option>
          </select>
        </div>

        <button
          onClick={saveChanges}
          className="w-full bg-indigo-600 hover:bg-indigo-500 py-2 rounded-lg text-white"
        >
          Save Changes
        </button>

        {status && <p className="text-center mt-3">{status}</p>}
      </div>
    </div>
  );
}
