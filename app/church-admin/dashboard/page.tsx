"use client";

import { useEffect, useState } from "react";
import { getBrowserClient } from "../../../lib/supabase";
import { useRouter } from "next/navigation";

export default function ChurchAdminDashboard() {
  const supabase = getBrowserClient();
  const router = useRouter();

  const [org, setOrg] = useState<any>(null);
  const [donations, setDonations] = useState<any[]>([]);
  const [status, setStatus] = useState("");

  useEffect(() => {
    async function load() {
      const { data: userData } = await supabase.auth.getUser();
      if (!userData.user) return router.push("/church-admin/login");

      const uid = userData.user.id;

      // find org via user_profiles
      const { data: profile } = await supabase
        .from("user_profiles")
        .select("organization_id, role")
        .eq("id", uid)
        .maybeSingle();

      if (!profile?.organization_id) {
        setStatus("No organization is linked to this user.");
        return;
      }

      const { data: orgRow } = await supabase
        .from("organizations")
        .select("*")
        .eq("id", profile.organization_id)
        .maybeSingle();

      setOrg(orgRow);

      const { data: dons } = await supabase
        .from("donations")
        .select("*, funds(name)")
        .eq("organization_id", profile.organization_id)
        .order("donated_at", { ascending: false });

      setDonations(dons || []);
    }
    load();
  }, []);

  if (!org)
    return (
      <div className="min-h-screen bg-slate-900 text-white flex items-center justify-center">
        {status || "Loading..."}
      </div>
    );

  return (
    <div className="min-h-screen bg-slate-900 text-white p-10">
      <h1 className="text-3xl font-bold mb-4">
        {org.name} – Church Admin
      </h1>

      <div className="mb-6 flex gap-4">
        <a
          href="/church-admin/funds"
          className="bg-slate-700 px-4 py-2 rounded-lg"
        >
          Manage Funds
        </a>
        <a
          href="/church-admin/recurring"
          className="bg-slate-700 px-4 py-2 rounded-lg"
        >
          Manage Recurring
        </a>
      </div>

      <div className="bg-slate-800 p-6 rounded-xl border border-slate-700">
        <h2 className="text-xl font-bold mb-4">Recent Donations</h2>

        <table className="w-full text-left">
          <thead>
            <tr className="border-b border-slate-700 text-slate-400">
              <th className="py-2">Amount</th>
              <th className="py-2">Fund</th>
              <th className="py-2">Date</th>
            </tr>
          </thead>
          <tbody>
            {donations.slice(0, 20).map((d) => (
              <tr key={d.id} className="border-b border-slate-800">
                <td className="py-2">${Number(d.amount).toFixed(2)}</td>
                <td className="py-2">{d.funds?.name}</td>
                <td className="py-2">
                  {new Date(d.donated_at).toLocaleDateString()}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
