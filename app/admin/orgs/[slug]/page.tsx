"use client";

import { useEffect, useState } from "react";
import { getBrowserClient } from "../../../../lib/supabase";
import { useParams } from "next/navigation";

import {
  LineChart,
  Line,
  PieChart,
  Pie,
  Cell,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";

export default function ChurchDashboard() {
  const supabase = getBrowserClient();
  const params = useParams();
  const slug = params.slug as string;

  const [org, setOrg] = useState<any>(null);
  const [donations, setDonations] = useState<any[]>([]);
  const [monthly, setMonthly] = useState<any[]>([]);
  const [fundBreakdown, setFundBreakdown] = useState<any[]>([]);
  const [recurring, setRecurring] = useState(0);
  const [donors, setDonors] = useState<any[]>([]);

  useEffect(() => {
    async function load() {
      // Load organization
      const { data: orgRow } = await supabase
        .from("organizations")
        .select("id, name, slug")
        .eq("slug", slug)
        .maybeSingle();

      if (!orgRow) return;
      setOrg(orgRow);
      const orgId = orgRow.id;

      // Load donations with donor data
      const { data: dons } = await supabase
        .from("donations")
        .select("*, people(first_name,last_name,email), funds(name)")
        .eq("organization_id", orgId)
        .order("donated_at", { ascending: false });

      setDonations(dons || []);

      // Extract unique donors for PDF buttons
      const donorMap: Record<string, any> = {};
      dons?.forEach((d: any) => {
        if (d.people?.email && !donorMap[d.people.email]) {
          donorMap[d.people.email] = d.people;
        }
      });
      setDonors(Object.values(donorMap));

      // Monthly totals
      const { data: mont } = await supabase.rpc(
        "monthly_giving_for_org",
        { oid: orgId }
      );
      setMonthly(mont || []);

      // Fund breakdown
      const { data: fb } = await supabase.rpc(
        "fund_breakdown_for_org",
        { oid: orgId }
      );
      setFundBreakdown(fb || []);

      // Recurring count
      const { data: rec } = await supabase.rpc(
        "recurring_count_for_org",
        { oid: orgId }
      );
      setRecurring(rec?.count || 0);
    }

    load();
  }, [slug]);

  if (!org) {
    return (
      <div className="min-h-screen bg-slate-900 text-white flex items-center justify-center">
        Loading church...
      </div>
    );
  }

  const currentYear = new Date().getFullYear();
  const colors = ["#6366F1", "#14B8A6", "#F59E0B", "#EF4444"];

  return (
    <div className="min-h-screen bg-slate-900 text-white p-10">
      <h1 className="text-3xl font-bold mb-2">{org.name} Admin</h1>
      <p className="text-slate-400 mb-10">Organization slug: {org.slug}</p>

      {/* SUMMARY CARDS */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-6 mb-12">
        <div className="bg-slate-800 p-6 rounded-xl border border-slate-700">
          <p className="text-slate-400 text-sm">Total Giving</p>
          <p className="text-3xl font-bold mt-2">
            ${donations
              .reduce((s, d) => s + Number(d.amount), 0)
              .toLocaleString()}
          </p>
        </div>

        <div className="bg-slate-800 p-6 rounded-xl border border-slate-700">
          <p className="text-slate-400 text-sm">Total Donations</p>
          <p className="text-3xl font-bold mt-2">{donations.length}</p>
        </div>

        <div className="bg-slate-800 p-6 rounded-xl border border-slate-700">
          <p className="text-slate-400 text-sm">Recurring Donors</p>
          <p className="text-3xl font-bold mt-2">{recurring}</p>
        </div>
      </div>

      {/* MONTHLY LINE GRAPH */}
      <div className="bg-slate-800 p-6 rounded-xl border border-slate-700 mb-12">
        <h2 className="text-xl font-bold mb-4">Monthly Giving</h2>
        <div className="w-full h-64">
          <ResponsiveContainer width="100%" height="100%">
            <LineChart data={monthly}>
              <XAxis dataKey="month" stroke="#ccc" />
              <YAxis stroke="#ccc" />
              <Tooltip />
              <Line
                type="monotone"
                dataKey="total_amount"
                stroke="#6366F1"
                strokeWidth={3}
              />
            </LineChart>
          </ResponsiveContainer>
        </div>
      </div>

      {/* FUND PIE CHART */}
      <div className="bg-slate-800 p-6 rounded-xl border border-slate-700 mb-12">
        <h2 className="text-xl font-bold mb-4">Fund Breakdown</h2>
        <div className="w-full h-72">
          <ResponsiveContainer width="100%" height="100%">
            <PieChart>
              <Pie
                data={fundBreakdown}
                dataKey="total_amount"
                nameKey="fund_name"
                cx="50%"
                cy="50%"
                outerRadius={100}
                label
              >
                {fundBreakdown.map((_, i) => (
                  <Cell key={i} fill={colors[i % colors.length]} />
                ))}
              </Pie>
              <Tooltip />
            </PieChart>
          </ResponsiveContainer>
        </div>
      </div>

      {/* DONOR PDF STATEMENTS */}
      <div className="bg-slate-800 p-6 rounded-xl border border-slate-700 mb-12">
        <h2 className="text-xl font-bold mb-4">Generate Annual PDF Statements</h2>

        {donors.length === 0 ? (
          <p className="text-slate-400">No donors found.</p>
        ) : (
          <table className="w-full text-left">
            <thead>
              <tr className="border-b border-slate-700 text-slate-400">
                <th className="py-2">Donor</th>
                <th className="py-2">Email</th>
                <th className="py-2">PDF</th>
              </tr>
            </thead>

            <tbody>
              {donors.map((d: any) => (
                <tr key={d.id} className="border-b border-slate-800">
                  <td className="py-2">
                    {d.first_name} {d.last_name}
                  </td>
                  <td className="py-2">{d.email}</td>
                  <td className="py-2">
                    <a
                      href={`/api/statements/annual?year=${currentYear}&personId=${d.id}`}
                      target="_blank"
                      className="text-indigo-400 hover:underline"
                    >
                      Download PDF
                    </a>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>

      {/* RECENT DONATIONS */}
      <div className="bg-slate-800 p-6 rounded-xl border border-slate-700">
        <h2 className="text-xl font-bold mb-4">Recent Donations</h2>

        <table className="w-full text-left">
          <thead>
            <tr className="border-b border-slate-700 text-slate-400">
              <th className="py-2">Amount</th>
              <th className="py-2">Donor</th>
              <th className="py-2">Fund</th>
              <th className="py-2">Date</th>
              <th className="py-2">PDF</th>
            </tr>
          </thead>

          <tbody>
            {donations.slice(0, 20).map((d) => (
              <tr key={d.id} className="border-b border-slate-800">
                <td className="py-2">${Number(d.amount).toFixed(2)}</td>
                <td className="py-2">
                  {d.people
                    ? `${d.people.first_name} ${d.people.last_name}`
                    : "Anonymous"}
                </td>
                <td className="py-2">{d.funds?.name}</td>
                <td className="py-2">
                  {new Date(d.donated_at).toLocaleDateString()}
                </td>
                <td className="py-2">
                  {d.people?.id && (
                    <a
                      href={`/api/statements/annual?year=${currentYear}&personId=${d.people.id}`}
                      target="_blank"
                      className="text-indigo-400 hover:underline"
                    >
                      PDF
                    </a>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

    </div>
  );
}
