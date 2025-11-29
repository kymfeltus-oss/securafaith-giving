"use client";

import { useState, FormEvent } from "react";
import { useRouter } from "next/navigation";
import { getBrowserClient } from "../../../lib/supabase";

export default function ChurchAdminLogin() {
  const supabase = getBrowserClient();
  const router = useRouter();

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [status, setStatus] = useState<string | null>(null);

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setStatus(null);

    const { error } = await supabase.auth.signInWithPassword({
      email,
      password,
    });

    if (error) {
      setStatus(error.message);
      return;
    }

    router.push("/church-admin/dashboard");
  }

  return (
    <div className="min-h-screen bg-slate-900 text-white flex items-center justify-center">
      <form
        onSubmit={handleSubmit}
        className="bg-slate-800 p-8 rounded-xl border border-slate-700 w-full max-w-md space-y-4"
      >
        <h1 className="text-2xl font-bold text-center">Church Admin Login</h1>

        <div>
          <label className="text-sm text-slate-300">Email</label>
          <input
            className="w-full bg-slate-900 border border-slate-600 rounded-lg p-2 text-white"
            onChange={(e) => setEmail(e.target.value)}
          />
        </div>

        <div>
          <label className="text-sm text-slate-300">Password</label>
          <input
            type="password"
            className="w-full bg-slate-900 border border-slate-600 rounded-lg p-2 text-white"
            onChange={(e) => setPassword(e.target.value)}
          />
        </div>

        {status && <p className="text-center text-sm">{status}</p>}

        <button className="w-full bg-indigo-600 hover:bg-indigo-500 rounded-lg p-2">
          Login
        </button>
      </form>
    </div>
  );
}
