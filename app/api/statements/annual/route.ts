import { NextRequest, NextResponse } from "next/server";
import PDFDocument from "pdfkit";
import { getAdminClient } from "../../../../lib/supabase";

export async function GET(req: NextRequest) {
  const supabase = getAdminClient();

  const year = req.nextUrl.searchParams.get("year");
  const personId = req.nextUrl.searchParams.get("personId");

  if (!year || !personId) {
    return NextResponse.json(
      { error: "year and personId are required" },
      { status: 400 }
    );
  }

  // Load person
  const { data: person } = await supabase
    .from("people")
    .select("*")
    .eq("id", personId)
    .maybeSingle();

  if (!person) {
    return NextResponse.json(
      { error: "Donor not found" },
      { status: 404 }
    );
  }

  // Load donations for that year
  const start = `${year}-01-01`;
  const end = `${year}-12-31`;

  const { data: donations } = await supabase
    .from("donations")
    .select("amount, donated_at, funds(name)")
    .eq("person_id", personId)
    .gte("donated_at", start)
    .lte("donated_at", end)
    .order("donated_at", { ascending: true });

  // Build PDF in memory
  const doc = new PDFDocument({ margin: 50 });
  const chunks: Buffer[] = [];

  doc.on("data", (chunk) => chunks.push(chunk));
  doc.on("end", () => {});

  doc.fontSize(20).text("Annual Giving Statement", { align: "center" });
  doc.moveDown();

  doc.fontSize(12).text(`Donor: ${person.first_name} ${person.last_name || ""}`);
  doc.text(`Email: ${person.email || ""}`);
  doc.text(`Year: ${year}`);
  doc.moveDown();

  let total = 0;
  doc.fontSize(14).text("Donations:", { underline: true });
  doc.moveDown(0.5);

  if (!donations || donations.length === 0) {
    doc.fontSize(12).text("No donations recorded for this year.");
  } else {
    donations.forEach((d: any) => {
      total += Number(d.amount);
      doc
        .fontSize(11)
        .text(
          `${new Date(d.donated_at).toLocaleDateString()} - $${Number(
            d.amount
          ).toFixed(2)} - ${d.funds?.name || "General"}`
        );
    });
  }

  doc.moveDown();
  doc.fontSize(14).text(`Total Given: $${total.toFixed(2)}`, {
    align: "right",
  });

  doc.moveDown(2);
  doc.fontSize(10).text(
    "This statement is for your records. Please consult a tax professional for advice.",
    { align: "center" }
  );

  doc.end();

  const pdfBuffer = await new Promise<Buffer>((resolve) => {
    const result = Buffer.concat(chunks);
    resolve(result);
  });

  return new NextResponse(pdfBuffer, {
    status: 200,
    headers: {
      "Content-Type": "application/pdf",
      "Content-Disposition": `attachment; filename="giving-statement-${year}.pdf"`,
    },
  });
}
