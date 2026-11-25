/*
 * ============================================================
 *  SITE SETTINGS
 * ============================================================
 *  This is the only file you need to edit to make the website
 *  your own. Change a value, save the file, upload it again,
 *  and refresh the page. No coding or rebuilding needed.
 *
 *  Easier: open /setup/ on your website, fill in the form and
 *  download a ready-made copy of this file.
 *
 *  Keep the quotes "..." around text and the commas at the end
 *  of lines. Full help: documentation/index.html
 * ============================================================
 */
window.SITE_CONFIG = {
  // ---- Brand --------------------------------------------------------
  siteName: "CreatorNova",
  tagline: "Free image, text, developer and design tools that work right in your browser",
  // Full address of your website, without a slash at the end.
  siteUrl: "https://www.example.com",
  // Path or URL of your logo (PNG, SVG or WebP). Leave "" to show the
  // built-in icon with your site name.
  logoUrl: "",
  // Logo height in pixels in the header.
  logoHeight: 32,
  // Path or URL of your favicon. Leave "" to use the built-in one.
  faviconUrl: "",

  // ---- Look ---------------------------------------------------------
  // Colour theme: "ocean", "emerald", "sunset", "violet" or "graphite".
  theme: "ocean",
  // Optional: your own main colour, for example "#e11d48". Overrides the theme colour.
  primaryColor: "",
  // "light", "dark" or "auto" (follows the visitor's device setting).
  colorMode: "light",
  // Show the light/dark switch in the header.
  showModeToggle: true,
  // Corner style: "rounded", "soft" or "sharp".
  corners: "rounded",

  // ---- Home page ----------------------------------------------------
  heroTitle: "The toolkit for creators and developers",
  heroSubtitle:
    "Edit images, remove backgrounds, format code, write meta tags, make QR codes and record audio. Free and private: everything runs on your own device.",
  // Tools shown under "Popular tools". Use the tool addresses (slugs),
  // e.g. "background-remover". Leave [] for the default list.
  featuredTools: [],

  // ---- Tools --------------------------------------------------------
  // Hide tools you do not want, e.g. ["caesar-cipher", "fancy-text-generator"].
  disabledTools: [],

  // ---- Contact and company ------------------------------------------
  contactEmail: "hello@example.com",
  // Shown in the footer and on legal pages. Leave "" to use siteName.
  companyName: "",
  // Country or state whose law applies to your Terms page.
  governingLaw: "",
  social: {
    facebook: "",
    x: "",
    instagram: "",
    linkedin: "",
    youtube: "",
  },
  footerText: "",

  // ---- Advertising (optional) ---------------------------------------
  ads: {
    // Set to true to show ads.
    enabled: false,
    // Google AdSense publisher ID, like "ca-pub-1234567890123456".
    adsenseClient: "",
    // AdSense ad unit IDs for each place. Leave "" to skip a place.
    slots: {
      header: "",     // under the menu, every page
      toolTop: "",    // above the tool
      toolBottom: "", // under the tool
      sidebar: "",    // next to the help text on wide screens
      home: "",       // between sections on the home page
      footer: "",     // above the footer, every page
    },
    // Or paste ad code from any other network for a place. If both are
    // set, this code is used instead of AdSense for that place.
    customHtml: {
      header: "",
      toolTop: "",
      toolBottom: "",
      sidebar: "",
      home: "",
      footer: "",
    },
  },

  // ---- Analytics (optional) -----------------------------------------
  // Google Analytics 4 measurement ID, like "G-XXXXXXXXXX".
  googleAnalyticsId: "",

  // ---- Cookie notice ------------------------------------------------
  // Shows a small cookie notice with Accept / Reject buttons. Ads and
  // analytics wait for Accept. Recommended when you use ads or analytics.
  cookieNotice: true,

  // ---- Advanced -----------------------------------------------------
  // Extra HTML added to every page (verification tags, chat widgets...).
  customHeadHtml: "",
  customBodyHtml: "",
};
