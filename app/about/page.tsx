import type { Metadata } from "next";
import Link from "next/link";
import { CompanyName, SiteName } from "@/components/site/Brand";
import { TOOLS } from "@/lib/site/catalog";

export const metadata: Metadata = { title: "About", alternates: { canonical: "/about/" } };

export default function AboutPage() {
  return (
    <article className="container section legal">
      <p className="eyebrow">About</p>
      <h1>About <SiteName /></h1>
      <p>
        <SiteName /> is a set of {TOOLS.length} free online tools for people who make things: image editing and conversion, a
        background remover, text and writing tools, developer formatters and encoders, SEO and design generators, QR codes,
        and audio and video helpers.
      </p>
      <h2>Your files stay with you</h2>
      <p>
        Most online tools upload your pictures and files to their servers. <SiteName /> works differently. Every tool runs inside
        your web browser, on your own computer or phone, so your files are never sent anywhere. This makes the tools fast and keeps
        your work private.
      </p>
      <h2>Free to use</h2>
      <p>
        There is no account to create, no daily limit and no watermark on your images. The site is run by <CompanyName /> and may
        show advertising to cover its costs.
      </p>
      <h2>Get in touch</h2>
      <p>
        Ideas, questions or found a problem? We would like to hear from you on the <Link href="/contact/">contact page</Link>.
      </p>
    </article>
  );
}
