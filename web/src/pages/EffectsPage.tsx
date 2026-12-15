import { useMemo, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { ArrowLeft, ArrowRight, Search } from 'lucide-react';
import { EFFECTS } from '../data/effects';
import type { EffectCategory } from '../data/types';
import { RichText } from '../components/RichText';
import { DetailPager, TableOfContents, TraceFooter } from '../components/Shell';
import { Sprite, getEffectSprite } from '../components/Sprite';

const CATEGORIES: readonly ('All' | EffectCategory)[] = [
  'All',
  'Offense',
  'Control & Status',
  'Movement & Terrain',
  'Defense & Utility',
  'Beam Modifier',
  'Economy & Wand Meta',
];

export function EffectsOverviewPage() {
  const [category, setCategory] = useState<'All' | EffectCategory>('All');
  const [query, setQuery] = useState('');

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return EFFECTS.filter((eff) => {
      if (category !== 'All' && eff.category !== category) return false;
      if (!q) return true;
      const hay = `${eff.id} ${eff.nameEn} ${eff.namePt} ${eff.category} ${eff.summary}`.toLowerCase();
      return hay.includes(q);
    });
  }, [category, query]);

  return (
    <div className="overview-canvas">
      <header className="page-header">
        <div className="eyebrow">Reference · Catalog</div>
        <h1 className="page-title">All {EFFECTS.length} Wand Effects</h1>
        <p className="page-subtitle">
          Every Wand holds five sequential Effects sampled from this catalog of fifty. Select any
          Effect to read its full reveal trigger, sampling constraints, pseudocode, and quirks.
        </p>
      </header>

      <div className="filter-bar">
        <div className="filter-pills" role="tablist" aria-label="Filter Effects by category">
          {CATEGORIES.map((cat) => {
            const count =
              cat === 'All'
                ? EFFECTS.length
                : EFFECTS.filter((e) => e.category === cat).length;
            return (
              <button
                key={cat}
                type="button"
                role="tab"
                aria-selected={category === cat}
                className={`filter-pill ${category === cat ? 'active' : ''}`}
                onClick={() => setCategory(cat)}
              >
                {cat} ({count})
              </button>
            );
          })}
        </div>

        <div className="filter-input-wrap">
          <Search size={14} className="filter-input-icon" aria-hidden="true" />
          <input
            type="search"
            className="filter-input"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Filter by name, #id, or Portuguese..."
            aria-label="Filter Wand Effects"
          />
        </div>
      </div>

      {filtered.length === 0 ? (
        <p className="prose-p" style={{ color: 'var(--ink-muted)', padding: '2rem 0' }}>
          No Wand Effects match your current filter.
        </p>
      ) : (
        <div className="index-list">
          {filtered.map((eff) => (
            <Link key={eff.id} to={`/effects/${eff.id}`} className="index-row">
              <span className="index-row-num">#{eff.id}</span>
              <Sprite src={getEffectSprite(eff.id)} alt="" size={28} framed="sm" />
              <div className="index-row-body">
                <div className="index-row-top">
                  <span className="index-row-title">{eff.nameEn}</span>
                  <span className="index-row-pt">{eff.namePt}</span>
                  <span className="pill">{eff.category}</span>
                </div>
                <p className="index-row-summary">{eff.summary}</p>
              </div>
              <ArrowRight size={16} className="index-row-arrow" aria-hidden="true" />
            </Link>
          ))}
        </div>
      )}
    </div>
  );
}

const EFFECT_TOC = [
  { id: 'how-it-works', label: 'How It Works' },
  { id: 'reveal-and-logic', label: 'Reveal & Exact Logic' },
  { id: 'sampling', label: 'Sampling & Probability' },
  { id: 'quirks', label: 'Edge Cases & Quirks' },
  { id: 'strategy', label: 'How to Play With It' },
] as const;

