import { useMemo, useState } from 'react';
import { Search } from 'lucide-react';
import { EFFECTS } from '../data/effects';
import { PLAYBOOK_PHASES, PLAYBOOK_TACTICS } from '../data/playbook';
import { MYTHS, WEIRD_SITUATIONS } from '../data/fieldGuide';
import { STREAK_UPGRADES } from '../data/creatures';
import type { EffectCategory, PlaybookPhase, StreakUpgradeEntry } from '../data/types';
import { withBase } from '../lib/base';
import { InlineText } from './InlineText';
import { Sprite, getAnimalUpgradeSprite, getEffectSprite } from './Sprite';

function shortCategory(cat: EffectCategory): string {
  switch (cat) {
    case 'Offense':
      return 'Offense';
    case 'Control & Status':
      return 'Status';
    case 'Movement & Terrain':
      return 'Terrain';
    case 'Defense & Utility':
      return 'Utility';
    case 'Beam Modifier':
      return 'Beam';
    case 'Economy & Wand Meta':
      return 'Economy';
  }
}

function cleanName(raw: string): string {
  return raw.replace(/\.+$/, '').trim();
}

function sameName(a: string, b: string): boolean {
  return cleanName(a).toLowerCase() === cleanName(b).toLowerCase();
}

/* ==========================================================================
   1. EffectsCatalog — Filterable table of all 50 Wand Effects
   ========================================================================== */

const EFFECT_CATEGORIES: readonly ('All' | EffectCategory)[] = [
  'All',
  'Offense',
  'Control & Status',
  'Movement & Terrain',
  'Defense & Utility',
  'Beam Modifier',
  'Economy & Wand Meta',
];

