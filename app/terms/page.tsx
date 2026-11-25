import type { Metadata } from "next";
import Link from "next/link";
import { CompanyName, GoverningLaw, SiteName } from "@/components/site/Brand";

export const metadata: Metadata = { title: "Terms of Use", alternates: { canonical: "/terms/" } };

export default function TermsPage() {
  return (
    <article className="container section legal">
      <p className="eyebrow">Legal</p>
      <h1>Terms of use</h1>
      <p>
        By using <SiteName /> (run by <CompanyName />) you agree to these terms. If you do not agree, please do not use the site.
      </p>
      <h2>Using the tools</h2>
      <ul>
        <li>The tools are free for personal and business use.</li>
        <li>Only process files you own or have permission to use. You are responsible for the files you open and create.</li>
        <li>Do not use the site to break the law, to remove protection from documents you are not allowed to open, or to harm others.</li>
      </ul>
      <h2>No warranty</h2>
      <p>
        The tools are provided &quot;as is&quot;. We work hard to make them accurate, but we cannot promise that every result will be
        perfect. Keep a copy of your original files and check important results before you rely on them.
      </p>
      <h2>Limitation of liability</h2>
      <p>
        To the fullest extent allowed by law, <CompanyName /> is not liable for any loss or damage that comes from using, or not
        being able to use, the site or its results.
      </p>
      <h2>Third-party content</h2>
      <p>The site may show ads and links to other websites. We are not responsible for their content or practices.</p>
      <h2>Changes</h2>
      <p>We may change these terms or the tools at any time. The current terms are always on this page.</p>
      <h2>Governing law</h2>
      <p>These terms are governed by the laws of <GoverningLaw />.</p>
      <p>
        Questions? <Link href="/contact/">Contact us</Link>.
      </p>
    </article>
  );
}
