import type { Metadata } from "next";
import BoxSizeCalculatorClient from "@/components/BoxSizeCalculatorClient";

export const metadata: Metadata = {
  title: "Box size calculator",
  description:
    "Work out blank size, board area, blanks per stock sheet and total board for a production run.",
};

export default function BoxSizeCalculatorPage() {
  return <BoxSizeCalculatorClient />;
}
