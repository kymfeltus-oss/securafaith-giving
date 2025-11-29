"use client";

import { useEffect, useState, FormEvent } from "react";
import { useSearchParams } from "next/navigation";
import { getBrowserClient } from "../lib/supabase";

declare global {
  interface Window {
    moov?: any;
  }
}

type MethodType = "card" | "ach";
type DraftRuleType =
  | "monthly_1"
  | "monthly_15"
  | "monthly_1_15"
  | "weekly_SUN"
  | "weekly_FRI";

export default function GivingPage() {
  const supabase = getBrowserClient();
  const searchParams = useSearchParams();

  const [orgSlug, setOrgSlug] = useState<string | null>(null);
  const [org, setOrg] = useState<any>(null);

  const [funds, setFunds] = useState<any[]>([]);
  const [fundId, setFundId] = useState("");
  const [amount, setAmount] = useState("");
  const [donorName, setDonorName] = useState("");
  const [donorEmail, setDonorEmail] = useState("");

  const [method, setMethod] = useState<MethodType>("card");
  const [makeRecurring, setMakeRecurring] = useState(false);
  const [draftRule, setDraftRule] = useState<DraftRuleType>("monthly_1");

  const [status, setStatus] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [orgError, setOrgError] = useState<string | null>(null);

  // derive org slug (URL or default)
  useEffect(() => {
    const fromUrl = searchParams.get("org");
    const fallback = process.env.NEXT_PUBLIC_DEFAULT_ORG_SLUG || null;
    setOrgSlug(fromUrl || fallback);
  }, [searchParams]);

  // load org + funds
  useEffect(() => {
    async function load() {
      if (!orgSlug) return;

      const { data: orgRow, error: orgErr } = await supabase
        .from("organizations")
        .select("id, name, slug, logo_url, primary_color, accent_color")
        .eq("slug", orgSlug)
        .maybeSingle();

      if (orgErr || !orgRow) {
        setOrgError("Organization not found. Check your link.");
        return;
      }

      setOrg(orgRow);
      setOrgError(null);

      const { data: fds } = await supabase
        .from("funds")
        .select("id, name")
        .eq("organization_id", orgRow.id)
        .order("name");

      setFunds(fds || []);
    }
    load();
  }, [orgSlug, supabase]);

  // load moov
  useEffect(() => {
    const script = document.createElement("script");
    script.src = "https://cdn.moov.io/v1/moov.js";
    script.onload = () => {
      if (window.moov) {
        window.moov.init({
          publicKey: process.env.NEXT_PUBLIC_MOOV_PUBLIC_KEY,
        });
        window.moov.mountCardNumber("#card-number");
        window.moov.mountCardExpiry("#card-expiry");
        window.moov.mountCardCvc("#card-cvc");
        window.moov.mountBankAccount("#bank-element");
      }
    };
    document.body.appendChild(script);
  }, []);

  async function createPaymentMethodId() {
    if (!window.moov) throw new Error("Payment library not loaded.");
    const type = method === "card" ? "card" : "bankAccount";
    const result = await window.moov.createPaymentMethod({ type });
    if (result.error) throw new Error(result.error.message);
    return result.paymentMethodId;
  }

  function deriveIntervalFromDraftRule(
    rule: DraftRuleType
  ): "weekly" | "monthly" {
    return rule.startsWith("weekly_") ? "weekly" : "monthly";
  }

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setStatus(null);

    if (!org?.id) {
      setStatus("Organization not loaded.");
      return;
    }

    setLoading(true);
    try {
      const paymentMethodId = await createPaymentMethodId();
      const interval = deriveIntervalFromDraftRule(draftRule);

      const res = await fetch("/api/donate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          organizationId: org.id,
          fundId,
          amount: Number(amount),
          donorName,
          donorEmail,
          method,
          paymentMethodId,
          makeRecurring,
          interval,
          draftRule,
        }),
      });

      const json = await res.json();
      if (!res.ok) {
        setStatus(json.error || "There was a processing error.");
      } else {
        setStatus(
          makeRecurring
            ? "Thank you! Your automatic draft has been set up."
            : "Thank you! Your donation was processed."
        );
        setAmount("");
      }
    } catch (err: any) {
      setStatus(err.message || "Unexpected error.");
    } finally {
      setLoading(false);
    }
  }

  if (orgError) {
    return (
      <div className="min-h-screen bg-slate-900 text-white flex items-center justify-center">
        {orgError}
      </div>
    );
  }

  if (!org) {
    return (
      <div className="min-h-screen bg-slate-900 text-white flex items-center justify-center">
        Loading...
      </div>
    );
  }

  const primary = org.primary_color || "#6366F1";
  const accent = org.accent_color || "#22C55E";

  return (
    <div className="min-h-screen flex items-center justify-center px-4"
         style={{ background: "#020617" }}>
      <div className="w-full max-w-lg rounded-2xl p-8 shadow-xl border"
           style={{ borderColor: "rgba(148,163,184,0.4)", background: "#020617" }}>
        {/* Header with branding */}
        <div className="flex items-center gap-3 mb-6">
          {org.logo_url && (
            <img
              src={org.logo_url}
              alt={org.name}
              className="h-10 w-10 rounded-full object-cover"
            />
          )}
          <div>
            <h1 className="text-xl font-bold text-white">
              Give to {org.name}
            </h1>
            <p className="text-xs text-slate-400">
              Secure giving powered by securafaith.
            </p>
          </div>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          {/* Amount */}
          <div>
            <label className="text-sm text-slate-300">Amount</label>
            <input
              type="number"
              required
              step="0.01"
              value={amount}
              onChange={(e) => setAmount(e.target.value)}
              className="w-full bg-slate-900 border border-slate-700 text-white rounded-lg p-2"
            />
          </div>

          {/* Fund */}
          <div>
            <label className="text-sm text-slate-300">Fund</label>
            <select
              required
              value={fundId}
              onChange={(e) => setFundId(e.target.value)}
              className="w-full bg-slate-900 border border-slate-700 text-white rounded-lg p-2"
            >
              <option value="">Select a Fund</option>
              {funds.map((f: any) => (
                <option key={f.id} value={f.id}>
                  {f.name}
                </option>
              ))}
            </select>
          </div>

          {/* Donor Info */}
          <div>
            <label className="text-sm text-slate-300">
              Your Name (optional)
            </label>
            <input
              type="text"
              value={donorName}
              onChange={(e) => setDonorName(e.target.value)}
              className="w-full bg-slate-900 border border-slate-700 text-white rounded-lg p-2"
            />
          </div>

          <div>
            <label className="text-sm text-slate-300">
              Email (for receipts & recurring)
            </label>
            <input
              type="email"
              value={donorEmail}
              onChange={(e) => setDonorEmail(e.target.value)}
              className="w-full bg-slate-900 border border-slate-700 text-white rounded-lg p-2"
            />
          </div>

          {/* Payment Method */}
          <div>
            <label className="text-sm text-slate-300">Payment Method</label>
            <div className="flex gap-4 mt-2">
              <button
                type="button"
                onClick={() => setMethod("card")}
                className="px-3 py-1 rounded-lg text-sm"
                style={{
                  backgroundColor:
                    method === "card" ? primary : "rgb(51,65,85)",
                  color: "white",
                }}
              >
                Card
              </button>
              <button
                type="button"
                onClick={() => setMethod("ach")}
                className="px-3 py-1 rounded-lg text-sm"
                style={{
                  backgroundColor:
                    method === "ach" ? primary : "rgb(51,65,85)",
                  color: "white",
                }}
              >
                ACH (Bank)
              </button>
            </div>
          </div>

          {/* Hosted fields */}
          {method === "card" ? (
            <div className="space-y-2 mt-2">
              <label className="text-sm text-slate-300">Card Details</label>
              <div
                id="card-number"
                className="w-full bg-slate-900 border border-slate-700 rounded-lg p-3"
              ></div>
              <div className="flex gap-2 mt-2">
                <div
                  id="card-expiry"
                  className="w-1/2 bg-slate-900 border border-slate-700 rounded-lg p-3"
                ></div>
                <div
                  id="card-cvc"
                  className="w-1/2 bg-slate-900 border border-slate-700 rounded-lg p-3"
                ></div>
              </div>
            </div>
          ) : (
            <div className="space-y-2 mt-2">
              <label className="text-sm text-slate-300">Bank (ACH)</label>
              <div
                id="bank-element"
                className="w-full bg-slate-900 border border-slate-700 rounded-lg p-3"
              ></div>
            </div>
          )}

          {/* Recurring */}
          <div className="mt-4 space-y-2">
            <label className="inline-flex items-center gap-2 text-slate-300 text-sm">
              <input
                type="checkbox"
                checked={makeRecurring}
                onChange={(e) => setMakeRecurring(e.target.checked)}
              />
              Make this an automatic draft
            </label>

            {makeRecurring && (
              <div>
                <label className="text-sm text-slate-300">
                  Automatic Draft Schedule
                </label>
                <select
                  value={draftRule}
                  onChange={(e) =>
                    setDraftRule(e.target.value as DraftRuleType)
                  }
                  className="w-full bg-slate-900 border border-slate-700 text-white rounded-lg p-2 mt-1"
                >
                  <option value="monthly_1">1st of each month</option>
                  <option value="monthly_15">15th of each month</option>
                  <option value="monthly_1_15">1st & 15th of each month</option>
                  <option value="weekly_SUN">Every Sunday</option>
                  <option value="weekly_FRI">Every Friday</option>
                </select>
              </div>
            )}
          </div>

          {status && (
            <p className="text-sm text-center text-slate-200">{status}</p>
          )}

          <button
            type="submit"
            disabled={loading || !fundId || !amount}
            className="w-full py-2 rounded-lg text-white font-semibold mt-2"
            style={{ backgroundColor: primary }}
          >
            {loading ? "Processing..." : "Give Now"}
          </button>

          <p className="text-[10px] text-center text-slate-500 mt-3">
            Powered by securafaith.
          </p>
        </form>
      </div>
    </div>
  );
}
