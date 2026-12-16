import { Link } from 'react-router-dom';
import { ArrowRight } from 'lucide-react';
import { CHAPTERS } from '../data/chapters';
import { EFFECTS } from '../data/effects';
import { ARTIFACTS } from '../data/artifacts';
import { CREATURES, STREAK_UPGRADES } from '../data/creatures';
import { ITEMS, MODALS } from '../data/items';
import { MYTHS, WEIRD_SITUATIONS } from '../data/fieldGuide';
import { PLAYBOOK_TACTICS } from '../data/playbook';
import { THEOREMS } from '../data/theorems';
import { OFFICIAL_ASSETS, Sprite, getArtifactSprite, getCreatureSprite, getEffectSprite, getItemSprite } from '../components/Sprite';

const RULE_OF_FIVE = [
  {
    num: '5 × 5',
    label: 'Wands & Effects',
    note: 'Five Wands, each holding five hidden Effects drawn from a pool of 50.',
  },
  {
    num: '5 Zones',
    label: 'Rooms per Game',
    note: 'Five 5×5 boards with distinct Wall densities, plus an optional Secret Room.',
  },
  {
    num: '5 Gems',
    label: 'Artifact Offer',
    note: 'Bank 5 Gems to claim an Artifact, upgrade one, or open a bonus reward.',
  },
  {
    num: '5 Keys',
    label: 'Secret Door',
    note: 'Save 5 spare Keys to unlock the Secret Room without advancing the Zone.',
  },
  {
    num: '5 HP',
    label: 'Wizard Health',
    note: 'Max 5 Health carried across all five Zones — every point of tempo matters.',
  },
] as const;

