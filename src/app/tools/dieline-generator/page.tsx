import type { Metadata } from "next";
import DielineGeneratorClient from "@/components/DielineGeneratorClient";

export const metadata: Metadata = {
  title: "Dieline generator",
  description:
    "Generate a packaging dieline for your box size, preview it in 3D and export SVG, DXF or PDF.",
};

export default function GeneratorPage() {
  return <DielineGeneratorClient />;
}
