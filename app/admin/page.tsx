"use client";

import { useEffect, useState } from "react";
import { getBrowserClient } from "../../lib/supabase";

import {
  LineChart,
  Line,
  BarChart,
  Bar,
  PieChart,
  Pie,
  Cell,
  XAxis,
  YAxis,
  Tooltip,
  Legend,
  ResponsiveContainer,
} from "recharts";

export default function AdminDashboard() {
  const supabase = getBrowserClient();

  // DATA SETS
  const [donations, setDonations] = useState<any[]>([]);
  const [monthlyTotals, setMonthlyTotals] = useState<any[]>([]);
  const [fundBreakdown, setFundBreakdown] = useState<any[]>([]);
  const [recurringStats, setRecurringStats] = useState<any>(null);
  const [platformFees, setPlatformFees] = useState<any[]>([]);

  const [loading, setLoading] = useState(true);

  useEffect(() => {
    async function load() {
      // 1. Pull donations
      const { data: allDonations } = await supabase
        .from("donations")
        .select("*, funds(name), people(first_name,last_name)")
        .order("donated_at", { ascending: false });

      setDonations(allDonations || []);

      // 2. Monthly totals
      const { data: monthly } = await supabase.rpc("monthly_giving_totals");
      setMonthlyTotals(monthly || []);

      // 3. Fund breakdown
      const { data: fundTotals } = await supabase.rpc("fund_breakdown_totals");
      setFundBreakdown(fundTotals || []);

      // 4. Recurring summary
      const { data: rec } = await supabase.rpc("recurring_summary");
      setRecurringStats(rec || {});

      // 5. Platform fee revenue
      const { data: fees } = await supabase
        .from("platform_fees")
        .select("fee_amount, net_amount, created_at")
        .order("created_at", { ascending: false });

      setPlatformFees(fees || []);

      setLoading(false);
    }

    load();
  }, []);

  if (loading) {
    return (
      <div className="min-h-screen bg-slate-900 text-white flex items-center justify-center">
        Loading Admin Dashboard...
      </div>
    );
  }

  // COLORS for pie chart
  const COLORS = ["#6366F1", "#22D3EE", "#34D399", "#FBBF24", "#FB7185"];

  return (
    <div className="min-h-screen bg-slate-900 text-white p-10">
      <h1 className="text-3xl font-bold mb-8">Admin Dashboard</h1>

      {/* KPI CARDS */}
      <div className="grid grid-cols-1 md:grid-cols-4 gap-6 mb-10">
        {/* Total Giving */}
        <div className="bg-slate-800 p-6 rounded-xl border border-slate-700">
          <h3 className="text-slate-300 text-sm">Total Giving</h3>
          <p className="text-3xl font-bold mt-2">
            $
            {donations
              .reduce((sum, d) => sum + Number(d.amount), 0)
              .toLocaleString()}
          </p>
        </div>

        {/* Fee Revenue */}
        <div className="bg-slate-800 p-6 rounded-xl border border-slate-700">
          <h3 className="text-slate-300 text-sm">Platform Fee Revenue</h3>
          <p className="text-3xl font-bold mt-2">
            $
            {platformFees
              .reduce((sum, f) => sum + Number(f.fee_amount), 0)
              .toLocaleString()}
          </p>
        </div>

        {/* Recurring Count */}
        <div className="bg-slate-800 p-6 rounded-xl border border-slate-700">
          <h3 className="text-slate-300 text-sm">Recurring Donors</h3>
          <p className="text-3xl font-bold mt-2">
            {recurringStats?.active_count ?? 0}
          </p>
        </div>

        {/* Monthly Average */}
        <div className="bg-slate-800 p-6 rounded-xl border border-slate-700">
          <h3 className="text-slate-300 text-sm">Avg Monthly Giving</h3>
          <p className="text-3xl font-bold mt-2">
            $
            {(
              (monthlyTotals.reduce(
                (sum, m) => sum + Number(m.total_amount),
                0
              ) /
                (monthlyTotals.length || 1)) ?? 0
            ).toLocaleString()}
          </p>
        </div>
      </div>

      {/* MONTHLY LINE CHART */}
      <div className="bg-slate-800 p-6 mb-10 rounded-xl border border-slate-700">
        <h2 className="text-xl font-bold mb-4">Monthly Giving Trend</h2>
        <div className="w-full h-64">
          <ResponsiveContainer width="100%" height="100%">
            <LineChart data={monthlyTotals}>
              <XAxis dataKey="month" stroke="#ccc" />
              <YAxis stroke="#ccc" />
              <Tooltip />
              <Legend />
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

      {/* FUND BREAKDOWN PIE */}
      <div className="bg-slate-800 p-6 mb-10 rounded-xl border border-slate-700">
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
                fill="#6366F1"
                label
              >
                {fundBreakdown.map((_, idx) => (
                  <Cell key={`cell-${idx}`} fill={COLORS[idx % COLORS.length]} />
                ))}
              </Pie>
              <Tooltip />
            </PieChart>
          </ResponsiveContainer>
        </div>
      </div>

      {/* PLATFORM FEE REVENUE BAR CHART */}
      <div className="bg-slate-800 p-6 mb-10 rounded-xl border border-slate-700">
        <h2 className="text-xl font-bold mb-4">Platform Fee Revenue</h2>
        <div className="w-full h-72">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={platformFees.slice(0, 10)}>
              <XAxis dataKey="created_at" stroke="#ccc" />
              <YAxis stroke="#ccc" />
              <Tooltip />
              <Bar dataKey="fee_amount" fill="#34D399" />
            </BarChart>
          </ResponsiveContainer>
        </div>
      </div>

      {/* TABLE OF LATEST DONATIONS */}
      <div className="bg-slate-800 p-6 rounded-xl border border-slate-700">
        <h2 className="text-xl font-bold mb-4">Recent Donations</h2>

        <table className="w-full text-left">
          <thead>
            <tr className="border-b border-slate-700 text-slate-300">
              <th className="py-2">Donor</th>
              <th className="py-2">Fund</th>
              <th className="py-2">Amount</th>
              <th className="py-2">Date</th>
              <th className="py-2">Method</th>
            </tr>
          </thead>

          <tbody>
            {donations.slice(0, 15).map((d) => (
              <tr
                key={d.id}
                className="border-b border-slate-800 hover:bg-slate-700"
              >
                <td className="py-2">
                  {d.people
                    ? `${d.people.first_name} ${d.people.last_name}`
                    : "Anonymous"}
                </td>
                <td className="py-2">{d.funds?.name}</td>
                <td className="py-2">${Number(d.amount).toFixed(2)}</td>
                <td className="py-2">
                  {new Date(d.donated_at).toLocaleDateString()}
                </td>
                <td className="py-2">{d.method}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
