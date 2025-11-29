"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { getBrowserClient } from "../../../lib/supabase";

export default function DonorDashboard() {
  const supabase = getBrowserClient();
  const router = useRouter();

  const [donor, setDonor] = useState<any>(null);
  const [donations, setDonations] = useState<any[]>([]);
  const [recurring, setRecurring] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    async function load() {
      // Check supabase auth
      const { data: userData } = await supabase.auth.getUser();
      if (!userData.user) return router.push("/donor/login");

      const email = userData.user.email;

      // 1. Load donor from ERP (people table)
      const { data: donorRow } = await supabase
        .from("people")
        .select("id, first_name, last_name, email")
        .eq("email", email)
        .maybeSingle();

      if (!donorRow) {
        setLoading(false);
        return;
      }

      setDonor(donorRow);

      // 2. Load donations
      const { data: dons } = await supabase
        .from("donations")
        .select("*, funds(name)")
        .eq("person_id", donorRow.id)
        .order("donated_at", { ascending: false });

      setDonations(dons || []);

      // 3. Load recurring gifts
      const { data: rec } = await supabase
        .from("recurring_giving")
        .select("*")
        .eq("person_id", donorRow.id)
        .eq("active", true)
        .order("next_charge_date", { ascending: true });

      setRecurring(rec || []);

      setLoading(false);
    }

    load();
  }, []);

  if (loading) {
    return (
      <div className="min-h-screen bg-slate-900 text-white flex items-center justify-center">
        Loading...
      </div>
    );
  }

  if (!donor) {
    return (
      <div className="min-h-screen bg-slate-900 text-white flex items-center justify-center">
        Unable to load donor profile.
      </div>
    );
  }

  const currentYear = new Date().getFullYear();

  return (
    <div className="min-h-screen bg-slate-900 text-white p-10">

      {/* Header */}
      <h1 className="text-3xl font-bold mb-2">
        Welcome, {donor.first_name}
      </h1>
      <p className="text-slate-400 mb-8">{donor.email}</p>

      {/* Profile + PDF Button */}
      <div className="flex items-center gap-4 mb-8">
        <a
          href="/donor/profile"
          className="bg-slate-700 px-4 py-2 rounded-lg hover:bg-slate-600"
        >
          Edit Profile
        </a>

        <a
          href={`/api/statements/annual?year=${currentYear}&personId=${donor.id}`}
          target="_blank"
          className="bg-indigo-600 px-4 py-2 rounded-lg hover:bg-indigo-500"
        >
          Download {currentYear} PDF Statement
        </a>
      </div>

      {/* Donation History */}
      <div className="bg-slate-800 p-6 rounded-xl border border-slate-700 mb-10">
        <div className="flex justify-between items-center mb-4">
          <h2 className="text-xl font-bold">Your Donations</h2>
        </div>

        {donations.length === 0 ? (
          <p className="text-slate-300">You have no recorded donations.</p>
        ) : (
          <table className="w-full text-left">
            <thead>
              <tr className="border-b border-slate-700 text-slate-400">
                <th classN
