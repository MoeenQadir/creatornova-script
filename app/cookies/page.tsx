import type { Metadata } from "next";
import { SiteName } from "@/components/site/Brand";
import { IfAds, IfAnalytics, IfNoThirdParty } from "@/components/site/LegalBits";
import { CookieSettingsButton } from "@/components/site/ThirdParty";

export const metadata: Metadata = { title: "Cookie Policy", alternates: { canonical: "/cookies/" } };

export default function CookiesPage() {
  return (
    <article className="container section legal">
      <p className="eyebrow">Legal</p>
      <h1>Cookie policy</h1>
      <p>Cookies are small files a website stores in your browser. Here is how <SiteName /> uses them.</p>
      <h2>Settings saved by the site</h2>
      <ul>
        <li>Your light or dark mode choice.</li>
        <li>Your answer to the cookie notice.</li>
        <li>Text you type in the word counter and case converter, so it is still there if you reload the page.</li>
        <li>The background remover's AI model, kept in your browser's cache so it does not download again.</li>
      </ul>
      <p>These stay in your browser and are never sent to us.</p>
      <IfAnalytics>
        <h2>Analytics cookies</h2>
        <p>Google Analytics cookies are set only after you click Accept. They help us count visits and see which tools are used.</p>
      </IfAnalytics>
      <IfAds>
        <h2>Advertising cookies</h2>
        <p>
          Google and other ad partners may set cookies to show ads and measure them. After Accept, ads may be personalised. After
          Reject, ads are shown without personalisation.
        </p>
      </IfAds>
      <IfNoThirdParty>
        <p>This site does not use analytics or advertising cookies.</p>
      </IfNoThirdParty>
      <h2>Your choice</h2>
      <p>
        You can change your answer at any time: <CookieSettingsButton />. You can also delete cookies in your browser settings.
      </p>
    </article>
  );
}