export function HomePage() {
  const orderedChapters = [...CHAPTERS].sort((a, b) => a.order - b.order);
  const totalArtifactUpgrades = ARTIFACTS.reduce((acc, a) => acc + a.upgrades.length, 0);

  return (
    <div className="overview-canvas">
      <header className="home-hero">
        <div className="home-hero-top">
          <img
            src={OFFICIAL_ASSETS.title}
            alt="Cinco Paus"
            className="pixel-art home-title-img"
          />
          <div>
            <div className="eyebrow" style={{ marginBottom: '0.2rem' }}>
              Official Mechanics Guide &amp; Reference · v1.10
            </div>
            <h1 className="page-title" style={{ marginBottom: 0 }}>
              Cinco Paus Expert Wiki
            </h1>
          </div>
        </div>

        <div className="home-lead">
          <p className="prose-p">
            <strong>Cinco Paus</strong> is Michael Brough&apos;s Portuguese-language tactical
            roguelike played on a 5×5 mosaic grid. In each <em>Game</em>, you guide the Wizard
            through five compact <em>Zones</em> armed with five unidentified <em>Wands</em>—each
            hiding five sequential <em>Effects</em> drawn from fifty possibilities.
          </p>
          <p className="prose-p">
            What makes Cinco Paus endlessly deep is that almost nothing is vague once you know the
            underlying rules. Wall generation, Wand sampling bans, Animal pathfinding, Treasure
            decks, and every single Artifact upgrade follow exact, clean laws—and learning them
            turns mysterious board states into crisp tactical puzzles.
          </p>
          <p className="prose-p">
            This guide is written as a calm reference book for <strong>Cinco Paus v1.10</strong>{' '}
            (<code>1.91</code>). Read the five structured chapters from start to finish to build a
            complete mental model, or jump straight into any catalog dossier using the sidebar or{' '}
            <code>⌘K</code> search.
          </p>
        </div>
      </header>

      <section aria-labelledby="rule-of-five-heading">
        <div className="home-section-head">
          <h2 id="rule-of-five-heading" style={{ fontSize: '1.18rem' }}>
            The Rule of Five at a Glance
          </h2>
        </div>
        <div className="rule-of-five">
          {RULE_OF_FIVE.map((tile) => (
            <div key={tile.label} className="five-tile">
              <div className="five-num">{tile.num}</div>
              <div className="five-label">{tile.label}</div>
              <div className="five-note">{tile.note}</div>
            </div>
          ))}
        </div>
      </section>

      <section className="home-section" aria-labelledby="reading-path-heading">
        <div className="home-section-head">
          <h2 id="reading-path-heading" style={{ fontSize: '1.3rem' }}>
            Start Here: The 5-Chapter Guide
          </h2>
          <span style={{ fontSize: '0.8rem', color: 'var(--ink-muted)' }}>
            Recommended reading order
          </span>
        </div>

        <div className="index-list">
          {orderedChapters.map((ch) => (
            <Link key={ch.slug} to={`/guide/${ch.slug}`} className="index-row">
              <span className="index-row-num">{String(ch.order).padStart(2, '0')}</span>
              <div className="index-row-body">
                <div className="index-row-top">
                  <span className="index-row-title">{ch.title}</span>
                  <span className="pill">{ch.readingMinutes} min read</span>
                </div>
                <p className="index-row-summary">{ch.summary}</p>
              </div>
              <ArrowRight size={17} className="index-row-arrow" aria-hidden="true" />
            </Link>
          ))}
        </div>
      </section>

      <section className="home-section" aria-labelledby="mastery-heading">
        <div className="home-section-head">
          <h2 id="mastery-heading" style={{ fontSize: '1.3rem' }}>
            Expert Mastery, Theorems &amp; Edge Cases
          </h2>
          <span style={{ fontSize: '0.8rem', color: 'var(--ink-muted)' }}>
            Quantitative tactics &amp; live-verified proofs
          </span>
        </div>

        <div className="index-list">
          <Link to="/playbook" className="index-row">
            <Sprite src={getEffectSprite(42)} alt="" size={28} framed="sm" />
            <div className="index-row-body">
              <div className="index-row-top">
                <span className="index-row-title">Expert Playbook</span>
                <span className="pill pill-accent">{PLAYBOOK_TACTICS.length} Tactics</span>
              </div>
              <p className="index-row-summary">
                High-level tactics across scouting, combat parity, deck card-counting, Artifact
                queue engineering, and 50-Game Streak survival — each with its own full proof page.
              </p>
            </div>
            <ArrowRight size={17} className="index-row-arrow" aria-hidden="true" />
          </Link>

          <Link to="/theorems" className="index-row">
            <Sprite src={getEffectSprite(46)} alt="" size={28} framed="sm" />
            <div className="index-row-body">
              <div className="index-row-top">
                <span className="index-row-title">Formal Mathematical Theorems</span>
                <span className="pill pill-accent">{THEOREMS.length} Theorems · 6 Tools</span>
              </div>
              <p className="index-row-summary">
                Seven rigorous theorems derived from 60,000+ simulated Zones and 852 live traces:
                sampling skew, Shannon EIG scouting, 3-HP crossover, bipartite parity, 5-bag decks,
                Zone topology, and Streak combinatorics.
              </p>
            </div>
            <ArrowRight size={17} className="index-row-arrow" aria-hidden="true" />
          </Link>

          <Link to="/field-guide" className="index-row">
            <Sprite src={getEffectSprite(27)} alt="" size={28} framed="sm" />
            <div className="index-row-body">
              <div className="index-row-top">
                <span className="index-row-title">Field Guide: Myths &amp; Weird Situations</span>
                <span className="pill pill-accent">
                  {MYTHS.length} Myths · {WEIRD_SITUATIONS.length} Walkthroughs
                </span>
              </div>
              <p className="index-row-summary">
                Non-obvious community misconceptions debunked against v1.10, plus step-by-step
                walkthroughs of Cinco Paus&apos;s sharpest engine edge cases.
              </p>
            </div>
            <ArrowRight size={17} className="index-row-arrow" aria-hidden="true" />
          </Link>
        </div>
      </section>

      <section className="home-section" aria-labelledby="reference-heading">
        <div className="home-section-head">
          <h2 id="reference-heading" style={{ fontSize: '1.3rem' }}>
            Complete Reference Catalogs
          </h2>
        </div>

        <div className="index-list">
          <Link to="/effects" className="index-row">
            <Sprite src={getEffectSprite(0)} alt="" size={28} framed="sm" />
            <div className="index-row-body">
              <div className="index-row-top">
                <span className="index-row-title">Wand Effects</span>
                <span className="pill pill-accent">{EFFECTS.length} Effects</span>
              </div>
              <p className="index-row-summary">
                Every Wand Effect from #0 Attack to #49 The Earthquake — exact reveal triggers,
                sampling restrictions, target scopes, and board quirks.
              </p>
            </div>
            <ArrowRight size={17} className="index-row-arrow" aria-hidden="true" />
          </Link>

          <Link to="/artifacts" className="index-row">
            <Sprite src={getArtifactSprite(0)} alt="" size={28} framed="sm" />
            <div className="index-row-body">
              <div className="index-row-top">
                <span className="index-row-title">Artifacts &amp; Upgrades</span>
                <span className="pill pill-accent">
                  {ARTIFACTS.length} Artifacts · {totalArtifactUpgrades} Upgrades
                </span>
              </div>
              <p className="index-row-summary">
                Full dossiers for all ten run-spanning Artifacts and all eighty upgrades, including
                queue order rules, Gem interactions, and verified edge cases.
              </p>
            </div>
            <ArrowRight size={17} className="index-row-arrow" aria-hidden="true" />
          </Link>

          <Link to="/animals" className="index-row">
            <Sprite src={getCreatureSprite('4')} alt="" size={28} framed="sm" />
            <div className="index-row-body">
              <div className="index-row-top">
                <span className="index-row-title">Animals &amp; Streak Upgrades</span>
                <span className="pill pill-accent">
                  {CREATURES.length} Actors · {STREAK_UPGRADES.length} Upgrades
                </span>
              </div>
              <p className="index-row-summary">
                The Wizard, Scarecrow, all five Animal species with official spawn tables, and all
                twenty Streak Animal Wands and Traits.
              </p>
            </div>
            <ArrowRight size={17} className="index-row-arrow" aria-hidden="true" />
          </Link>

          <Link to="/items" className="index-row">
            <Sprite src={getItemSprite(4)} alt="" size={28} framed="sm" />
            <div className="index-row-body">
              <div className="index-row-top">
                <span className="index-row-title">Items &amp; Modals</span>
                <span className="pill pill-accent">
                  {ITEMS.length} Items · {MODALS.length} Modals
                </span>
              </div>
              <p className="index-row-summary">
                Exact pickup rules for the Key and the four official Treasures, plus every 5-Gem and
                Secret Room choice modal.
              </p>
            </div>
            <ArrowRight size={17} className="index-row-arrow" aria-hidden="true" />
          </Link>
        </div>
      </section>
    </div>
  );
}
