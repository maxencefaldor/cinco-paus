import { useEffect } from 'react';
import { Link, useLocation, useParams } from 'react-router-dom';
import { ArrowLeft, ArrowRight } from 'lucide-react';
import { ITEMS, MODALS } from '../data/items';
import { RichText } from '../components/RichText';
import { DetailPager, TableOfContents, TraceFooter } from '../components/Shell';
import { Sprite, getItemSprite } from '../components/Sprite';

export function ItemsOverviewPage() {
  const { hash } = useLocation();
  const nonTreasures = ITEMS.filter((i) => !i.isTreasure);
  const treasures = ITEMS.filter((i) => i.isTreasure);

  useEffect(() => {
    if (!hash) return;
    const target = document.getElementById(hash.slice(1));
    if (target) {
      target.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  }, [hash]);

  return (
    <div className="overview-canvas">
      <header className="page-header">
        <div className="eyebrow">Reference · Economy &amp; Progression</div>
        <h1 className="page-title">Items &amp; Game Modals</h1>
        <p className="page-subtitle">
          Five floor pickups — one non-Treasure Key and four official Treasures — alongside the four
          choice modals triggered by 5 Gems or the Secret Room.
        </p>
      </header>

      <aside className="callout callout-rule" style={{ marginBottom: '2rem' }}>
        <div className="callout-header">Key vs. Treasure Distinction</div>
        <div className="callout-body">
          <p>
            Only <strong>Gem</strong>, <strong>Potion</strong>, <strong>Book</strong>, and{' '}
            <strong>Chest</strong> are official <em>Treasures</em> (<em>tesouros</em>). The{' '}
            <strong>Key</strong> is a floor Item, not a Treasure — it is never drawn from{' '}
            <code>zone_deck</code> or <code>extra_deck</code>, never counts against the 10-Treasure
            Zone cap, and is intentionally skipped by Wand Effect #35 (<em>Collection</em>).
          </p>
        </div>
      </aside>

      <section aria-labelledby="key-heading">
        <div className="home-section-head">
          <h2 id="key-heading" style={{ fontSize: '1.22rem' }}>
            The Key (Non-Treasure)
          </h2>
        </div>
        <div className="index-list">
          {nonTreasures.map((item) => (
            <Link key={item.slug} to={`/items/${item.slug}`} className="index-row">
              <Sprite src={getItemSprite(item.id)} alt="" size={30} framed="sm" />
              <div className="index-row-body">
                <div className="index-row-top">
                  <span className="index-row-title">{item.nameEn}</span>
                  <span className="index-row-pt">{item.namePt}</span>
                  <span className="pill">Non-Treasure</span>
                  <span className="pill pill-accent">{item.scoreValue}</span>
                </div>
                <p className="index-row-summary">{item.summary}</p>
              </div>
              <ArrowRight size={16} className="index-row-arrow" aria-hidden="true" />
            </Link>
          ))}
        </div>
      </section>

      <section className="home-section" aria-labelledby="treasures-heading">
        <div className="home-section-head">
          <h2 id="treasures-heading" style={{ fontSize: '1.22rem' }}>
            The {treasures.length} Official Treasures
          </h2>
        </div>
        <div className="index-list">
          {treasures.map((item) => (
            <Link key={item.slug} to={`/items/${item.slug}`} className="index-row">
              <Sprite src={getItemSprite(item.id)} alt="" size={30} framed="sm" />
              <div className="index-row-body">
                <div className="index-row-top">
                  <span className="index-row-title">{item.nameEn}</span>
                  <span className="index-row-pt">{item.namePt}</span>
                  <span className="pill">Treasure</span>
                  <span className="pill pill-accent">{item.scoreValue}</span>
                </div>
                <p className="index-row-summary">{item.summary}</p>
              </div>
              <ArrowRight size={16} className="index-row-arrow" aria-hidden="true" />
            </Link>
          ))}
        </div>
      </section>

      <section className="home-section" aria-labelledby="modals-heading">
        <div className="home-section-head">
          <h2 id="modals-heading" style={{ fontSize: '1.28rem' }}>
            The {MODALS.length} Game Modals
          </h2>
        </div>

        <div className="upgrade-list">
          {MODALS.map((modal) => (
            <article key={modal.id} id={`modal-${modal.id}`} className="upgrade-block">
              <div className="upgrade-block-head">
                <span className="upgrade-block-title" style={{ fontSize: '1.08rem' }}>
                  {modal.title}
                </span>
                <span className="index-row-pt">{modal.titlePt}</span>
                <span className="pill pill-accent">{modal.trigger}</span>
              </div>

              <div className="prose-flow" style={{ marginTop: '0.6rem' }}>
                {modal.explanation.map((p, i) => (
                  <p key={i} className="prose-p" style={{ fontSize: '1rem' }}>
                    <RichText text={p} />
                  </p>
                ))}

                {modal.choices.length > 0 && (
                  <ul className="prose-list" style={{ fontSize: '0.96rem' }}>
                    {modal.choices.map((c, i) => (
                      <li key={i}>
                        <strong>{c.label}:</strong> <RichText text={c.detail} />
                      </li>
                    ))}
                  </ul>
                )}

                {modal.quirks.length > 0 && (
                  <div className="upgrade-block-note">
                    <strong style={{ color: 'var(--accent)' }}>Key Details:</strong>
                    <ul
                      className="prose-list"
                      style={{ fontSize: '0.92rem', marginTop: '0.35rem', gap: '0.35rem' }}
                    >
                      {modal.quirks.map((q, i) => (
                        <li key={i}>
                          <RichText text={q} />
                        </li>
                      ))}
                    </ul>
                  </div>
                )}
              </div>
            </article>
          ))}
        </div>
      </section>
    </div>
  );
}

const ITEM_TOC = [
  { id: 'how-it-works', label: 'How It Works' },
  { id: 'exact-logic', label: 'Exact Logic' },
  { id: 'quirks', label: 'Quirks & Edge Cases' },
  { id: 'strategy', label: 'Strategy' },
] as const;

export function ItemDetailPage() {
  const { slug } = useParams<{ slug: string }>();
  const idx = ITEMS.findIndex((i) => i.slug === slug || String(i.id) === slug);
  const item = idx >= 0 ? ITEMS[idx] : undefined;

  if (!item) {
    return (
      <div className="reading-article">
        <Link to="/items" className="breadcrumb">
          <ArrowLeft size={14} aria-hidden="true" />
          <span>Items &amp; Modals</span>
        </Link>
        <h1 className="page-title">Item not found</h1>
        <p className="prose-p" style={{ marginTop: '0.75rem' }}>
          No floor Item matches <code>{slug}</code>.
        </p>
      </div>
    );
  }

  const prev = idx > 0 ? ITEMS[idx - 1] : undefined;
  const next = idx < ITEMS.length - 1 ? ITEMS[idx + 1] : undefined;

  return (
    <div className="reading-layout">
      <article className="reading-article">
        <Link to="/items" className="breadcrumb">
          <ArrowLeft size={14} aria-hidden="true" />
          <span>Items &amp; Modals</span>
        </Link>

        <header className="detail-hero">
          <Sprite src={getItemSprite(item.id)} alt={item.nameEn} size={48} framed="lg" />
          <div className="detail-hero-body">
            <div className="eyebrow">Floor Item #{item.id}</div>
            <h1 className="page-title" style={{ marginBottom: 0 }}>
              {item.nameEn}
            </h1>
            <div className="bilingual-pt">{item.namePt}</div>
            <div className="meta-row">
              <span className="pill pill-accent">
                {item.isTreasure ? 'Official Treasure' : 'Non-Treasure Item'}
              </span>
              <span className="pill">{item.scoreValue}</span>
            </div>
          </div>
        </header>

        <section id="how-it-works" className="article-section">
          <h2 className="section-heading">
            <span className="section-num">1</span>
            <span>How It Works</span>
          </h2>
          <div className="prose-flow">
            {item.explanation.map((p, i) => (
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
            <figcaption className="code-caption">Exact v1.10 Pickup Pseudocode</figcaption>
            <pre>
              <code>{item.pseudocode}</code>
            </pre>
          </figure>
        </section>

        <section id="quirks" className="article-section">
          <h2 className="section-heading">
            <span className="section-num">3</span>
            <span>Quirks &amp; Edge Cases</span>
          </h2>
          <ul className="prose-list">
            {item.quirks.map((q, i) => (
              <li key={i}>
                <RichText text={q} />
              </li>
            ))}
          </ul>
        </section>

        <section id="strategy" className="article-section">
          <h2 className="section-heading">
            <span className="section-num">4</span>
            <span>Strategy</span>
          </h2>
          <ul className="prose-list">
            {item.strategy.map((s, i) => (
              <li key={i}>
                <RichText text={s} />
              </li>
            ))}
          </ul>
        </section>

        <TraceFooter traceIds={item.traceIds} />

        <DetailPager
          prev={prev ? { to: `/items/${prev.slug}`, title: prev.nameEn } : undefined}
          next={next ? { to: `/items/${next.slug}`, title: next.nameEn } : undefined}
        />
      </article>

      <TableOfContents items={ITEM_TOC} />
    </div>
  );
}
