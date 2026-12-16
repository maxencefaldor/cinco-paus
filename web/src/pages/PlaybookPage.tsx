import { useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { ArrowLeft, ArrowRight, Compass } from 'lucide-react';
import { PLAYBOOK_PHASES, PLAYBOOK_TACTICS } from '../data/playbook';
import type { PlaybookPhase } from '../data/types';
import { BlockRenderer } from '../components/BlockRenderer';
import { RichText } from '../components/RichText';
import { DetailPager, TableOfContents, TraceFooter } from '../components/Shell';

type PhaseFilter = 'All' | PlaybookPhase;

export function PlaybookOverviewPage() {
  const [phase, setPhase] = useState<PhaseFilter>('All');

  const visiblePhases: readonly PlaybookPhase[] =
    phase === 'All' ? PLAYBOOK_PHASES : [phase];

  return (
    <div className="overview-canvas">
      <header className="page-header">
        <div className="eyebrow">Mastery · Quantitative Strategy &amp; Counterplay</div>
        <h1 className="page-title">Expert Playbook</h1>
        <p className="page-subtitle">
          Thirty non-obvious, empirically verified tactics for high-level Cinco Paus v1.10 play —
          spanning Shannon-optimal scouting, bipartite combat parity, deck card-counting, Artifact
          queue engineering, and 50-Game Streak survival. Click any tactic for the full intuition,
          math, board diagrams, and execution checklist.
        </p>
      </header>

      <div className="filter-bar">
        <div className="filter-pills" role="tablist" aria-label="Filter tactics by phase">
          <button
            type="button"
            role="tab"
            aria-selected={phase === 'All'}
            className={`filter-pill ${phase === 'All' ? 'active' : ''}`}
            onClick={() => setPhase('All')}
          >
            All ({PLAYBOOK_TACTICS.length})
          </button>
          {PLAYBOOK_PHASES.map((p) => {
            const count = PLAYBOOK_TACTICS.filter((t) => t.phase === p).length;
            return (
              <button
                key={p}
                type="button"
                role="tab"
                aria-selected={phase === p}
                className={`filter-pill ${phase === p ? 'active' : ''}`}
                onClick={() => setPhase(p)}
              >
                {p} ({count})
              </button>
            );
          })}
        </div>
      </div>

      {visiblePhases.map((groupPhase, groupIdx) => {
        const items = PLAYBOOK_TACTICS.filter((t) => t.phase === groupPhase);
        return (
          <section
            key={groupPhase}
            className={groupIdx > 0 ? 'home-section' : undefined}
            aria-labelledby={`phase-${groupIdx}`}
          >
            <div className="home-section-head">
              <h2 id={`phase-${groupIdx}`} style={{ fontSize: '1.22rem' }}>
                {groupPhase}
              </h2>
              <span style={{ fontSize: '0.8rem', color: 'var(--ink-muted)' }}>
                {items.length} tactics
              </span>
            </div>
            <div className="index-list">
              {items.map((tactic) => {
                const num = PLAYBOOK_TACTICS.indexOf(tactic) + 1;
                return (
                  <Link
                    key={tactic.slug}
                    to={`/playbook/${tactic.slug}`}
                    className="index-row"
                  >
                    <span className="index-row-num">{String(num).padStart(2, '0')}</span>
                    <div className="index-row-body">
                      <div className="index-row-top">
                        <span className="index-row-title">{tactic.title}</span>
                        <span className="pill pill-accent">{tactic.headlineStat}</span>
                      </div>
                      <p className="index-row-summary">
                        <RichText text={tactic.rule} />
                      </p>
                    </div>
                    <ArrowRight size={16} className="index-row-arrow" aria-hidden="true" />
                  </Link>
                );
              })}
            </div>
          </section>
        );
      })}
    </div>
  );
}

const TACTIC_TOC = [
  { id: 'core-rule', label: 'The Core Rule' },
  { id: 'why-it-works', label: 'Background & Intuition' },
  { id: 'exact-proof', label: 'Exact Math & Mechanics' },
  { id: 'in-practice', label: 'How to Apply It In-Game' },
] as const;

export function PlaybookDetailPage() {
  const { slug } = useParams<{ slug: string }>();
  const idx = PLAYBOOK_TACTICS.findIndex((t) => t.slug === slug);
  const tactic = idx >= 0 ? PLAYBOOK_TACTICS[idx] : undefined;

  if (!tactic) {
    return (
      <div className="reading-article">
        <Link to="/playbook" className="breadcrumb">
          <ArrowLeft size={14} aria-hidden="true" />
          <span>Expert Playbook</span>
        </Link>
        <h1 className="page-title">Tactic not found</h1>
        <p className="prose-p" style={{ marginTop: '0.75rem' }}>
          No playbook entry matches <code>{slug}</code>.
        </p>
      </div>
    );
  }

  const prev = idx > 0 ? PLAYBOOK_TACTICS[idx - 1] : undefined;
  const next = idx < PLAYBOOK_TACTICS.length - 1 ? PLAYBOOK_TACTICS[idx + 1] : undefined;

  return (
    <div className="reading-layout">
      <article className="reading-article">
        <Link to="/playbook" className="breadcrumb">
          <ArrowLeft size={14} aria-hidden="true" />
          <span>Expert Playbook · {tactic.phase}</span>
        </Link>

        <header className="page-header">
          <div className="eyebrow">
            <span>
              Tactic #{String(idx + 1).padStart(2, '0')} · {tactic.phase}
            </span>
            <span aria-hidden="true">·</span>
            <span className="pill pill-accent">{tactic.headlineStat}</span>
          </div>
          <h1 className="page-title">{tactic.title}</h1>
        </header>

        <section id="core-rule" className="article-section" style={{ marginTop: '0.5rem' }}>
          <aside className="callout callout-rule">
            <div className="callout-header">
              <Compass size={15} aria-hidden="true" />
              <span>The Core Rule</span>
            </div>
            <div className="callout-body">
              <p>
                <RichText text={tactic.rule} />
              </p>
            </div>
          </aside>
        </section>

        <section id="why-it-works" className="article-section">
          <h2 className="section-heading">
            <span className="section-num">1</span>
            <span>Background &amp; Intuition</span>
          </h2>
          <div className="prose-flow">
            {tactic.whyItWorks.map((p, i) => (
              <p key={i} className="prose-p">
                <RichText text={p} />
              </p>
            ))}
          </div>
        </section>

        <section id="exact-proof" className="article-section">
          <h2 className="section-heading">
            <span className="section-num">2</span>
            <span>Exact Math &amp; Engine Mechanics</span>
          </h2>
          <BlockRenderer blocks={tactic.proofBlocks} />
        </section>

        <section id="in-practice" className="article-section">
          <h2 className="section-heading">
            <span className="section-num">3</span>
            <span>How to Apply It In-Game</span>
          </h2>
          <ul className="prose-list">
            {tactic.inPractice.map((item, i) => (
              <li key={i}>
                <RichText text={item} />
              </li>
            ))}
          </ul>
        </section>

        <TraceFooter traceIds={tactic.traceIds} />

        <DetailPager
          prev={prev ? { to: `/playbook/${prev.slug}`, title: prev.title } : undefined}
          next={
            next
              ? { to: `/playbook/${next.slug}`, title: next.title }
              : { to: '/theorems', title: 'Formal Mathematical Theorems' }
          }
        />
      </article>

      <TableOfContents items={TACTIC_TOC} />
    </div>
  );
}
