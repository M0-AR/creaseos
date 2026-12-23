import type { Metadata } from "next";
import QrGenerator from "@/components/QrGenerator";

export const metadata: Metadata = {
  title: "QR code generator",
  description:
    "Generate QR codes for links, text, Wi-Fi, contacts, email, phone numbers and GS1 Digital Links with logos, frames and vector exports.",
};

export default function QrCodeGeneratorPage() {
  return (
    <main className="mx-auto w-full max-w-6xl px-4 py-12 sm:px-6">
      <p className="text-xs font-semibold uppercase tracking-[0.18em] text-brand">Tools</p>
      <h1 className="mt-2 text-3xl font-semibold tracking-tight text-ink sm:text-4xl">QR code generator</h1>
      <p className="mt-3 max-w-2xl text-sm leading-relaxed text-muted">
        Payload builders for links, text, Wi-Fi, vCards, email, phone numbers and validated GS1 Digital Link URIs
        with style controls, optional logo support and true-scale SVG, PDF and PNG exports.
      </p>
      <div className="mt-8">
        <QrGenerator />
      </div>
    </main>
  );
}
