import type { Metadata } from "next";
import Link from "next/link";
import { CompanyName, ContactEmail, SiteName } from "@/components/site/Brand";
import { IfAds, IfAnalytics, IfNoThirdParty } from "@/components/site/LegalBits";

export const metadata: Metadata = { title: "Privacy Policy", alternates: { canonical: "/privacy/" } };

export default function PrivacyPage() {
  return (
    <article className="container section legal">
      <p className="eyebrow">Legal</p>
      <h1>Privacy policy</h1>
      <p>
        This policy explains what information <SiteName /> (run by <CompanyName />) handles when you use the site.
      </p>

      <h2>Your data</h2>
      <p>
        All tools on <SiteName /> run inside your web browser. The images, text, code and recordings you open or create stay on your
        device. They are not uploaded to our servers, and we cannot see, store or share them.
      </p>
      <p>
        A few tools download helper files the first time you use them: text-recognition (OCR) language data from the jsDelivr
        content network, and the background remover's AI model from Hugging Face. Only that helper file is downloaded; your
        pictures are not sent.
      </p>


      <h2>Information stored in your browser</h2>
      <p>
        The site may save small settings in your browser, such as your light or dark mode choice, your cookie choice, or text you typed in a
        writing tool. These stay on your device and you can clear them at any time in your browser settings.
      </p>

      <IfAnalytics>
        <h2>Analytics</h2>
        <p>
          With your consent we use Google Analytics to understand how many people visit and which tools are used. Google Analytics
          uses cookies and collects data such as pages viewed, device type and approximate location. It never receives your files.
          You can learn how Google uses this data at{" "}
          <a href="https://policies.google.com/technologies/partner-sites" rel="noopener noreferrer" target="_blank">
            policies.google.com/technologies/partner-sites
          </a>
          .
        </p>
      </IfAnalytics>

      <IfAds>
        <h2>Advertising</h2>
        <p>
          We show ads to keep the tools free. Third-party vendors, including Google, use cookies to serve ads based on your previous
          visits to this and other websites. Google&apos;s use of advertising cookies enables it and its partners to serve ads based on
          your visits to this site and other sites on the internet.
        </p>
        <p>
          You may opt out of personalised advertising by visiting{" "}
          <a href="https://www.google.com/settings/ads" rel="noopener noreferrer" target="_blank">Google Ads Settings</a>, or opt out
          of third-party vendors&apos; use of cookies at{" "}
          <a href="https://www.aboutads.info/choices/" rel="noopener noreferrer" target="_blank">aboutads.info</a>. If you choose
          &quot;Reject&quot; in our cookie notice, ads are shown without personalisation.
        </p>
      </IfAds>

      <IfNoThirdParty>
        <h2>Cookies</h2>
        <p>The site does not use advertising or analytics cookies.</p>
      </IfNoThirdParty>

      <h2>Children</h2>
      <p>The site is not directed at children under 13 and we do not knowingly collect information from them.</p>

      <h2>Your rights</h2>
      <p>
        Because we do not receive your files and do not ask for an account, we hold very little information about you. If you have a
        question about your data, contact us and we will help.
      </p>

      <h2>Changes</h2>
      <p>We may update this policy. The latest version is always on this page.</p>

      <h2>Contact</h2>
      <p>
        Email <ContactEmail /> or use our <Link href="/contact/">contact page</Link>.
      </p>
    </article>
  );
}
