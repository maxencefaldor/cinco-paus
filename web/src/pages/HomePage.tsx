import { Link } from 'react-router-dom';
import {
  ArrowRight,
  BookOpen,
  Crown,
  Gem,
  Sigma,
  Sparkles,
  Swords,
  Wand2,
} from 'lucide-react';
import { MECHANICS_CHAPTERS, ROOT_CHAPTER } from '../content';
import { cincoData, getAnimalSprite, spriteMap } from '../hooks/useWikiData';
import { DocBlockRenderer } from '../components/DocBlockRenderer';
import { PagerNav } from '../components/Layout';
import { Sprite } from '../components/Sprite';
import { TableOfContents } from '../components/TableOfContents';

export function HomePage() {
  const tocItems = ROOT_CHAPTER.sections.map((s) => ({
    id: s.id,
    heading: s.heading,
  }));

  const parityLabel = `${cincoData.meta.parityCount.toLocaleString()} / ${cincoData.meta.parityTotal.toLocaleString()}`;

  return (
    <div className="page-frame">
      <div className="page-content">
        {/* Hero Banner */}
        <section className="hero-banner mosaic-watermark">
          <div className="hero-top">
            <div className="hero-title-wrap">
              {spriteMap.title ? (
                <img
                  src={spriteMap.title}
                  alt="Cinco Paus"
                  className="pixel-sprite hero-logo"
                />
              ) : (
                <h1>Cinco Paus v1.10</h1>
              )}
              <div className="page-eyebrow" style={{ marginBottom: '0.4rem' }}>
                Expert Mastery Wiki · Formal Mathematical Atlas · v1.10 (1.91)
              </div>
              <p className="page-subtitle" style={{ marginTop: 0 }}>
                {ROOT_CHAPTER.summary}
              </p>
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.55rem', marginTop: '1rem' }}>
                <Link to="/mechanics/turn-pipeline" className="btn btn-accent">
                  <span>Start Mechanics Trunk</span>
                  <ArrowRight size={15} />
                </Link>
                <Link to="/theorems" className="btn">
                  <Sigma size={15} />
                  <span>7 Formal Theorems</span>
                </Link>
                <Link to="/effects" className="btn">
                  <Wand2 size={15} />
                  <span>50 Wand Effects</span>
                </Link>
              </div>
            </div>

            <div className="hero-sprites" aria-label="Official Cinco Paus cast">
              <Sprite src={spriteMap.wizard} alt="Wizard" size={40} fallbackText="W" />
              {[0, 1, 2, 3, 4].map((id) => (
                <Sprite
                  key={id}
                  src={getAnimalSprite(id)}
                  alt={`Animal ${id}`}
                  size={34}
                  fallbackText={`A${id}`}
                />
              ))}
            </div>
          </div>

          <div className="hero-stats">
            <div className="stat-tile">
              <div className="stat-value">{parityLabel}</div>
              <div className="stat-label">Oracle Live Parity</div>
            </div>
            <div className="stat-tile">
              <div className="stat-value">{cincoData.effects.length}</div>
              <div className="stat-label">Wand Effects</div>
            </div>
            <div className="stat-tile">
              <div className="stat-value">
                {cincoData.artifacts.length} / 80
              </div>
              <div className="stat-label">Artifacts &amp; Upgrades</div>
            </div>
            <div className="stat-tile">
              <div className="stat-value">
                {cincoData.animals.length} / {cincoData.animalUpgrades.length}
              </div>
              <div className="stat-label">Animals &amp; Streak</div>
            </div>
            <div className="stat-tile">
              <div className="stat-value">{cincoData.myths.length}</div>
              <div className="stat-label">Debunked Myths</div>
            </div>
          </div>
        </section>

        {/* Visual Knowledge Tree Cards */}
        <section aria-label="Knowledge Tree">
          <h2 id="knowledge-tree" style={{ marginTop: 0 }}>
            Knowledge Tree: Root → Trunk → Leaves → Playbook
          </h2>
          <div className="tree-grid">
            <Link to="/mechanics/turn-pipeline" className="tree-card">
              <div className="tree-card-head">
                <span className="badge badge-accent">Trunk · 7 Chapters</span>
                <BookOpen size={17} color="var(--accent)" />
              </div>
              <div className="tree-card-title">Core Engine Mechanics</div>
              <p className="tree-card-desc">
                Exact turn pipeline, HARDBAN/SOFTBAN sampling, beam geometry, Animal BFS AI, procedural Zone generation, 10-cap economy, and 50-Game Streak rules.
              </p>
            </Link>

            <Link to="/theorems" className="tree-card">
              <div className="tree-card-head">
                <span className="badge badge-purple">Proofs · Interactive</span>
                <Sigma size={17} color="var(--purple)" />
              </div>
              <div className="tree-card-title">7 Formal Theorems &amp; Calculators</div>
              <p className="tree-card-desc">
                Positional skew, Shannon EIG scouting, 3-HP blind-fire crossover, bipartite parity, 5× bag variance reduction, Zone 4 Collapse Paradox, and Streak math.
              </p>
            </Link>

            <Link to="/effects" className="tree-card">
              <div className="tree-card-head">
                <span className="badge badge-info">Leaves · 50 Entries</span>
                <Wand2 size={17} color="var(--info)" />
              </div>
              <div className="tree-card-title">All 50 Wand Effects</div>
              <p className="tree-card-desc">
                Bilingual PT/EN encyclopedia with exact slot probabilities, targeting scope (All Animals vs. Foes Only), K₆ clique membership, and clickable ban graphs.
              </p>
            </Link>

            <Link to="/artifacts" className="tree-card">
              <div className="tree-card-head">
                <span className="badge badge-warn">Leaves · 10 + 80</span>
                <Sparkles size={17} color="var(--warn)" />
              </div>
              <div className="tree-card-title">10 Artifacts &amp; 80 Upgrades</div>
              <p className="tree-card-desc">
                Every v1.10 Artifact base rule, active-tray ordering invariant, shared upgrade family filter, Gem-cost tags, and bit-exact synergy engines.
              </p>
            </Link>

            <Link to="/animals" className="tree-card">
              <div className="tree-card-head">
                <span className="badge badge-danger">Leaves · 5 + 20</span>
                <Swords size={17} color="var(--danger)" />
              </div>
              <div className="tree-card-title">Animals &amp; 20 Streak Upgrades</div>
              <p className="tree-card-desc">
                Wizard, Scarecrow, and all 5 Animals with official SFX auditions, AI edge cases, interactive Streak unlock calculator, and Off-LOS Wand breakdowns.
              </p>
            </Link>

            <Link to="/items" className="tree-card">
              <div className="tree-card-head">
                <span className="badge badge-good">Leaves · Economy</span>
                <Gem size={17} color="var(--good)" />
              </div>
              <div className="tree-card-title">Items, Secret Room &amp; 5-Gem Modals</div>
              <p className="tree-card-desc">
                All 5 floor items, deterministic zone_deck baseline, 5-Key Secret Room reward rules, 3-stage Gem progression, and live 5-bag card counter.
              </p>
            </Link>

            <Link to="/playbook" className="tree-card">
              <div className="tree-card-head">
                <span className="badge badge-accent">Mastery · Verified</span>
                <Crown size={17} color="var(--accent)" />
              </div>
              <div className="tree-card-title">Expert Playbook, 25 Myths &amp; Quirks</div>
              <p className="tree-card-desc">
                Actionable tactical checklists by game phase, 25 side-by-side debunked community myths with trace proofs, and field guide to bizarre v1.10 engine interactions.
              </p>
            </Link>
          </div>
        </section>

        {/* Quick Trunk Chapter Links */}
        <section style={{ marginBottom: '2rem' }}>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.45rem' }}>
            {MECHANICS_CHAPTERS.map((ch, idx) => (
              <Link
                key={ch.slug}
                to={`/mechanics/${ch.slug}`}
                className="btn btn-sm"
              >
                <span className="mono muted">0{idx + 1}</span>
                <span>{ch.title}</span>
              </Link>
            ))}
          </div>
        </section>

        {/* Root Overview Chapter Content */}
        <article>
          {ROOT_CHAPTER.sections.map((section) => (
            <section key={section.id} id={section.id}>
              <h2>{section.heading}</h2>
              {section.blocks.map((block, bIdx) => (
                <DocBlockRenderer key={`${section.id}-${bIdx}`} block={block} />
              ))}
            </section>
          ))}
        </article>

        <PagerNav currentPath="/" />
      </div>

      <TableOfContents
        items={[{ id: 'knowledge-tree', heading: 'Knowledge Tree' }, ...tocItems]}
      />
    </div>
  );
}
