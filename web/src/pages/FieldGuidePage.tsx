import { useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { ArrowLeft, ArrowRight } from 'lucide-react';
import { MYTHS, WEIRD_SITUATIONS } from '../data/fieldGuide';
import { RichText } from '../components/RichText';
import { DetailPager, TableOfContents, TraceFooter } from '../components/Shell';

type FieldTab = 'all' | 'myths' | 'weird';

export function FieldGuideOverviewPage() {
  const [tab, setTab] = useState<FieldTab>('all');

  return (
    <div className="overview-canvas">
      <header className="page-header">
        <div className="eyebrow">Field Guide · Edge Cases &amp; Corrections</div>
        <h1 className="page-title">Myths &amp; Weird Situations</h1>
        <p className="page-subtitle">
          Widespread misconceptions corrected against live v1.10 behavior, paired with step-by-step
          board walkthroughs of Cinco Paus&apos;s most surprising interactions.
        </p>
      </header>

      <div className="filter-bar">
        <div className="filter-pills" role="tablist" aria-label="Filter Field Guide">
          <button
            type="button"
            role="tab"
            aria-selected={tab === 'all'}
            className={`filter-pill ${tab === 'all' ? 'active' : ''}`}
            onClick={() => setTab('all')}
          >
            All ({MYTHS.length + WEIRD_SITUATIONS.length})
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={tab === 'myths'}
            className={`filter-pill ${tab === 'myths' ? 'active' : ''}`}
            onClick={() => setTab('myths')}
          >
            Common Misconceptions ({MYTHS.length})
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={tab === 'weird'}
            className={`filter-pill ${tab === 'weird' ? 'active' : ''}`}
            onClick={() => setTab('weird')}
          >
            Weird Situations ({WEIRD_SITUATIONS.length})
          </button>
        </div>
      </div>

      {(tab === 'all' || tab === 'myths') && (
        <section aria-labelledby="myths-heading">
          <div className="home-section-head">
            <h2 id="myths-heading" style={{ fontSize: '1.25rem' }}>
              Common Misconceptions
            </h2>
          </div>
          <div className="index-list">
            {MYTHS.map((myth) => (
              <Link
                key={myth.slug}
                to={`/field-guide/myths/${myth.slug}`}
                className="index-row"
              >
                <div className="index-row-body">
                  <div className="index-row-top">
                    <span className="pill pill-accent">{myth.topic}</span>
                    <span className="index-row-title">
                      <RichText text={myth.title} />
                    </span>
                  </div>
                  <p className="index-row-summary">
                    <RichText text={myth.hook} />
                  </p>
                </div>
                <ArrowRight size={16} className="index-row-arrow" aria-hidden="true" />
              </Link>
            ))}
          </div>
        </section>
      )}

      {(tab === 'all' || tab === 'weird') && (
        <section
          className={tab === 'all' ? 'home-section' : undefined}
          aria-labelledby="weird-heading"
        >
          <div className="home-section-head">
            <h2 id="weird-heading" style={{ fontSize: '1.25rem' }}>
              Weird Situations
            </h2>
          </div>
          <div className="index-list">
            {WEIRD_SITUATIONS.map((entry) => (
              <Link
                key={entry.slug}
                to={`/field-guide/weird/${entry.slug}`}
                className="index-row"
              >
                <div className="index-row-body">
                  <div className="index-row-top">
                    <span className="pill">{entry.category}</span>
                    <span className="index-row-title">
                      <RichText text={entry.title} />
                    </span>
                  </div>
                  <p className="index-row-summary">
                    <RichText text={entry.hook} />
                  </p>
                </div>
                <ArrowRight size={16} className="index-row-arrow" aria-hidden="true" />
              </Link>
            ))}
          </div>
        </section>
      )}
    </div>
  );
}

const MYTH_TOC = [
  { id: 'comparison', label: 'Myth vs. Reality' },
  { id: 'background', label: 'Background & Explanation' },
  { id: 'under-the-hood', label: 'Under the Hood' },
  { id: 'how-to-use', label: 'How to Use It' },
] as const;

export function MythDetailPage() {
  const { slug } = useParams<{ slug: string }>();
  const idx = MYTHS.findIndex((m) => m.slug === slug);
  const myth = idx >= 0 ? MYTHS[idx] : undefined;

  if (!myth) {
    return (
      <div className="reading-article">
        <Link to="/field-guide" className="breadcrumb">
          <ArrowLeft size={14} aria-hidden="true" />
          <span>Field Guide</span>
        </Link>
        <h1 className="page-title">Entry not found</h1>
        <p className="prose-p" style={{ marginTop: '0.75rem' }}>
          No misconception matches <code>{slug}</code>.
        </p>
      </div>
    );
  }

  const prev = idx > 0 ? MYTHS[idx - 1] : undefined;
  const next = idx < MYTHS.length - 1 ? MYTHS[idx + 1] : undefined;
  const isCodeSnippet = myth.underTheHood.includes('\n');

  return (
    <div className="reading-layout">
      <article className="reading-article">
        <Link to="/field-guide" className="breadcrumb">
          <ArrowLeft size={14} aria-hidden="true" />
          <span>Field Guide · Myths &amp; Weird Situations</span>
        </Link>

        <header className="page-header">
          <div className="eyebrow">Common Misconception · {myth.topic}</div>
          <h1 className="page-title">
            <RichText text={myth.title} />
          </h1>
          <p className="page-subtitle">
            <RichText text={myth.hook} />
          </p>
        </header>

        <section id="comparison" className="contrast-grid" aria-label="Common belief versus actual rule">
          <div className="contrast-panel belief">
            <div className="contrast-label">What People Usually Think</div>
            <p>
              <RichText text={myth.commonBelief} />
            </p>
          </div>
          <div className="contrast-panel truth">
            <div className="contrast-label">What Actually Happens in v1.10</div>
            <p>
              <RichText text={myth.actualRule} />
            </p>
          </div>
        </section>

        <section id="background" className="article-section">
          <h2 className="section-heading">
            <span className="section-num">1</span>
            <span>Background &amp; Full Explanation</span>
          </h2>
          <div className="prose-flow">
            {myth.background.map((p, i) => (
              <p key={i} className="prose-p">
                <RichText text={p} />
              </p>
            ))}
          </div>
        </section>

        <section id="under-the-hood" className="article-section">
          <h2 className="section-heading">
            <span className="section-num">2</span>
            <span>Under the Hood</span>
          </h2>
          {isCodeSnippet ? (
            <figure className="code-figure">
              <figcaption className="code-caption">Exact v1.10 Rule</figcaption>
              <pre>
                <code>{myth.underTheHood}</code>
              </pre>
            </figure>
          ) : (
            <p className="prose-p">
              <RichText text={myth.underTheHood} />
            </p>
          )}
        </section>

        <section id="how-to-use" className="article-section">
          <h2 className="section-heading">
            <span className="section-num">3</span>
            <span>How to Use It</span>
          </h2>
          <aside className="callout callout-insight">
            <div className="callout-header">Practical Takeaway</div>
            <div className="callout-body">
              <p>
                <RichText text={myth.howToUseIt} />
              </p>
            </div>
          </aside>
        </section>

        <TraceFooter traceIds={myth.traceIds} />

        <DetailPager
          prev={prev ? { to: `/field-guide/myths/${prev.slug}`, title: prev.title } : undefined}
          next={next ? { to: `/field-guide/myths/${next.slug}`, title: next.title } : undefined}
        />
      </article>

      <TableOfContents items={MYTH_TOC} />
    </div>
  );
}

const WEIRD_TOC = [
  { id: 'setup', label: 'Imagine This Board' },
  { id: 'outcome', label: 'Expected vs. Actual' },
  { id: 'why', label: 'Why the Engine Does This' },
  { id: 'takeaway', label: 'Tactical Takeaway' },
] as const;

export function WeirdSituationDetailPage() {
  const { slug } = useParams<{ slug: string }>();
  const idx = WEIRD_SITUATIONS.findIndex((w) => w.slug === slug);
  const entry = idx >= 0 ? WEIRD_SITUATIONS[idx] : undefined;

  if (!entry) {
    return (
      <div className="reading-article">
        <Link to="/field-guide" className="breadcrumb">
          <ArrowLeft size={14} aria-hidden="true" />
          <span>Field Guide</span>
        </Link>
        <h1 className="page-title">Walkthrough not found</h1>
        <p className="prose-p" style={{ marginTop: '0.75rem' }}>
          No weird situation matches <code>{slug}</code>.
        </p>
      </div>
    );
  }

  const prev = idx > 0 ? WEIRD_SITUATIONS[idx - 1] : undefined;
  const next = idx < WEIRD_SITUATIONS.length - 1 ? WEIRD_SITUATIONS[idx + 1] : undefined;

  return (
    <div className="reading-layout">
      <article className="reading-article">
        <Link to="/field-guide" className="breadcrumb">
          <ArrowLeft size={14} aria-hidden="true" />
          <span>Field Guide · Myths &amp; Weird Situations</span>
        </Link>

        <header className="page-header">
          <div className="eyebrow">Weird Situation · {entry.category}</div>
          <h1 className="page-title">
            <RichText text={entry.title} />
          </h1>
          <p className="page-subtitle">
            <RichText text={entry.hook} />
          </p>
        </header>

        <section id="setup" className="article-section">
          <h2 className="section-heading">
            <span className="section-num">1</span>
            <span>Imagine This Board</span>
          </h2>
          <div className="prose-flow">
            {entry.setup.map((p, i) => (
              <p key={i} className="prose-p">
                <RichText text={p} />
              </p>
            ))}
          </div>
        </section>

        <section id="outcome" className="article-section">
          <h2 className="section-heading">
            <span className="section-num">2</span>
            <span>Expected vs. Actual</span>
          </h2>
          <div className="contrast-grid" style={{ marginBottom: 0 }}>
            <div className="contrast-panel belief">
              <div className="contrast-label">What You&apos;d Expect</div>
              <p>
                <RichText text={entry.expected} />
              </p>
            </div>
            <div className="contrast-panel truth">
              <div className="contrast-label">What Actually Happens</div>
              <p>
                <RichText text={entry.actual} />
              </p>
            </div>
          </div>
        </section>

        <section id="why" className="article-section">
          <h2 className="section-heading">
            <span className="section-num">3</span>
            <span>Why the Engine Does This</span>
          </h2>
          <div className="prose-flow">
            {entry.whyItHappens.map((p, i) => (
              <p key={i} className="prose-p">
                <RichText text={p} />
              </p>
            ))}
            {entry.pseudocode && (
              <figure className="code-figure">
                <figcaption className="code-caption">Engine Pseudocode</figcaption>
                <pre>
                  <code>{entry.pseudocode}</code>
                </pre>
              </figure>
            )}
          </div>
        </section>

        <section id="takeaway" className="article-section">
          <h2 className="section-heading">
            <span className="section-num">4</span>
            <span>Tactical Takeaway</span>
          </h2>
          <aside className="callout callout-insight">
            <div className="callout-header">Expert Lesson</div>
            <div className="callout-body">
              <p>
                <RichText text={entry.takeaway} />
              </p>
            </div>
          </aside>
        </section>

        <TraceFooter traceIds={entry.traceIds} />

        <DetailPager
          prev={prev ? { to: `/field-guide/weird/${prev.slug}`, title: prev.title } : undefined}
          next={next ? { to: `/field-guide/weird/${next.slug}`, title: next.title } : undefined}
        />
      </article>

      <TableOfContents items={WEIRD_TOC} />
    </div>
  );
}
