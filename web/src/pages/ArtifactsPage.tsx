import { useEffect } from 'react';
import { Link, useLocation, useParams } from 'react-router-dom';
import { ArrowLeft, ArrowRight } from 'lucide-react';
import { ARTIFACTS } from '../data/artifacts';
import { RichText } from '../components/RichText';
import { DetailPager, TableOfContents, TraceFooter } from '../components/Shell';
import {
  SoundButton,
  Sprite,
  getArtifactIcon,
  getArtifactSound,
  getArtifactSprite,
} from '../components/Sprite';

export function ArtifactsOverviewPage() {
  const totalUpgrades = ARTIFACTS.reduce((acc, a) => acc + a.upgrades.length, 0);

  return (
    <div className="overview-canvas">
      <header className="page-header">
        <div className="eyebrow">Reference · Milestone 2 Progression</div>
        <h1 className="page-title">
          All {ARTIFACTS.length} Artifacts &amp; {totalUpgrades} Upgrades
        </h1>
        <p className="page-subtitle">
          Earned by banking 5 Gems or entering the Secret Room, Artifacts persist across a Streak
          and queue once per Game. Select any Artifact to inspect its base rules and all 8 upgrades.
        </p>
      </header>

      <div className="index-list">
        {ARTIFACTS.map((artifact) => (
          <Link key={artifact.id} to={`/artifacts/${artifact.slug}`} className="index-row">
            <span className="index-row-num">#{artifact.id}</span>
            <Sprite src={getArtifactSprite(artifact.id)} alt="" size={30} framed="sm" />
            <div className="index-row-body">
              <div className="index-row-top">
                <span className="index-row-title">{artifact.nameEn}</span>
                <span className="index-row-pt">{artifact.namePt}</span>
                <span className="pill">{artifact.activation}</span>
                <span className="pill pill-accent">{artifact.upgrades.length} upgrades</span>
              </div>
              <p className="index-row-summary">{artifact.summary}</p>
            </div>
            <ArrowRight size={16} className="index-row-arrow" aria-hidden="true" />
          </Link>
        ))}
      </div>
    </div>
  );
}

const ARTIFACT_TOC = [
  { id: 'how-it-works', label: 'How It Works' },
  { id: 'exact-logic', label: 'Exact Logic' },
  { id: 'upgrades', label: 'All 8 Upgrades' },
  { id: 'quirks', label: 'Quirks & Edge Cases' },
  { id: 'strategy', label: 'Strategy' },
] as const;

