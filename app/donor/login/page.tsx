"use client";

import { useState, useEffect } from "react";
import { useRouter } from "next/navigation";
import { getBrowserClient } from "../../../lib/supabase";

export default function DonorLoginPage() {
  const supabase = getBrowserClient();
  const router = useRouter();

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [status, setStatus] = useState<string | null>(null);

  useEffect(() => {
    supabase.auth.getUser().then(({ data }) => {
      if (data.user) router.push("/donor/dashboard");
    });
  }, []);

  async function handleLogin(e: any) {
    e.preventDefault();
    setStatus(null);

    const { error } = await supabase.auth.signInWithPassword({
      email,
      password,
    });

    if (error) return setStatus(error.message);

    router.push("/donor/dashboard");
  }

  return (
    <div className="min-h-screen bg-slate-900 flex items-center justify-center px-4">
      <div className="w-full max-w-md bg-slate-800 p-8 rounded-xl border border-slate-700">
        <h1 className="text-2xl font-bold text-white text-center mb-6">
          Donor Login
        </h1>

        <form onSubmit={handleLogin} className="space-y-4">
          <div>
            <label className="text-slate-300">Email</label>
            <input
              className="w-full bg-slate-900 border border-slate-600 text-white rounded-lg p-2"
              onChange={(e) => setEmail(e.target.value)}
            />
          </div>

          <div>
            <label className="text-slate-300">Password</label>
            <input
              type="password"
              className="w-full bg-slate-900 border border-slate-600 text-white rounded-lg p-2"
              onChange={(e) => setPassword(e.target.value)}
            />
          </div>

          {status && <p className="text-white text-sm text-center">{status}</p>}

          <button className="w-full bg-indigo-600 rounded-lg p-2 text-white">
            Login
          </button>
        </form>
      </div>
    </div>
  );
}