export function EffectsCatalog() {
  const [category, setCategory] = useState<'All' | EffectCategory>('All');
  const [query, setQuery] = useState('');

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return EFFECTS.filter((eff) => {
      if (category !== 'All' && eff.category !== category) return false;
      if (!q) return true;
      return `${eff.id} ${eff.nameEn} ${eff.namePt} ${eff.category} ${eff.summary}`
        .toLowerCase()
        .includes(q);
    });
  }, [category, query]);

  return (
    <div className="cp-catalog not-content">
      <div className="cp-filter-bar">
        <div className="cp-filter-tabs" role="tablist" aria-label="Filter Effects by category">
          {EFFECT_CATEGORIES.map((cat) => {
            const count =
              cat === 'All'
                ? EFFECTS.length
                : EFFECTS.filter((e) => e.category === cat).length;
            const label = cat === 'All' ? 'All' : shortCategory(cat);
            return (
              <button
                key={cat}
                type="button"
                role="tab"
                aria-selected={category === cat}
                className={`cp-filter-tab ${category === cat ? 'active' : ''}`}
                onClick={() => setCategory(cat)}
              >
                {label} ({count})
              </button>
            );
          })}
        </div>

        <div className="cp-search-wrap">
          <Search size={14} className="cp-search-icon" aria-hidden="true" />
          <input
            type="text"
            className="cp-search-input"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Filter by name, #id, or Portuguese..."
            aria-label="Filter Wand Effects"
          />
        </div>
      </div>

      {filtered.length === 0 ? (
        <p style={{ color: 'var(--cp-ink-muted)', padding: '1rem 0', fontSize: '0.9rem' }}>
          No Wand Effects match your current filter.
        </p>
      ) : (
        <div className="cp-table-scroll">
          <table className="cp-catalog-table">
            <thead>
              <tr>
                <th>ID</th>
                <th>Effect</th>
                <th>Category</th>
                <th>Summary</th>
              </tr>
            </thead>
            <tbody>
              {filtered.map((eff) => (
                <tr key={eff.id}>
                  <td className="cp-cell-id">#{eff.id}</td>
                  <td>
                    <div className="cp-cell-name">
                      <Sprite src={getEffectSprite(eff.id)} alt="" size={36} framed="sm" />
                      <div>
                        <a href={withBase(`/effects/${eff.id}/`)} className="cp-cell-link">
                          {eff.nameEn}
                        </a>
                        {!sameName(eff.nameEn, eff.namePt) && (
                          <span className="cp-cell-pt">{eff.namePt}</span>
                        )}
                      </div>
                    </div>
                  </td>
                  <td>
                    <span className="cp-badge">{shortCategory(eff.category)}</span>
                  </td>
                  <td>
                    <InlineText text={eff.summary} />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}

/* ==========================================================================
   2. PlaybookCatalog — Filterable table of all 30 Tactical Rules
   ========================================================================== */

export function PlaybookCatalog() {
  const [phase, setPhase] = useState<'All' | PlaybookPhase>('All');
  const [query, setQuery] = useState('');

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return PLAYBOOK_TACTICS.map((t, index) => ({ tactic: t, num: index + 1 })).filter(
      ({ tactic, num }) => {
        if (phase !== 'All' && tactic.phase !== phase) return false;
        if (!q) return true;
        return `${num} ${tactic.title} ${tactic.phase} ${tactic.headlineStat} ${tactic.rule}`
          .toLowerCase()
          .includes(q);
      },
    );
  }, [phase, query]);

  return (
    <div className="cp-catalog not-content">
      <div className="cp-filter-bar">
        <div className="cp-filter-tabs" role="tablist" aria-label="Filter tactical rules by phase">
          <button
            type="button"
            role="tab"
            aria-selected={phase === 'All'}
            className={`cp-filter-tab ${phase === 'All' ? 'active' : ''}`}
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
                className={`cp-filter-tab ${phase === p ? 'active' : ''}`}
                onClick={() => setPhase(p)}
              >
                {p} ({count})
              </button>
            );
          })}
        </div>

        <div className="cp-search-wrap">
          <Search size={14} className="cp-search-icon" aria-hidden="true" />
          <input
            type="text"
            className="cp-search-input"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Filter tactics..."
            aria-label="Filter Tactical Rules"
          />
        </div>
      </div>

      {filtered.length === 0 ? (
        <p style={{ color: 'var(--cp-ink-muted)', padding: '1rem 0', fontSize: '0.9rem' }}>
          No tactical rules match your current filter.
        </p>
      ) : (
        <div className="cp-table-scroll">
          <table className="cp-catalog-table">
            <thead>
              <tr>
                <th>#</th>
                <th>Tactic</th>
                <th>Core Rule</th>
              </tr>
            </thead>
            <tbody>
              {filtered.map(({ tactic, num }) => (
                <tr key={tactic.slug}>
                  <td className="cp-cell-id">{String(num).padStart(2, '0')}</td>
                  <td style={{ width: '40%', minWidth: 210 }}>
                    <a href={withBase(`/playbook/${tactic.slug}/`)} className="cp-cell-link">
                      {tactic.title}
                    </a>
                    <div className="cp-meta-sub">
                      <span>{tactic.phase}</span>
                      <span className="cp-mono-val">{tactic.headlineStat}</span>
                    </div>
                  </td>
                  <td>
                    <InlineText text={tactic.rule} />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}

/* ==========================================================================
   3. FieldGuideCatalog — Filterable table of Misconceptions & Edge Cases
   ========================================================================== */

interface FieldRow {
  readonly kind: 'myth' | 'weird';
  readonly slug: string;
  readonly href: string;
  readonly topic: string;
  readonly title: string;
  readonly hook: string;
}

export function FieldGuideCatalog() {
  const [kind, setKind] = useState<'all' | 'myth' | 'weird'>('all');
  const [topic, setTopic] = useState<string>('All');
  const [query, setQuery] = useState('');

  const allRows: readonly FieldRow[] = useMemo(
    () => [
      ...MYTHS.map((m) => ({
        kind: 'myth' as const,
        slug: m.slug,
        href: `/field-guide/myths/${m.slug}/`,
        topic: m.topic,
        title: m.title,
        hook: m.hook,
      })),
      ...WEIRD_SITUATIONS.map((w) => ({
        kind: 'weird' as const,
        slug: w.slug,
        href: `/field-guide/weird/${w.slug}/`,
        topic: w.category,
        title: w.title,
        hook: w.hook,
      })),
    ],
    [],
  );

  const topics = useMemo(() => {
    const subset = kind === 'all' ? allRows : allRows.filter((r) => r.kind === kind);
    return ['All', ...Array.from(new Set(subset.map((r) => r.topic))).sort()];
  }, [allRows, kind]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return allRows.filter((row) => {
      if (kind !== 'all' && row.kind !== kind) return false;
      if (topic !== 'All' && row.topic !== topic) return false;
      if (!q) return true;
      return `${row.topic} ${row.title} ${row.hook}`.toLowerCase().includes(q);
    });
  }, [allRows, kind, topic, query]);

  return (
    <div className="cp-catalog not-content">
      <div className="cp-filter-bar">
        <div className="cp-filter-tabs" role="tablist" aria-label="Filter Edge Cases and Misconceptions">
          <button
            type="button"
            role="tab"
            aria-selected={kind === 'all'}
            className={`cp-filter-tab ${kind === 'all' ? 'active' : ''}`}
            onClick={() => {
              setKind('all');
              setTopic('All');
            }}
          >
            All ({allRows.length})
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={kind === 'myth'}
            className={`cp-filter-tab ${kind === 'myth' ? 'active' : ''}`}
            onClick={() => {
              setKind('myth');
              setTopic('All');
            }}
          >
            Misconceptions ({MYTHS.length})
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={kind === 'weird'}
            className={`cp-filter-tab ${kind === 'weird' ? 'active' : ''}`}
            onClick={() => {
              setKind('weird');
              setTopic('All');
            }}
          >
            Edge Cases ({WEIRD_SITUATIONS.length})
          </button>
        </div>

        <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.5rem', alignItems: 'center' }}>
          <select
            aria-label="Filter by topic"
            value={topic}
            onChange={(e) => setTopic(e.target.value)}
            style={{
              height: 34,
              padding: '0 0.6rem',
              borderRadius: 5,
              border: '1px solid var(--cp-border-strong)',
              background: 'var(--cp-bg)',
              color: 'var(--cp-ink)',
              fontSize: '0.82rem',
              fontFamily: 'var(--sl-font)',
            }}
          >
            {topics.map((t) => (
              <option key={t} value={t}>
                {t === 'All' ? 'All Topics' : t}
              </option>
            ))}
          </select>

          <div className="cp-search-wrap" style={{ minWidth: 190 }}>
            <Search size={14} className="cp-search-icon" aria-hidden="true" />
            <input
              type="text"
              className="cp-search-input"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Filter entries..."
              aria-label="Filter Misconceptions and Edge Cases"
            />
          </div>
        </div>
      </div>

      {filtered.length === 0 ? (
        <p style={{ color: 'var(--cp-ink-muted)', padding: '1rem 0', fontSize: '0.9rem' }}>
          No entries match your current filter.
        </p>
      ) : (
        <div className="cp-table-scroll">
          <table className="cp-catalog-table">
            <thead>
              <tr>
                <th>Type</th>
                <th>Topic</th>
                <th>Entry</th>
                <th>Summary</th>
              </tr>
            </thead>
            <tbody>
              {filtered.map((row) => (
                <tr key={`${row.kind}-${row.slug}`}>
                  <td>
                    <span className={`cp-badge ${row.kind === 'myth' ? 'cp-badge-accent' : ''}`}>
                      {row.kind === 'myth' ? 'Myth' : 'Edge Case'}
                    </span>
                  </td>
                  <td style={{ whiteSpace: 'nowrap', fontSize: '0.8rem', color: 'var(--cp-ink-muted)' }}>
                    {row.topic}
                  </td>
                  <td style={{ minWidth: 200 }}>
                    <a href={withBase(row.href)} className="cp-cell-link">
                      <InlineText text={row.title} />
                    </a>
                  </td>
                  <td>
                    <InlineText text={row.hook} />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}

/* ==========================================================================
   4. StreakUpgradesCatalog — Filterable table of 20 Streak Animal Upgrades
   ========================================================================== */

function threatBadgeClass(threat: StreakUpgradeEntry['threat']): string {
  if (threat === 'High') return 'cp-badge cp-badge-high';
  if (threat === 'Medium') return 'cp-badge cp-badge-medium';
  return 'cp-badge cp-badge-low';
}

export function StreakUpgradesCatalog() {
  const [kind, setKind] = useState<'All' | 'Wand' | 'Trait'>('All');
  const [threat, setThreat] = useState<'All' | 'High' | 'Medium' | 'Low'>('All');
  const [query, setQuery] = useState('');

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return STREAK_UPGRADES.filter((u) => {
      if (kind !== 'All' && u.kind !== kind) return false;
      if (threat !== 'All' && u.threat !== threat) return false;
      if (!q) return true;
      return `${u.id} ${u.nameEn} ${u.namePt} ${u.kind} ${u.threat} ${u.summary}`
        .toLowerCase()
        .includes(q);
    });
  }, [kind, threat, query]);

  return (
    <div className="cp-catalog not-content">
      <div className="cp-filter-bar">
        <div className="cp-filter-tabs" role="tablist" aria-label="Filter Streak Upgrades by kind">
          {(['All', 'Wand', 'Trait'] as const).map((k) => {
            const count =
              k === 'All'
                ? STREAK_UPGRADES.length
                : STREAK_UPGRADES.filter((u) => u.kind === k).length;
            return (
              <button
                key={k}
                type="button"
                role="tab"
                aria-selected={kind === k}
                className={`cp-filter-tab ${kind === k ? 'active' : ''}`}
                onClick={() => setKind(k)}
              >
                {k} ({count})
              </button>
            );
          })}
        </div>

        <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.5rem', alignItems: 'center' }}>
          <select
            aria-label="Filter by threat level"
            value={threat}
            onChange={(e) => setThreat(e.target.value as 'All' | 'High' | 'Medium' | 'Low')}
            style={{
              height: 34,
              padding: '0 0.6rem',
              borderRadius: 5,
              border: '1px solid var(--cp-border-strong)',
              background: 'var(--cp-bg)',
              color: 'var(--cp-ink)',
              fontSize: '0.82rem',
              fontFamily: 'var(--sl-font)',
            }}
          >
            <option value="All">All Threats</option>
            <option value="High">High Threat</option>
            <option value="Medium">Medium Threat</option>
            <option value="Low">Low Threat</option>
          </select>

          <div className="cp-search-wrap" style={{ minWidth: 185 }}>
            <Search size={14} className="cp-search-icon" aria-hidden="true" />
            <input
              type="text"
              className="cp-search-input"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Filter upgrades..."
              aria-label="Filter Streak Upgrades"
            />
          </div>
        </div>
      </div>

      {filtered.length === 0 ? (
        <p style={{ color: 'var(--cp-ink-muted)', padding: '1rem 0', fontSize: '0.9rem' }}>
          No Streak Animal Upgrades match your current filter.
        </p>
      ) : (
        <div className="cp-table-scroll">
          <table className="cp-catalog-table">
            <thead>
              <tr>
                <th>ID</th>
                <th>Upgrade</th>
                <th>Kind</th>
                <th>Threat</th>
                <th>Summary</th>
              </tr>
            </thead>
            <tbody>
              {filtered.map((upg) => (
                <tr key={upg.id}>
                  <td className="cp-cell-id">#{upg.id}</td>
                  <td>
                    <div className="cp-cell-name">
                      <Sprite src={getAnimalUpgradeSprite(upg.id)} alt="" size={36} framed="sm" />
                      <div>
                        <a href={withBase(`/animals/upgrades/${upg.id}/`)} className="cp-cell-link">
                          {cleanName(upg.nameEn)}
                        </a>
                        {!sameName(upg.nameEn, upg.namePt) && (
                          <span className="cp-cell-pt">{cleanName(upg.namePt)}</span>
                        )}
                      </div>
                    </div>
                  </td>
                  <td>
                    <span className="cp-badge">{upg.kind}</span>
                  </td>
                  <td>
                    <span className={threatBadgeClass(upg.threat)}>{upg.threat}</span>
                  </td>
                  <td>
                    <InlineText text={upg.summary} />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
