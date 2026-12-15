import { useMemo, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { ArrowLeft, ArrowRight, Search } from 'lucide-react';
import { CREATURES, STREAK_UPGRADES } from '../data/creatures';
import type { StreakUpgradeEntry } from '../data/types';
import { RichText } from '../components/RichText';
import { DetailPager, TableOfContents, TraceFooter } from '../components/Shell';
import {
  SoundButton,
  Sprite,
  getAnimalDieSound,
  getAnimalSound,
  getAnimalUpgradeSprite,
  getCreatureSprite,
} from '../components/Sprite';

function threatPillClass(threat: StreakUpgradeEntry['threat']): string {
  if (threat === 'High') return 'pill pill-high';
  if (threat === 'Medium') return 'pill pill-medium';
  return 'pill pill-low';
}

export function AnimalsOverviewPage() {
  const [kindFilter, setKindFilter] = useState<'All' | 'Wand' | 'Trait'>('All');
  const [query, setQuery] = useState('');

  const specialActors = useMemo(
    () => CREATURES.filter((c) => c.role !== 'Animal Species'),
    [],
  );
  const species = useMemo(
    () => CREATURES.filter((c) => c.role === 'Animal Species'),
    [],
  );

  const filteredUpgrades = useMemo(() => {
    const q = query.trim().toLowerCase();
    return STREAK_UPGRADES.filter((u) => {
      if (kindFilter !== 'All' && u.kind !== kindFilter) return false;
      if (!q) return true;
      const hay = `${u.id} ${u.nameEn} ${u.namePt} ${u.kind} ${u.threat} ${u.summary}`.toLowerCase();
      return hay.includes(q);
    });
  }, [kindFilter, query]);

  return (
    <div className="overview-canvas">
      <header className="page-header">
        <div className="eyebrow">Reference · Actors &amp; Streak Scaling</div>
        <h1 className="page-title">Animals &amp; Streak Upgrades</h1>
        <p className="page-subtitle">
          The Wizard, the Scarecrow, all five Animal species, and the twenty Streak upgrades that
          gradually grant Animals Wands and Traits across consecutive victories.
        </p>
      </header>

      <section aria-labelledby="actors-heading">
        <div className="home-section-head">
          <h2 id="actors-heading" style={{ fontSize: '1.25rem' }}>
            The Wizard &amp; The Scarecrow
          </h2>
        </div>
        <div className="index-list">
          {specialActors.map((actor) => (
            <Link key={actor.slug} to={`/animals/${actor.slug}`} className="index-row">
              <Sprite src={getCreatureSprite(actor.spriteKey)} alt="" size={30} framed="sm" />
              <div className="index-row-body">
                <div className="index-row-top">
                  <span className="index-row-title">{actor.nameEn}</span>
                  <span className="index-row-pt">{actor.namePt}</span>
                  <span className="pill">{actor.role}</span>
                  <span className="pill pill-accent">{actor.maxHp} HP</span>
                </div>
                <p className="index-row-summary">{actor.summary}</p>
              </div>
              <ArrowRight size={16} className="index-row-arrow" aria-hidden="true" />
            </Link>
          ))}
        </div>
      </section>

      <section className="home-section" aria-labelledby="species-heading">
        <div className="home-section-head">
          <h2 id="species-heading" style={{ fontSize: '1.25rem' }}>
            The {species.length} Animal Species
          </h2>
        </div>
        <div className="index-list">
          {species.map((animal) => (
            <Link key={animal.slug} to={`/animals/${animal.slug}`} className="index-row">
              <Sprite src={getCreatureSprite(animal.spriteKey)} alt="" size={30} framed="sm" />
              <div className="index-row-body">
                <div className="index-row-top">
                  <span className="index-row-title">{animal.nameEn}</span>
                  <span className="index-row-pt">{animal.namePt}</span>
                  <span className="pill pill-accent">{animal.maxHp} HP</span>
                </div>
                <p className="index-row-summary">{animal.summary}</p>
              </div>
              <ArrowRight size={16} className="index-row-arrow" aria-hidden="true" />
            </Link>
          ))}
        </div>
      </section>

      <section className="home-section" aria-labelledby="upgrades-heading">
        <div className="home-section-head">
          <h2 id="upgrades-heading" style={{ fontSize: '1.25rem' }}>
            The {STREAK_UPGRADES.length} Streak Animal Upgrades
          </h2>
        </div>

        <div className="filter-bar">
          <div className="filter-pills" role="tablist" aria-label="Filter Streak Upgrades">
            {(['All', 'Wand', 'Trait'] as const).map((kind) => {
              const count =
                kind === 'All'
                  ? STREAK_UPGRADES.length
                  : STREAK_UPGRADES.filter((u) => u.kind === kind).length;
              return (
                <button
                  key={kind}
                  type="button"
                  role="tab"
                  aria-selected={kindFilter === kind}
                  className={`filter-pill ${kindFilter === kind ? 'active' : ''}`}
                  onClick={() => setKindFilter(kind)}
                >
                  {kind} ({count})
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
              placeholder="Filter upgrades..."
              aria-label="Filter Streak Animal Upgrades"
            />
          </div>
        </div>

        {filteredUpgrades.length === 0 ? (
          <p className="prose-p" style={{ color: 'var(--ink-muted)', padding: '1.5rem 0' }}>
            No Streak Animal Upgrades match your filter.
          </p>
        ) : (
          <div className="index-list">
            {filteredUpgrades.map((upg) => (
              <Link key={upg.id} to={`/animals/upgrades/${upg.id}`} className="index-row">
                <span className="index-row-num">#{upg.id}</span>
                <Sprite src={getAnimalUpgradeSprite(upg.id)} alt="" size={26} framed="sm" />
                <div className="index-row-body">
                  <div className="index-row-top">
                    <span className="index-row-title">{upg.nameEn}</span>
                    <span className="index-row-pt">{upg.namePt}</span>
                    <span className="pill">{upg.kind}</span>
                    <span className={threatPillClass(upg.threat)}>{upg.threat} threat</span>
                  </div>
                  <p className="index-row-summary">{upg.summary}</p>
                </div>
                <ArrowRight size={16} className="index-row-arrow" aria-hidden="true" />
              </Link>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}

const CREATURE_TOC = [
  { id: 'how-it-behaves', label: 'How It Behaves' },
  { id: 'movement-combat', label: 'Movement & Combat' },
  { id: 'spawn-rates', label: 'Spawn Rates' },
  { id: 'quirks', label: 'Quirks & Interactions' },
  { id: 'strategy', label: 'Combat Strategy' },
] as const;

export function CreatureDetailPage() {
  const { slug } = useParams<{ slug: string }>();
  const idx = CREATURES.findIndex((c) => c.slug === slug);
  const creature = idx >= 0 ? CREATURES[idx] : undefined;

  if (!creature) {
    return (
      <div className="reading-article">
        <Link to="/animals" className="breadcrumb">
          <ArrowLeft size={14} aria-hidden="true" />
          <span>Animals &amp; Streak Upgrades</span>
        </Link>
        <h1 className="page-title">Actor not found</h1>
        <p className="prose-p" style={{ marginTop: '0.75rem' }}>
          No actor matches <code>{slug}</code>.
        </p>
      </div>
    );
  }

  const prev = idx > 0 ? CREATURES[idx - 1] : undefined;
  const next = idx < CREATURES.length - 1 ? CREATURES[idx + 1] : undefined;
  const hitSfx = creature.animalId !== null ? getAnimalSound(creature.animalId) : undefined;
  const dieSfx = creature.animalId !== null ? getAnimalDieSound(creature.animalId) : undefined;

  return (
    <div className="reading-layout">
      <article className="reading-article">
        <Link to="/animals" className="breadcrumb">
          <ArrowLeft size={14} aria-hidden="true" />
          <span>Animals &amp; Streak Upgrades</span>
        </Link>

        <header className="detail-hero">
          <Sprite
            src={getCreatureSprite(creature.spriteKey)}
            alt={creature.nameEn}
            size={48}
            framed="lg"
          />
          <div className="detail-hero-body">
            <div className="eyebrow">{creature.role}</div>
            <h1 className="page-title" style={{ marginBottom: 0 }}>
              {creature.nameEn}
            </h1>
            <div className="bilingual-pt">{creature.namePt}</div>
            <div className="meta-row">
              <span className="pill pill-accent">Max Health: {creature.maxHp} HP</span>
              {creature.animalId !== null && (
                <span className="pill">Species #{creature.animalId}</span>
              )}
              {hitSfx && <SoundButton soundUrl={hitSfx} label="Hit SFX" />}
              {dieSfx && <SoundButton soundUrl={dieSfx} label="Defeat SFX" />}
            </div>
          </div>
        </header>

        {(creature.textPt || creature.textEn) && (
          <blockquote className="quote-card">
            {creature.textPt && <div className="quote-pt">“{creature.textPt}”</div>}
            {creature.textEn && <div className="quote-en">{creature.textEn}</div>}
          </blockquote>
        )}

        <section id="how-it-behaves" className="article-section">
          <h2 className="section-heading">
            <span className="section-num">1</span>
            <span>How It Behaves</span>
          </h2>
          <div className="prose-flow">
            {creature.explanation.map((p, i) => (
              <p key={i} className="prose-p">
                <RichText text={p} />
              </p>
            ))}
          </div>
        </section>

        <section id="movement-combat" className="article-section">
          <h2 className="section-heading">
            <span className="section-num">2</span>
            <span>Movement &amp; Combat Logic</span>
          </h2>
          <figure className="code-figure">
            <figcaption className="code-caption">Exact v1.10 Engine Pseudocode</figcaption>
            <pre>
              <code>{creature.behaviorPseudocode}</code>
            </pre>
          </figure>
        </section>

        <section id="spawn-rates" className="article-section">
          <h2 className="section-heading">
            <span className="section-num">3</span>
            <span>Spawn Rates</span>
          </h2>
          <div className="prose-flow">
            {creature.spawnProfile.prose.map((p, i) => (
              <p key={i} className="prose-p">
                <RichText text={p} />
              </p>
            ))}

            {creature.spawnProfile.byZone && creature.spawnProfile.byZone.length > 0 && (
              <figure className="table-figure">
                <div className="table-scroll">
                  <table className="editorial-table">
                    <thead>
                      <tr>
                        <th>Zone</th>
                        <th>Count per Wave</th>
                      </tr>
                    </thead>
                    <tbody>
                      {creature.spawnProfile.byZone.map((row) => (
                        <tr key={row.zone}>
                          <td>{row.zone}</td>
                          <td>
                            <RichText text={row.count} />
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </figure>
            )}
          </div>
        </section>

        <section id="quirks" className="article-section">
          <h2 className="section-heading">
            <span className="section-num">4</span>
            <span>Quirks &amp; Interactions</span>
          </h2>
          <ul className="prose-list">
            {creature.quirks.map((item, i) => (
              <li key={i}>
                <RichText text={item} />
              </li>
            ))}
          </ul>
        </section>

        <section id="strategy" className="article-section">
          <h2 className="section-heading">
            <span className="section-num">5</span>
            <span>Combat Strategy</span>
          </h2>
          <ul className="prose-list">
            {creature.strategy.map((item, i) => (
              <li key={i}>
                <RichText text={item} />
              </li>
            ))}
          </ul>
        </section>

        <TraceFooter traceIds={creature.traceIds} />

        <DetailPager
          prev={prev ? { to: `/animals/${prev.slug}`, title: prev.nameEn } : undefined}
          next={next ? { to: `/animals/${next.slug}`, title: next.nameEn } : undefined}
        />
      </article>

      <TableOfContents items={CREATURE_TOC} />
    </div>
  );
}

const UPGRADE_TOC = [
  { id: 'how-it-works', label: 'How It Works' },
  { id: 'trigger-logic', label: 'Exact Trigger & Logic' },
  { id: 'quirks', label: 'Edge Cases & Quirks' },
  { id: 'counterplay', label: 'Counterplay' },
] as const;

export function StreakUpgradeDetailPage() {
  const { id } = useParams<{ id: string }>();
  const numId = id !== undefined ? Number(id) : Number.NaN;
  const idx = STREAK_UPGRADES.findIndex((u) => u.id === numId);
  const upgrade = idx >= 0 ? STREAK_UPGRADES[idx] : undefined;

  if (!upgrade) {
    return (
      <div className="reading-article">
        <Link to="/animals" className="breadcrumb">
          <ArrowLeft size={14} aria-hidden="true" />
          <span>Animals &amp; Streak Upgrades</span>
        </Link>
        <h1 className="page-title">Streak Upgrade not found</h1>
        <p className="prose-p" style={{ marginTop: '0.75rem' }}>
          No Streak Animal Upgrade exists with ID <code>{id}</code>. Valid IDs run from{' '}
          <code>0</code> to <code>19</code>.
        </p>
      </div>
    );
  }

  const prev = idx > 0 ? STREAK_UPGRADES[idx - 1] : undefined;
  const next = idx < STREAK_UPGRADES.length - 1 ? STREAK_UPGRADES[idx + 1] : undefined;

  return (
    <div className="reading-layout">
      <article className="reading-article">
        <Link to="/animals" className="breadcrumb">
          <ArrowLeft size={14} aria-hidden="true" />
          <span>Animals &amp; Streak Upgrades</span>
        </Link>

        <header className="detail-hero">
          <Sprite
            src={getAnimalUpgradeSprite(upgrade.id)}
            alt={upgrade.nameEn}
            size={44}
            framed="lg"
          />
          <div className="detail-hero-body">
            <div className="eyebrow">Streak Animal Upgrade #{upgrade.id}</div>
            <h1 className="page-title" style={{ marginBottom: 0 }}>
              {upgrade.nameEn}
            </h1>
            <div className="bilingual-pt">{upgrade.namePt}</div>
            <div className="meta-row">
              <span className="pill pill-accent">{upgrade.kind}</span>
              <span className={threatPillClass(upgrade.threat)}>{upgrade.threat} threat</span>
            </div>
          </div>
        </header>

        <blockquote className="quote-card">
          <div className="quote-pt">“{upgrade.textPt}”</div>
          <div className="quote-en">{upgrade.textEn}</div>
        </blockquote>

        <section id="how-it-works" className="article-section">
          <h2 className="section-heading">
            <span className="section-num">1</span>
            <span>How It Works</span>
          </h2>
          <div className="prose-flow">
            {upgrade.explanation.map((p, i) => (
              <p key={i} className="prose-p">
                <RichText text={p} />
              </p>
            ))}
          </div>
        </section>

        <section id="trigger-logic" className="article-section">
          <h2 className="section-heading">
            <span className="section-num">2</span>
            <span>Exact Trigger &amp; Logic</span>
          </h2>
          <figure className="code-figure">
            <figcaption className="code-caption">Exact v1.10 Engine Pseudocode</figcaption>
            <pre>
              <code>{upgrade.pseudocode}</code>
            </pre>
          </figure>
        </section>

        <section id="quirks" className="article-section">
          <h2 className="section-heading">
            <span className="section-num">3</span>
            <span>Edge Cases &amp; Quirks</span>
          </h2>
          <ul className="prose-list">
            {upgrade.quirks.map((item, i) => (
              <li key={i}>
                <RichText text={item} />
              </li>
            ))}
          </ul>
        </section>

        <section id="counterplay" className="article-section">
          <h2 className="section-heading">
            <span className="section-num">4</span>
            <span>Counterplay</span>
          </h2>
          <ul className="prose-list">
            {upgrade.counterplay.map((item, i) => (
              <li key={i}>
                <RichText text={item} />
              </li>
            ))}
          </ul>
        </section>

        <TraceFooter traceIds={upgrade.traceIds} />

        <DetailPager
          prev={
            prev
              ? { to: `/animals/upgrades/${prev.id}`, title: `#${prev.id} ${prev.nameEn}` }
              : undefined
          }
          next={
            next
              ? { to: `/animals/upgrades/${next.id}`, title: `#${next.id} ${next.nameEn}` }
              : undefined
          }
        />
      </article>

      <TableOfContents items={UPGRADE_TOC} />
    </div>
  );
}
