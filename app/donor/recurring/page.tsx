"use client";

import { useRouter, useSearchParams } from "next/navigation";
import { useEffect, useState } from "react";
import { getBrowserClient } from "../../../lib/supabase";

export default function CancelRecurringPage() {
  const supabase = getBrowserClient();
  const router = useRouter();
  const id = useSearchParams().get("id");

  const [status, setStatus] = useState("");

  async function cancel() {
    if (!id) return;

    const { error } = await supabase
      .from("recurring_giving")
      .update({ active: false })
      .eq("id", id);

    if (error) setStatus(error.message);
    else {
      setStatus("Recurring gift has been cancelled.");
      setTimeout(() => router.push("/donor/dashboard"), 1500);
    }
  }

  return (
    <div className="min-h-screen bg-slate-900 text-white flex items-center justify-center p-6">
      <div className="bg-slate-800 p-8 rounded-xl border border-slate-700 max-w-md w-full">
        <h1 className="text-2xl font-bold mb-4">Cancel Auto-Draft</h1>

        <p>Are you sure you want to cancel this recurring gift?</p>

        <button
          onClick={cancel}
          className="w-full mt-6 bg-red-600 hover:bg-red-500 py-2 rounded-lg"
        >
          Yes, Cancel Recurring Gift
        </button>

        {status && <p className="text-center mt-4">{status}</p>}
      </div>
    </div>
  );
}
