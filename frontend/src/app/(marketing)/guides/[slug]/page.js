import Link from 'next/link';
import { notFound } from 'next/navigation';
import { GUIDES, GUIDE_FACTS, guideBySlug } from '../../../../config/guides';

export const dynamicParams = false;
export function generateStaticParams() {
  return GUIDES.map((g) => ({ slug: g.slug }));
}

export async function generateMetadata({ params }) {
  const { slug } = await params;
  const g = guideBySlug(slug);
  if (!g) return {};
  return {
    title: `${g.title} | JoobEscrow`,
    description: g.description,
    alternates: { canonical: `/guides/${g.slug}` },
  };
}

export default async function GuidePage({ params }) {
  const { slug } = await params;
  const g = guideBySlug(slug);
  if (!g) notFound();

  // FAQ en donnees structurees, lues par Google et les assistants IA.
  const jsonLd = {
    '@context': 'https://schema.org',
    '@type': 'FAQPage',
    mainEntity: g.faq.map(([q, a]) => ({ '@type': 'Question', name: q, acceptedAnswer: { '@type': 'Answer', text: a } })),
  };

  return (
    <article className="w-full max-w-3xl mx-auto py-16 px-4">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }} />
      <p className="text-gray-400 mb-4"><Link href="/guides" className="text-gradient font-bold">Guides</Link></p>
      <h1 className="text-4xl md:text-5xl font-bold mb-6 text-white">{g.title}</h1>
      <p className="text-gray-300 text-lg mb-10">{g.intro}</p>

      {g.sections.map((s) => (
        <section key={s.h} className="mb-10">
          <h2 className="font-bold text-2xl text-white mb-4">{s.h}</h2>
          {s.p && s.p.map((t) => <p key={t} className="text-gray-400 mb-4">{t}</p>)}
          {s.list && (
            <ol className="text-gray-400" style={{ paddingLeft: 22, listStyle: 'decimal' }}>
              {s.list.map((t) => <li key={t} style={{ marginBottom: 8 }}>{t}</li>)}
            </ol>
          )}
        </section>
      ))}

      <section className="glass-panel p-6 mb-10">
        <h2 className="font-bold text-2xl text-white mb-4">The rules, in short</h2>
        <ul className="text-gray-400" style={{ paddingLeft: 22, listStyle: 'disc' }}>
          {GUIDE_FACTS.map((t) => <li key={t} style={{ marginBottom: 8 }}>{t}</li>)}
        </ul>
        {g.proof && (
          <p className="mt-4"><Link href={g.proof.href} className="text-gradient font-bold">{g.proof.label} →</Link></p>
        )}
      </section>

      <section className="mb-10">
        <h2 className="font-bold text-2xl text-white mb-4">Questions</h2>
        {g.faq.map(([q, a]) => (
          <div key={q} style={{ padding: '12px 0', borderTop: '1px solid rgba(255,255,255,0.08)' }}>
            <h3 className="font-bold text-white mb-1">{q}</h3>
            <p className="text-gray-400">{a}</p>
          </div>
        ))}
      </section>

      <div style={{ display: 'flex', gap: 12, flexWrap: 'wrap', justifyContent: 'center' }}>
        <Link href="/try" className="btn btn-primary" style={{ padding: '12px 26px' }}>Try it with $1</Link>
        <Link href="/compare#calculator" className="btn btn-outline" style={{ padding: '12px 26px' }}>Calculate your fee</Link>
        <Link href="/how-it-works" className="btn btn-outline" style={{ padding: '12px 26px' }}>How a deal works</Link>
      </div>
    </article>
  );
}
