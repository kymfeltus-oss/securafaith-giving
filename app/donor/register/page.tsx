"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { getBrowserClient } from "../../../lib/supabase";

export default function DonorRegisterPage() {
  const supabase = getBrowserClient();
  const router = useRouter();

  const [email, setEmail] = useState("");
  const [name, setName] = useState("");
  const [password, setPassword] = useState("");

  const [status, setStatus] = useState<string | null>(null);

  async function handleSubmit(e: any) {
    e.preventDefault();
    setStatus(null);

    const { data, error } = await supabase.auth.signUp({
      email,
      password,
    });

    if (error) {
      return setStatus(error.message);
    }

    // create donor record in ERP "people" table
    const [first, ...rest] = name.split(" ");
    const last = rest.join(" ");

    await supabase.rpc("create_donor_record", {
      donor_email: email,
      donor_first: first || "Donor",
      donor_last: last || null,
    });

    setStatus("Account created! Redirecting...");
    setTimeout(() => router.push("/donor/login"), 1500);
  }

  return (
    <div className="min-h-screen bg-slate-900 flex items-center justify-center px-4">
      <div className="bg-slate-800 p-8 rounded-xl border border-slate-700 w-full max-w-md">
        <h1 className="text-2xl font-bold text-white text-center mb-6">
          Donor Registration
        </h1>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="text-slate-300 text-sm">Full Name</label>
            <input
              required
              className="w-full bg-slate-900 border border-slate-600 rounded-lg p-2 text-white"
              onChange={(e) => setName(e.target.value)}
            />
          </div>

          <div>
            <label className="text-slate-300 text-sm">Email</label>
            <input
              type="email"
              required
              className="w-full bg-slate-900 border border-slate-600 rounded-lg p-2 text-white"
              onChange={(e) => setEmail(e.target.value)}
            />
          </div>

          <div>
            <label className="text-slate-300 text-sm">Password</label>
            <input
              type="password"
              required
              className="w-full bg-slate-900 border border-slate-600 rounded-lg p-2 text-white"
              onChange={(e) => setPassword(e.target.value)}
            />
          </div>

          {status && <p className="text-center text-sm text-white">{status}</p>}

          <button className="w-full bg-indigo-600 hover:bg-indigo-500 rounded-lg p-2 text-white">
            Create Account
          </button>
        </form>
      </div>
    </div>
  );
}
