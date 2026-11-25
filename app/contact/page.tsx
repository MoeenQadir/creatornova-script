import type { Metadata } from "next";
import { ContactEmail, SiteName } from "@/components/site/Brand";

export const metadata: Metadata = { title: "Contact", alternates: { canonical: "/contact/" } };

export default function ContactPage() {
  return (
    <article className="container section legal">
      <p className="eyebrow">Contact</p>
      <h1>Contact us</h1>
      <p>Questions, feedback or a problem with a tool? Send us an email and we will reply as soon as we can.</p>
      <div className="infoCard my-6 max-w-md">
        <p className="text-[0.85rem] font-semibold uppercase tracking-wider text-muted">Email</p>
        <p className="mt-1 text-[1.15rem] font-semibold">
          <ContactEmail />
        </p>
      </div>
      <h2>Before you write</h2>
      <ul>
        <li>Please do not send us your documents. <SiteName /> never needs them, because every tool works in your browser.</li>
        <li>If a tool fails, tell us which tool, your browser and device, and the message you saw.</li>
      </ul>
    </article>
  );
}
