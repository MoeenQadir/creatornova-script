import buildConfig from "@/lib/site/build-config.json";

/**
 * Sales bar for the public demo only. It appears when the build sets the
 * DEMO_BUY_URL environment variable (see scripts/read-config.mjs). A normal
 * buyer build never sets it, so the bar is never shown on a buyer's site.
 */
type DemoBuy = { url: string; text: string; button: string };

export function DemoBar() {
  const demo = (buildConfig as { demoBuy?: DemoBuy }).demoBuy;
  if (!demo || !/^https:\/\//.test(demo.url)) return null;
  return (
    <div className="demoBar" role="note">
      <span>{demo.text}</span>
      <a href={demo.url} target="_blank" rel="noopener">
        {demo.button}
      </a>
    </div>
  );
}
