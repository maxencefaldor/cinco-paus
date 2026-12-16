import { Link, useParams } from 'react-router-dom';
import { ArrowLeft, ArrowRight, Clock } from 'lucide-react';
import { THEOREMS } from '../data/theorems';
import { BlockRenderer } from '../components/BlockRenderer';
import { RichText } from '../components/RichText';
import { DetailPager, TableOfContents, TraceFooter } from '../components/Shell';

export function TheoremsOverviewPage() {
  const ordered = [...THEOREMS].sort((a, b) => a.number - b.number);

  return (
    <div className="overview-canvas">
      <header className="page-header">
        <div className="eyebrow">Mastery · Quantitative Analysis &amp; Proofs</div>
        <h1 className="page-title">Formal Mathematical Theorems</h1>
        <p className="page-subtitle">
          Seven exact theorems derived directly from our bit-faithful Cinco Paus v1.10 simulator
          (verified across 852 live oracle traces and 60,000+ simulated Zones). Each theorem opens
          with plain-English intuition before moving into exact distributions, proofs, and
          interactive calculators.
        </p>
      </header>

      <div className="index-list">
        {ordered.map((thm) => (
          <Link key={thm.slug} to={`/theorems/${thm.slug}`} className="index-row">
            <span className="index-row-num">T{thm.number}</span>
            <div className="index-row-body">
              <div className="index-row-top">
                <span className="index-row-title">{thm.title}</span>
                <span className="pill pill-accent">{thm.keyResult}</span>
                <span className="pill">{thm.readingMinutes} min</span>
              </div>
              <p className="index-row-summary">
                <RichText text={thm.headline} />
              </p>
            </div>
            <ArrowRight size={17} className="index-row-arrow" aria-hidden="true" />
          </Link>
        ))}
      </div>
    </div>
  );
}

export function TheoremDetailPage() {
  const { slug } = useParams<{ slug: string }>();
  const ordered = [...THEOREMS].sort((a, b) => a.number - b.number);
  const idx = ordered.findIndex((t) => t.slug === slug);
  const theorem = idx >= 0 ? ordered[idx] : undefined;

  if (!theorem) {
    return (
      <div className="reading-article">
        <Link to="/theorems" className="breadcrumb">
          <ArrowLeft size={14} aria-hidden="true" />
          <span>Formal Theorems</span>
        </Link>
        <h1 className="page-title">Theorem not found</h1>
        <p className="prose-p" style={{ marginTop: '0.75rem' }}>
          No theorem matches <code>{slug}</code>.
        </p>
      </div>
    );
  }

  const prev = idx > 0 ? ordered[idx - 1] : undefined;
  const next = idx < ordered.length - 1 ? ordered[idx + 1] : undefined;
  const tocItems = theorem.sections.map((s) => ({ id: s.id, label: s.heading }));

  return (
    <div className="reading-layout">
      <article className="reading-article">
        <Link to="/theorems" className="breadcrumb">
          <ArrowLeft size={14} aria-hidden="true" />
          <span>All 7 Formal Theorems</span>
        </Link>

        <header className="page-header">
          <div className="eyebrow">
            <span>Theorem {theorem.number} of 7</span>
            <span aria-hidden="true">·</span>
            <span className="pill pill-accent">{theorem.keyResult}</span>
            <span aria-hidden="true">·</span>
            <span style={{ display: 'inline-flex', alignItems: 'center', gap: '0.3rem' }}>
              <Clock size={12} aria-hidden="true" />
              {theorem.readingMinutes} min read
            </span>
          </div>
          <h1 className="page-title">{theorem.title}</h1>
          <p className="page-subtitle">{theorem.subtitle}</p>
        </header>

        {theorem.sections.map((section, sIdx) => (
          <section key={section.id} id={section.id} className="article-section">
            <h2 className="section-heading">
              <span className="section-num">
                {theorem.number}.{sIdx + 1}
              </span>
              <span>{section.heading}</span>
            </h2>
            <BlockRenderer blocks={section.blocks} />
          </section>
        ))}

        <TraceFooter traceIds={theorem.traceIds} />

        <DetailPager
          prev={
            prev
              ? { to: `/theorems/${prev.slug}`, title: `T${prev.number}: ${prev.title}` }
              : { to: '/playbook', title: 'Expert Playbook' }
          }
          next={
            next
              ? { to: `/theorems/${next.slug}`, title: `T${next.number}: ${next.title}` }
              : { to: '/field-guide', title: 'Field Guide: Myths & Weird Situations' }
          }
        />
      </article>

      <TableOfContents items={tocItems} />
    </div>
  );
}
