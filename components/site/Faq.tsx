export interface FaqEntry {
  q: string;
  a: React.ReactNode;
}

export function Faq({ items }: { items: FaqEntry[] }) {
  return (
    <div>
      {items.map((f) => (
        <details key={f.q} className="faqItem">
          <summary>{f.q}</summary>
          <p>{f.a}</p>
        </details>
      ))}
    </div>
  );
}
