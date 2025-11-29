"use client";

import { useEffect, useState } from "react";
import { getBrowserClient } from "../../../lib/supabase";
import { useRouter } from "next/navigation";

export default function DonorProfilePage() {
  const supabase = getBrowserClient();
  const router = useRouter();

  const [donor, setDonor] = useState<any>(null);
  const [status, setStatus] = useState("");

  useEffect(() => {
    async function load() {
      const { data: userData } = await supabase.auth.getUser();
      if (!userData.user) return router.push("/donor/login");

      const email = userData.user.email;

      const { data: donorRow } = await supabase
        .from("people")
        .select("*")
        .eq("email", email)
        .maybeSingle();

      setDonor(donorRow);
    }
    load();
  }, []);

  async function save() {
    const { error } = await supabase
      .from("people")
      .update({
        first_name: donor.first_name,
        last_name: donor.last_name,
        phone: donor.phone,
      })
      .eq("id", donor.id);

    setStatus(error ? error.message : "Saved successfully!");
  }

  if (!donor)
    return (
      <div className="min-h-screen bg-slate-900 text-white flex items-center justify-center">
        Loading...
      </div>
    );

  return (
    <div className="min-h-screen bg-slate-900 text-white p-10 max-w-xl mx-auto">
      <h1 className="text-3xl font-bold mb-6">Your Profile</h1>

      <div className="bg-slate-800 p-6 rounded-xl border border-slate-700 space-y-4">
        <div>
          <label className="text-slate-300">First Name</label>
          <input
            value={donor.first_name || ""}
            onChange={(e) =>
              setDonor({ ...donor, first_name: e.target.value })
            }
            className="w-full bg-slate-900 border border-slate-600 rounded-lg p-2 text-white"
          />
        </div>

        <div>
          <label className="text-slate-300">Last Name</label>
          <input
            value={donor.last_name || ""}
            onChange={(e) =>
              setDonor({ ...donor, last_name: e.target.value })
            }
            className="w-full bg-slate-900 border border-slate-600 rounded-lg p-2 text-white"
          />
        </div>

        <div>
          <label className="text-slate-300">Phone</label>
          <input
            value={donor.phone || ""}
            onChange={(e) =>
              setDonor({ ...donor, phone: e.target.value })
            }
            className="w-full bg-slate-900 border border-slate-600 rounded-lg p-2 text-white"
          />
        </div>

        <button
          onClick={save}
          className="w-full bg-indigo-600 hover:bg-indigo-500 py-2 rounded-lg text-white"
        >
          Save Changes
        </button>

        {status && <p className="text-center mt-2">{status}</p>}
      </div>
    </div>
  );
}
