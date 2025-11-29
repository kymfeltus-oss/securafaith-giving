"use client";

import { useEffect, useState } from "react";
import { getBrowserClient } from "../../../lib/supabase";
import { useRouter } from "next/navigation";

declare global {
  interface Window {
    moov?: any;
  }
}

export default function PaymentMethodsPage() {
  const supabase = getBrowserClient();
  const router = useRouter();

  const [person, setPerson] = useState<any>(null);
  const [paymentMethods, setPaymentMethods] = useState<any[]>([]);
  const [status, setStatus] = useState("");

  useEffect(() => {
    async function init() {
      const { data: userData } = await supabase.auth.getUser();
      if (!userData.user) return router.push("/donor/login");

      const email = userData.user.email;

      const { data: donorRow } = await supabase
        .from("people")
        .select("*")
        .eq("email", email)
        .maybeSingle();

      setPerson(donorRow);

      if (donorRow) {
        await loadMethods(donorRow.id);
      }
    }
    init();
  }, []);

  async function loadMethods(personId: string) {
    const res = await fetch(`/api/payment-methods?personId=${personId}`);
    const json = await res.json();
    setPaymentMethods(json.paymentMethods || []);
  }

  // Load Moov for Card + ACH
  useEffect(() => {
    const script = document.createElement("script");
    script.src = "https://cdn.moov.io/v1/moov.js";

    script.onload = () => {
      if (!window.moov) return;

      window.moov.init({
        publicKey: process.env.NEXT_PUBLIC_MOOV_PUBLIC_KEY,
      });

      // Card
      window.moov.mountCardNumber("#card-number");
      window.moov.mountCardExpiry("#card-expiry");
      window.moov.mountCardCvc("#card-cvc");

      // ACH
      window.moov.mountBankAccount("#bank-element");
    };

    document.body.appendChild(script);
  }, []);

  async function addCard() {
    setStatus("Adding card...");

    const result = await window.moov.createPaymentMethod({ type: "card" });
    if (result.error) return setStatus(result.error.message);

    const { paymentMethodId, card } = result;
    const last4 = card?.last4 || "****";
    const brand = card?.brand || "Card";

    const res = await fetch("/api/payment-methods", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        personId: person.id,
        moovPaymentMethodId: paymentMethodId,
        last4,
        brand,
        method_type: "card",
      }),
    });

    const json = await res.json();
    if (!json.success) return setStatus(json.error);

    setStatus("Card added.");
    loadMethods(person.id);
  }

  async function addBank() {
    setStatus("Adding bank account...");

    const result = await window.moov.createPaymentMethod({
      type: "bankAccount",
    });

    if (result.error) return setStatus(result.error.message);

    const { paymentMethodId, bank } = result;

    const last4 = bank?.last4 || "****";
    const bankName = bank?.bankName || "Bank";
    const accountType = bank?.accountType || "checking";

    const res = await fetch("/api/payment-methods", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        personId: person.id,
        moovPaymentMethodId: paymentMethodId,
        last4,
        brand: bankName,
        method_type: "ach",
        bank_name: bankName,
        account_type: accountType,
      }),
    });

    const json = await res.json();
    if (!json.success) return setStatus(json.error);

    setStatus("Bank account added.");
    loadMethods(person.id);
  }

  async function setDefault(methodId: string) {
    setStatus("Updating default...");

    const res = await fetch("/api/payment-methods", {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        personId: person.id,
        methodId,
      }),
    });

    const json = await res.json();
    if (!json.success) return setStatus(json.error);

    setStatus("Default updated.");
    loadMethods(person.id);
  }

  if (!person)
    return (
      <div className="min-h-screen bg-slate-900 text-white flex items-center justify-center">
        Loading...
      </div>
    );

  return (
    <div className="min-h-screen bg-slate-900 text-white p-10 max-w-xl mx-auto">
      <h1 className="text-3xl font-bold mb-6">Payment Methods</h1>

      {/*Saved Methods*/}
      <div className="bg-slate-800 p-6 rounded-xl border border-slate-700 mb-6">
        <h2 className="text-xl font-bold mb-4">Saved Payment Methods</h2>

        {paymentMethods.map((m) => (
          <div
            key={m.id}
            className="bg-slate-900 border border-slate-700 p-4 rounded-lg mb-3"
          >
            {m.method_type === "card" ? (
              <p>
                {m.brand} ending {m.last4}
              </p>
            ) : (
              <p>
                {m.bank_name} (ACH) ••••{m.last4}
              </p>
            )}

            {m.is_default ? (
              <p className="text-green-400 text-sm mt-2">Default method</p>
            ) : (
              <button
                onClick={() => setDefault(m.id)}
                className="mt-2 bg-indigo-600 hover:bg-indigo-500 px-3 py-1 rounded-lg text-sm"
              >
                Set as Default
              </button>
            )}
          </div>
        ))}
      </div>

      {/*Add Card*/}
      <div className="bg-slate-800 p-6 rounded-xl border border-slate-700 mb-6">
        <h2 className="text-xl font-bold mb-4">Add New Card</h2>
        <div
          id="card-number"
          className="bg-slate-900 border border-slate-700 rounded-lg p-3"
        ></div>

        <div className="flex gap-2 mt-2">
          <div
            id="card-expiry"
            className="bg-slate-900 border border-slate-700 rounded-lg p-3 flex-1"
          ></div>
          <div
            id="card-cvc"
            className="bg-slate-900 border border-slate-700 rounded-lg p-3 flex-1"
          ></div>
        </div>

        <button
          onClick={addCard}
          className="mt-4 w-full bg-indigo-600 hover:bg-indigo-500 py-2 rounded-lg text-white"
        >
          Add Card
        </button>
      </div>

      {/*Add Bank Account*/}
      <div className="bg-slate-800 p-6 rounded-xl border border-slate-700">
        <h2 className="text-xl font-bold mb-4">Add New Bank Account</h2>

        <div
          id="bank-element"
          className="bg-slate-900 border border-slate-700 rounded-lg p-3"
        ></div>

        <button
          onClick={addBank}
          className="mt-4 w-full bg-indigo-600 hover:bg-indigo-500 py-2 rounded-lg text-white"
        >
          Add Bank Account (ACH)
        </button>

        {status && <p className="text-center mt-3">{status}</p>}
      </div>
    </div>
  );
}
