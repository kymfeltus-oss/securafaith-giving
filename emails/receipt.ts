export function receiptEmailTemplate({
  name,
  amount,
  fundName,
  date,
  transactionId
}: {
  name: string | null;
  amount: number;
  fundName: string | null;
  date: string;
  transactionId: string;
}) {
  const safeName = name || "Friends of securafaith";

  return `
    <div style="font-family: Arial; padding: 20px; max-width: 500px;">
      <h2 style="color:#333;">Thank You For Your Gift</h2>
      <p>Hello ${safeName},</p>

      <p>Thank you for your generous donation! Below are the details of your gift:</p>

      <div style="border:1px solid #ddd; border-radius:8px; padding:15px;">
        <p><strong>Amount:</strong> $${amount.toFixed(2)}</p>
        <p><strong>Fund:</strong> ${fundName || "General"}</p>
        <p><strong>Date:</strong> ${date}</p>
        <p><strong>Transaction ID:</strong> ${transactionId}</p>
      </div>

      <p style="margin-top:20px;">
        securafaith and our partner ministries greatly appreciate your support.
      </p>

      <p>Blessings,<br/>The securafaith Team</p>
    </div>
  `;
}
