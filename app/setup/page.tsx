import type { Metadata } from "next";
import { SetupWizard } from "@/components/site/SetupWizard";

export const metadata: Metadata = {
  title: "Site setup",
  robots: { index: false, follow: false },
};

export default function SetupPage() {
  return <SetupWizard />;
}
