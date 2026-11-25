import Link from "next/link";
import { Icon } from "@/components/Icons";
import { AdSlot } from "@/components/site/AdSlot";
import { SiteName } from "@/components/site/Brand";
import { Faq } from "@/components/site/Faq";
import { HeroText, HeroSearchButton } from "@/components/site/Hero";
import { FeaturedTools, ToolBrowser } from "@/components/site/ToolCards";
import { CATEGORIES, TOOLS } from "@/lib/site/catalog";

const FEATURES = [
  { icon: "shield", title: "Private by design", text: "Images, text and code are processed inside your own browser. Nothing is uploaded to a server." },
  { icon: "bolt", title: "Fast, no waiting", text: "No upload queues. Most jobs finish in a second or two, even on big photos and files." },
  { icon: "infinity", title: "Free, no sign-up", text: "Use every tool as often as you like. No account, no email and no watermark." },
  { icon: "smartphone", title: "Works everywhere", text: "Use it on Windows, Mac, Linux, Android or iPhone, in any modern browser." },
] as const;

const FAQ = [
  { q: "Are my images and files uploaded anywhere?", a: "No. Every tool runs inside your browser on your own device. Your pictures, text and code are never sent to a server." },
  { q: "Is it really free?", a: "Yes. All tools are free to use with no sign-up, no daily limits and no watermark on your images." },
  { q: "How does the background remover work without a server?", a: "It runs a small AI model in your browser. The model downloads once the first time you use it and is then kept in your browser's cache." },
  { q: "Which file types are supported?", a: "Images (JPG, PNG, WebP, AVIF, HEIC, SVG, GIF, BMP), text, Markdown, Word (.docx), JSON, YAML, XML, CSS, HTML, SQL, audio (MP3, WAV, M4A) and video (MP4, MOV, WebM, MKV)." },
  { q: "Do the tools work on a phone?", a: "Yes. The site works in modern mobile browsers. Screen recording and very large files work best on a computer." },
];

export default function HomePage() {
  const count = TOOLS.length;
  return (
    <>
      <section className="hero">
        <div className="container heroInner">
          <p className="eyebrow">{count} free online tools</p>
          <HeroText />
          <HeroSearchButton />
          <div className="trustRow">
            <span><Icon name="check" size={16} /> No upload</span>
            <span><Icon name="check" size={16} /> No sign-up</span>
            <span><Icon name="check" size={16} /> No watermark</span>
            <span><Icon name="check" size={16} /> Works on any device</span>
          </div>
        </div>
      </section>

      <section className="section container">
        <div className="sectionHead">
          <div>
            <p className="eyebrow">Most used</p>
            <h2 className="sectionTitle">Popular tools</h2>
          </div>
          <Link href="/tools/" className="uiBtn uiBtnGhost">
            See all tools <Icon name="arrowRight" size={16} />
          </Link>
        </div>
        <FeaturedTools />
      </section>

      <AdSlot place="home" className="container" />

      <section className="section container !pt-4">
        <div className="sectionHead">
          <div>
            <p className="eyebrow">Browse</p>
            <h2 className="sectionTitle">All tools</h2>
            <p className="sectionText">Pick a category or scroll the full list.</p>
          </div>
        </div>
        <ToolBrowser />
      </section>

      <section className="section border-y border-line bg-surface">
        <div className="container">
          <div className="mx-auto mb-10 max-w-2xl text-center">
            <p className="eyebrow">How it works</p>
            <h2 className="sectionTitle">Done in three simple steps</h2>
          </div>
          <ol className="grid gap-8 md:grid-cols-3">
            {[
              ["Choose a tool", "Pick what you need: images, text, code, SEO, design, QR codes or audio."],
              ["Add your file or text", "Drop a file or paste text. It stays on your device the whole time."],
              ["Copy or download", "Your result is ready in seconds. Copy it or save the file."],
            ].map(([t, d], i) => (
              <li key={t} className="flex flex-col items-center text-center">
                <span className="stepNum">{i + 1}</span>
                <h3 className="mt-4 text-[1.1rem]">{t}</h3>
                <p className="mt-1.5 max-w-xs text-muted">{d}</p>
              </li>
            ))}
          </ol>
        </div>
      </section>

      <section className="section container">
        <div className="mx-auto mb-10 max-w-2xl text-center">
          <p className="eyebrow">Why <SiteName /></p>
          <h2 className="sectionTitle">Built for privacy and speed</h2>
        </div>
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {FEATURES.map((f) => (
            <div key={f.title} className="featureCard">
              <span className="toolIcon"><Icon name={f.icon} size={22} /></span>
              <h3 className="text-[1.05rem]">{f.title}</h3>
              <p className="mt-1.5 text-[0.93rem] text-muted">{f.text}</p>
            </div>
          ))}
        </div>
      </section>

      <section className="section container !pt-0">
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {CATEGORIES.map((c) => (
            <Link key={c.key} href={`/category/${c.key}/`} className="categoryCard group">
              <span className="toolIcon"><Icon name={c.icon} size={22} /></span>
              <span>
                <h3 className="text-[1.08rem] group-hover:text-action">{c.name}</h3>
                <p className="mt-1 text-[0.92rem] text-muted">{c.description}</p>
              </span>
              <span className="mt-auto inline-flex items-center gap-1 text-[0.9rem] font-semibold text-action">
                {TOOLS.filter((t) => t.category === c.key).length} tools <Icon name="arrowRight" size={15} />
              </span>
            </Link>
          ))}
        </div>
      </section>

      <section className="section container !pt-0">
        <div className="grid gap-10 lg:grid-cols-[1fr_1.4fr]">
          <div>
            <p className="eyebrow">FAQ</p>
            <h2 className="sectionTitle">Questions people ask</h2>
            <p className="sectionText">Still unsure? <Link href="/contact/" className="font-semibold text-action underline">Get in touch</Link>.</p>
          </div>
          <Faq items={FAQ} />
        </div>
      </section>

      <section className="container pb-4">
        <div className="ctaBand">
          <h2 className="text-[1.7rem] sm:text-[2.1rem]">Ready to create something?</h2>
          <p className="mx-auto mt-2 max-w-xl text-white/85">Start with the most popular tool, or search for the one you need.</p>
          <div className="mt-6 flex flex-wrap justify-center gap-3">
            <Link href="/tools/background-remover/" className="uiBtn bg-white !text-[#0b1324] hover:!bg-white/90">Remove a background</Link>
            <Link href="/tools/" className="uiBtn border border-white/40 text-white hover:bg-white/10">Browse all tools</Link>
          </div>
        </div>
      </section>
    </>
  );
}