export function EffectDetailPage() {
  const { id } = useParams<{ id: string }>();
  const numId = id !== undefined ? Number(id) : Number.NaN;
  const idx = EFFECTS.findIndex((e) => e.id === numId);
  const effect = idx >= 0 ? EFFECTS[idx] : undefined;

  if (!effect) {
    return (
      <div className="reading-article">
        <Link to="/effects" className="breadcrumb">
          <ArrowLeft size={14} aria-hidden="true" />
          <span>All {EFFECTS.length} Wand Effects</span>
        </Link>
        <h1 className="page-title">Effect not found</h1>
        <p className="prose-p" style={{ marginTop: '0.75rem' }}>
          No Wand Effect exists with ID <code>{id}</code>. Valid IDs run from <code>0</code> to{' '}
          <code>49</code>.
        </p>
      </div>
    );
  }

  const prev = idx > 0 ? EFFECTS[idx - 1] : undefined;
  const next = idx < EFFECTS.length - 1 ? EFFECTS[idx + 1] : undefined;

  return (
    <div className="reading-layout">
      <article className="reading-article">
        <Link to="/effects" className="breadcrumb">
          <ArrowLeft size={14} aria-hidden="true" />
          <span>All {EFFECTS.length} Wand Effects</span>
        </Link>

        <header className="detail-hero">
          <Sprite src={getEffectSprite(effect.id)} alt={effect.nameEn} size={48} framed="lg" />
          <div className="detail-hero-body">
            <div className="eyebrow">Wand Effect #{effect.id}</div>
            <h1 className="page-title" style={{ marginBottom: 0 }}>
              {effect.nameEn}
            </h1>
            <div className="bilingual-pt">{effect.namePt}</div>
            <div className="meta-row">
              <span className="pill pill-accent">{effect.category}</span>
              <span className="pill">Target: {effect.targetScope}</span>
            </div>
          </div>
        </header>

        <blockquote className="quote-card">
          <div className="quote-pt">“{effect.textPt}”</div>
          <div className="quote-en">{effect.textEn}</div>
        </blockquote>

        <section id="how-it-works" className="article-section">
          <h2 className="section-heading">
            <span className="section-num">1</span>
            <span>How It Works</span>
          </h2>
          <div className="prose-flow">
            {effect.explanation.map((p, i) => (
              <p key={i} className="prose-p">
                <RichText text={p} />
              </p>
            ))}
          </div>
        </section>

        <section id="reveal-and-logic" className="article-section">
          <h2 className="section-heading">
            <span className="section-num">2</span>
            <span>Reveal Condition &amp; Exact Logic</span>
          </h2>
          <div className="prose-flow">
            <aside className="callout callout-rule">
              <div className="callout-header">Reveal Condition</div>
              <div className="callout-body">
                <p>
                  <RichText text={effect.revealCondition} />
                </p>
              </div>
            </aside>
            <figure className="code-figure">
              <figcaption className="code-caption">Exact v1.10 Engine Pseudocode</figcaption>
              <pre>
                <code>{effect.pseudocode}</code>
              </pre>
            </figure>
          </div>
        </section>

        <section id="sampling" className="article-section">
          <h2 className="section-heading">
            <span className="section-num">3</span>
            <span>Sampling &amp; Probability</span>
          </h2>
          <p className="prose-p">
            <RichText text={effect.samplingNotes} />
          </p>
        </section>

        <section id="quirks" className="article-section">
          <h2 className="section-heading">
            <span className="section-num">4</span>
            <span>Edge Cases &amp; Quirks</span>
          </h2>
          <ul className="prose-list">
            {effect.quirks.map((item, i) => (
              <li key={i}>
                <RichText text={item} />
              </li>
            ))}
          </ul>
        </section>

        <section id="strategy" className="article-section">
          <h2 className="section-heading">
            <span className="section-num">5</span>
            <span>How to Play With It</span>
          </h2>
          <ul className="prose-list">
            {effect.strategy.map((item, i) => (
              <li key={i}>
                <RichText text={item} />
              </li>
            ))}
          </ul>
        </section>

        <TraceFooter traceIds={effect.traceIds} />

        <DetailPager
          prev={
            prev ? { to: `/effects/${prev.id}`, title: `#${prev.id} ${prev.nameEn}` } : undefined
          }
          next={
            next ? { to: `/effects/${next.id}`, title: `#${next.id} ${next.nameEn}` } : undefined
          }
        />
      </article>

      <TableOfContents items={EFFECT_TOC} />
    </div>
  );
}