export function ArtifactDetailPage() {
  const { id } = useParams<{ id: string }>();
  const { hash } = useLocation();
  const idx = ARTIFACTS.findIndex((a) => a.slug === id || String(a.id) === id);
  const artifact = idx >= 0 ? ARTIFACTS[idx] : undefined;

  useEffect(() => {
    if (!hash) return;
    const target = document.getElementById(hash.slice(1));
    if (target) {
      target.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  }, [hash, artifact?.id]);

  if (!artifact) {
    return (
      <div className="reading-article">
        <Link to="/artifacts" className="breadcrumb">
          <ArrowLeft size={14} aria-hidden="true" />
          <span>All {ARTIFACTS.length} Artifacts</span>
        </Link>
        <h1 className="page-title">Artifact not found</h1>
        <p className="prose-p" style={{ marginTop: '0.75rem' }}>
          No Artifact matches <code>{id}</code>.
        </p>
      </div>
    );
  }

  const prev = idx > 0 ? ARTIFACTS[idx - 1] : undefined;
  const next = idx < ARTIFACTS.length - 1 ? ARTIFACTS[idx + 1] : undefined;
  const sfxUrl = getArtifactSound(artifact.id);

  return (
    <div className="reading-layout">
      <article className="reading-article">
        <Link to="/artifacts" className="breadcrumb">
          <ArrowLeft size={14} aria-hidden="true" />
          <span>All {ARTIFACTS.length} Artifacts</span>
        </Link>

        <header className="detail-hero">
          <Sprite
            src={getArtifactSprite(artifact.id)}
            alt={artifact.nameEn}
            size={48}
            framed="lg"
          />
          <div className="detail-hero-body">
            <div className="eyebrow">Artifact #{artifact.id}</div>
            <h1 className="page-title" style={{ marginBottom: 0 }}>
              {artifact.nameEn}
            </h1>
            <div className="bilingual-pt">{artifact.namePt}</div>
            <div className="meta-row">
              <span className="pill pill-accent">{artifact.activation}</span>
              <span className="pill" style={{ gap: '0.4rem' }}>
                <Sprite src={getArtifactIcon(artifact.id)} alt="" size={14} />
                <span>{artifact.upgrades.length} Upgrades</span>
              </span>
              {sfxUrl && <SoundButton soundUrl={sfxUrl} label="Audition SFX" />}
            </div>
          </div>
        </header>

        <blockquote className="quote-card">
          <div className="quote-pt">“{artifact.textPt}”</div>
          <div className="quote-en">{artifact.textEn}</div>
        </blockquote>

        <section id="how-it-works" className="article-section">
          <h2 className="section-heading">
            <span className="section-num">1</span>
            <span>How It Works</span>
          </h2>
          <div className="prose-flow">
            {artifact.explanation.map((p, i) => (
              <p key={i} className="prose-p">
                <RichText text={p} />
              </p>
            ))}
          </div>
        </section>

        <section id="exact-logic" className="article-section">
          <h2 className="section-heading">
            <span className="section-num">2</span>
            <span>Exact Logic</span>
          </h2>
          <figure className="code-figure">
            <figcaption className="code-caption">Exact v1.10 Engine Pseudocode</figcaption>
            <pre>
              <code>{artifact.pseudocode}</code>
            </pre>
          </figure>
        </section>

        <section id="upgrades" className="article-section">
          <h2 className="section-heading">
            <span className="section-num">3</span>
            <span>All {artifact.upgrades.length} Upgrades</span>
          </h2>
          <div className="upgrade-list">
            {artifact.upgrades.map((upg) => (
              <div key={upg.id} id={`upgrade-${upg.id}`} className="upgrade-block">
                <div className="upgrade-block-head">
                  <span className="upgrade-block-id">#{upg.id}</span>
                  <span className="upgrade-block-title">{upg.nameEn}</span>
                  <span className="index-row-pt">{upg.namePt}</span>
                </div>
                <div className="upgrade-block-quote">
                  “{upg.textPt}” — {upg.textEn}
                </div>
                <p className="prose-p" style={{ fontSize: '1.01rem' }}>
                  <RichText text={upg.summary} />
                </p>
                {upg.note && (
                  <div className="upgrade-block-note">
                    <strong style={{ color: 'var(--accent)' }}>Note:</strong>{' '}
                    <RichText text={upg.note} />
                  </div>
                )}
              </div>
            ))}
          </div>
        </section>

        <section id="quirks" className="article-section">
          <h2 className="section-heading">
            <span className="section-num">4</span>
            <span>Quirks &amp; Edge Cases</span>
          </h2>
          <ul className="prose-list">
            {artifact.quirks.map((item, i) => (
              <li key={i}>
                <RichText text={item} />
              </li>
            ))}
          </ul>
        </section>

        <section id="strategy" className="article-section">
          <h2 className="section-heading">
            <span className="section-num">5</span>
            <span>Strategy</span>
          </h2>
          <ul className="prose-list">
            {artifact.strategy.map((item, i) => (
              <li key={i}>
                <RichText text={item} />
              </li>
            ))}
          </ul>
        </section>

        <TraceFooter traceIds={artifact.traceIds} />

        <DetailPager
          prev={
            prev
              ? { to: `/artifacts/${prev.slug}`, title: `#${prev.id} ${prev.nameEn}` }
              : undefined
          }
          next={
            next
              ? { to: `/artifacts/${next.slug}`, title: `#${next.id} ${next.nameEn}` }
              : undefined
          }
        />
      </article>

      <TableOfContents items={ARTIFACT_TOC} />
    </div>
  );
}
