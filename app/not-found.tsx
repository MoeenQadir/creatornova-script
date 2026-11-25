import Link from "next/link";

export default function NotFound() {
  return (
    <section className="container section text-center">
      <p className="eyebrow">Error 404</p>
      <h1 className="sectionTitle !text-[2.2rem]">This page does not exist</h1>
      <p className="sectionText mx-auto">The link may be old or mistyped. Try one of the tools instead.</p>
      <div className="mt-6 flex justify-center gap-3">
        <Link href="/" className="uiBtn uiBtnPrimary">Go home</Link>
        <Link href="/tools/" className="uiBtn uiBtnGhost">All tools</Link>
      </div>
    </section>
  );
}
