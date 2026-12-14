import { useEffect, useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { ShieldAlert, Sparkles, Wand2, X } from 'lucide-react';
import { cincoData, getEffectById, getEffectSprite } from '../hooks/useWikiData';
import type { EffectEntry } from '../types/wiki';
import { PagerNav } from '../components/Layout';
import { Sprite } from '../components/Sprite';

type EffectSort = 'id' | 'common' | 'topHeavy' | 'bottomHeavy' | 'hardBans';
type SpecialFilter = 'all' | 'foesOnly' | 'allAnimals' | 'goldenUnlock' | 'k6' | 'cap1';

function formatTargeting(targeting: string): string {
  switch (targeting) {
    case 'foes_only':
      return 'Foes Only';
    case 'all_animals':
      return 'All Animals';
    case 'all_actors':
      return 'All Actors (incl. Wizard)';
    case 'self_or_board':
      return 'Self / Board';
    default:
      return targeting;
  }
}

function SlotSparkline({ probs }: { probs: [number, number, number, number, number] }) {
  const max = Math.max(...probs, 0.035);
  return (
    <div className="spark-bars" title={`Slot 0..4: ${probs.map((p) => `${(p * 100).toFixed(1)}%`).join(' / ')}`}>
      {probs.map((p, idx) => (
        <div
          key={idx}
          className="spark-bar"
          style={{
            height: `${Math.max(8, Math.round((p / max) * 100))}%`,
            opacity: p === 0 ? 0.2 : 0.9,
          }}
        />
      ))}
    </div>
  );
}

export function EffectsPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const [query, setQuery] = useState('');
  const [category, setCategory] = useState<string>('all');
  const [special, setSpecial] = useState<SpecialFilter>('all');
  const [sort, setSort] = useState<EffectSort>('id');

  const selectedIdParam = searchParams.get('id');
  const selectedId =
    selectedIdParam !== null && !Number.isNaN(Number(selectedIdParam))
      ? Number(selectedIdParam)
      : null;

  const selectedEffect: EffectEntry | undefined =
    selectedId !== null ? getEffectById(selectedId) : undefined;

  const cliqueSet = useMemo(
    () => new Set<number>(cincoData.sampling.treasureClique),
    [],
  );

  const categories = useMemo(() => {
    const set = new Set<string>();
    for (const eff of cincoData.effects) {
      if (eff.category) set.add(eff.category);
    }
    return Array.from(set).sort();
  }, []);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    const list = cincoData.effects.filter((eff) => {
      if (category !== 'all' && eff.category !== category) return false;
      if (special === 'foesOnly' && eff.targeting !== 'foes_only') return false;
      if (special === 'allAnimals' && eff.targeting !== 'all_animals' && eff.targeting !== 'all_actors') return false;
      if (special === 'goldenUnlock' && !eff.goldenUnlock) return false;
      if (special === 'k6' && !cliqueSet.has(eff.id)) return false;
      if (special === 'cap1' && eff.maxCopies !== 1) return false;

      if (!q) return true;
      return `${eff.id} #${eff.id} ${eff.nameEn} ${eff.namePt} ${eff.textPt} ${eff.textEn} ${eff.ruleV110} ${eff.category} ${eff.targeting}`
        .toLowerCase()
        .includes(q);
    });

    list.sort((a, b) => {
      switch (sort) {
        case 'id':
          return a.id - b.id;
        case 'common':
          return b.wandRate - a.wandRate;
        case 'topHeavy':
          return (a.meanSlot ?? 99) - (b.meanSlot ?? 99);
        case 'bottomHeavy':
          return (b.meanSlot ?? -1) - (a.meanSlot ?? -1);
        case 'hardBans':
          return (
            b.hardBansBelow.length +
            b.hardBannedAboveBy.length -
            (a.hardBansBelow.length + a.hardBannedAboveBy.length)
          );
      }
    });
    return list;
  }, [query, category, special, sort, cliqueSet]);

  const selectEffect = (id: number | null) => {
    if (id === null) {
      setSearchParams({});
    } else {
      setSearchParams({ id: String(id) });
    }
  };

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && selectedId !== null) {
        selectEffect(null);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [selectedId]);

  return (
    <div className="page-frame wide">
      <div className="page-content">
        <header className="page-header">
          <div className="page-eyebrow">Leaves · Complete Encyclopedia · 50 Entries</div>
          <h1>All 50 Wand Effects (0..=49)</h1>
          <p className="page-subtitle">
            Every official Portuguese &amp; English Wand Effect, live-oracle-verified v1.10 rule, exact slot-0..4 probability distribution, targeting scope, and interactive HARDBAN / SOFTBAN partner inspector.
          </p>
        </header>

        {/* Filter Toolbar */}
        <div className="toolbar">
          <input
            type="text"
            className="search-input"
            placeholder="Search by ID, English/Portuguese name, or rule..."
            value={query}
            onChange={(e) => setQuery(e.target.value)}
          />

          <select
            className="filter-select"
            value={category}
            onChange={(e) => setCategory(e.target.value)}
            aria-label="Filter by category"
          >
            <option value="all">All Categories ({cincoData.effects.length})</option>
            {categories.map((cat) => (
              <option key={cat} value={cat}>
                {cat}
              </option>
            ))}
          </select>

          <select
            className="filter-select"
            value={sort}
            onChange={(e) => setSort(e.target.value as EffectSort)}
            aria-label="Sort effects"
          >
            <option value="id">Sort: ID (0 → 49)</option>
            <option value="common">Sort: Most Common (Wand %)</option>
            <option value="topHeavy">Sort: Top-Heaviest (Slot 0)</option>
            <option value="bottomHeavy">Sort: Bottom-Heaviest (Slot 4)</option>
            <option value="hardBans">Sort: Most HARDBAN Edges</option>
          </select>
        </div>

        {/* Tag Filters */}
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.45rem', marginBottom: '1.25rem', alignItems: 'center' }}>
          <div className="segmented">
            {(
              [
                ['all', 'All (50)'],
                ['foesOnly', 'Foes Only'],
                ['allAnimals', 'All Animals'],
                ['goldenUnlock', 'Golden Unlock (19)'],
                ['k6', 'K₆ Economy Clique (6)'],
                ['cap1', 'Cap 1 Unique (10)'],
              ] as [SpecialFilter, string][]
            ).map(([val, label]) => (
              <button
                key={val}
                type="button"
                className={`seg-btn ${special === val ? 'active' : ''}`}
                onClick={() => setSpecial(val)}
              >
                {label}
              </button>
            ))}
          </div>
          <span className="mono muted" style={{ fontSize: '0.78rem', marginLeft: 'auto' }}>
            Showing {filtered.length} / {cincoData.effects.length} effects
          </span>
        </div>

        {/* Expanded Leaf Inspector Banner if an effect is selected */}
        {selectedEffect ? (
          <section
            className="widget-box"
            style={{ marginTop: 0, marginBottom: '1.5rem' }}
            aria-label={`Effect #${selectedEffect.id} Inspector`}
          >
            <div className="widget-head">
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.85rem' }}>
                <Sprite
                  src={getEffectSprite(selectedEffect.id)}
                  alt={selectedEffect.nameEn}
                  size={44}
                  fallbackText={String(selectedEffect.id)}
                />
                <div>
                  <div className="widget-title" style={{ fontSize: '1.12rem' }}>
                    <span className="mono" style={{ color: 'var(--accent)' }}>
                      #{String(selectedEffect.id).padStart(2, '0')}
                    </span>
                    <span>{selectedEffect.nameEn}</span>
                    <span className="muted" style={{ fontWeight: 500, fontSize: '0.95rem' }}>
                      ({selectedEffect.namePt})
                    </span>
                  </div>
                  <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.35rem', marginTop: '0.35rem' }}>
                    <span className="badge">{selectedEffect.category}</span>
                    <span
                      className={`badge ${
                        selectedEffect.targeting === 'foes_only'
                          ? 'badge-good'
                          : selectedEffect.targeting === 'all_actors'
                            ? 'badge-danger'
                            : 'badge-info'
                      }`}
                    >
                      Target: {formatTargeting(selectedEffect.targeting)}
                    </span>
                    <span className={`badge ${selectedEffect.maxCopies === 1 ? 'badge-warn' : ''}`}>
                      Hand Cap: {selectedEffect.maxCopies}
                    </span>
                    {selectedEffect.goldenUnlock ? (
                      <span className="badge badge-accent">GOLDEN_UNLOCK (slot 4)</span>
                    ) : null}
                    {cliqueSet.has(selectedEffect.id) ? (
                      <span className="badge badge-purple">K₆ Economy Clique</span>
                    ) : null}
                  </div>
                </div>
              </div>

              <button
                type="button"
                className="icon-btn"
                onClick={() => selectEffect(null)}
                aria-label="Close effect inspector"
              >
                <X size={16} />
              </button>
            </div>

            <div className="widget-body">
              <div
                style={{
                  display: 'grid',
                  gridTemplateColumns: 'repeat(auto-fit, minmax(280px, 1fr))',
                  gap: '1.15rem',
                }}
              >
                {/* Exact Rule & Official Bilingual Prose */}
                <div>
                  <div style={{ fontSize: '0.73rem', textTransform: 'uppercase', letterSpacing: '0.07em', color: 'var(--accent)', fontWeight: 700, marginBottom: '0.35rem' }}>
                    Oracle-Verified v1.10 Rule
                  </div>
                  <p style={{ fontSize: '0.94rem', marginBottom: '0.85rem' }}>
                    {selectedEffect.ruleV110}
                  </p>

                  <div
                    style={{
                      padding: '0.7rem 0.85rem',
                      borderRadius: 'var(--radius-sm)',
                      background: 'var(--bg-inset)',
                      border: '1px solid var(--border-subtle)',
                      fontSize: '0.82rem',
                    }}
                  >
                    <div style={{ marginBottom: '0.35rem' }}>
                      <strong className="muted">PT Official:</strong>{' '}
                      <em>{selectedEffect.textPt}</em>
                    </div>
                    <div>
                      <strong className="muted">EN Translation:</strong>{' '}
                      <span>{selectedEffect.textEn}</span>
                    </div>
                  </div>
                </div>

                {/* Exact Slot 0..4 Distribution */}
                <div>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', gap: '0.5rem', flexWrap: 'wrap', marginBottom: '0.45rem' }}>
                    <span style={{ fontSize: '0.73rem', textTransform: 'uppercase', letterSpacing: '0.07em', color: 'var(--text-muted)', fontWeight: 700, whiteSpace: 'nowrap' }}>
                      Slot 0..4 Probabilities (500k)
                    </span>
                    <span className="mono" style={{ fontSize: '0.76rem', color: 'var(--accent)', whiteSpace: 'nowrap' }}>
                      {(selectedEffect.wandRate * 100).toFixed(2)}% / wand · μ ={' '}
                      {selectedEffect.meanSlot !== null ? selectedEffect.meanSlot.toFixed(2) : '—'}
                    </span>
                  </div>

                  <div style={{ display: 'flex', flexDirection: 'column', gap: '0.38rem' }}>
                    {selectedEffect.slotProbs.map((p, sIdx) => {
                      const pct = p * 100;
                      const width = Math.min(100, (pct / 3.6) * 100);
                      return (
                        <div
                          key={sIdx}
                          style={{
                            display: 'grid',
                            gridTemplateColumns: '48px 1fr 56px',
                            alignItems: 'center',
                            gap: '0.55rem',
                            fontSize: '0.8rem',
                          }}
                        >
                          <span className="mono muted">Slot {sIdx}</span>
                          <div className="progress-track">
                            <div
                              className="progress-fill"
                              style={{
                                width: `${width}%`,
                                background: p === 0 ? 'var(--danger)' : 'var(--accent)',
                              }}
                            />
                          </div>
                          <span className="mono" style={{ textAlign: 'right' }}>
                            {pct.toFixed(2)}%
                          </span>
                        </div>
                      );
                    })}
                  </div>
                </div>
              </div>

              {/* Clickable HardBan & SoftBan Partner Chips */}
              <div
                style={{
                  display: 'grid',
                  gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))',
                  gap: '0.85rem',
                  marginTop: '1.1rem',
                  paddingTop: '1rem',
                  borderTop: '1px solid var(--border-subtle)',
                }}
              >
                <div>
                  <div style={{ fontSize: '0.74rem', fontWeight: 700, color: 'var(--danger)', marginBottom: '0.4rem', display: 'flex', alignItems: 'center', gap: '0.35rem' }}>
                    <ShieldAlert size={13} />
                    <span>HardBans Below ({selectedEffect.hardBansBelow.length})</span>
                  </div>
                  <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.3rem' }}>
                    {selectedEffect.hardBansBelow.length === 0 ? (
                      <span className="muted" style={{ fontSize: '0.78rem' }}>None</span>
                    ) : (
                      selectedEffect.hardBansBelow.map((pid) => {
                        const pEff = getEffectById(pid);
                        return (
                          <button
                            key={pid}
                            type="button"
                            className="badge badge-danger"
                            onClick={() => selectEffect(pid)}
                            style={{ cursor: 'pointer' }}
                          >
                            #{pid} {pEff?.nameEn ?? pid}
                          </button>
                        );
                      })
                    )}
                  </div>
                </div>

                <div>
                  <div style={{ fontSize: '0.74rem', fontWeight: 700, color: 'var(--danger)', marginBottom: '0.4rem', display: 'flex', alignItems: 'center', gap: '0.35rem' }}>
                    <ShieldAlert size={13} />
                    <span>HardBanned Above By ({selectedEffect.hardBannedAboveBy.length})</span>
                  </div>
                  <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.3rem' }}>
                    {selectedEffect.hardBannedAboveBy.length === 0 ? (
                      <span className="muted" style={{ fontSize: '0.78rem' }}>None (d_H⁻ = 0, bottom-heavy!)</span>
                    ) : (
                      selectedEffect.hardBannedAboveBy.map((pid) => {
                        const pEff = getEffectById(pid);
                        return (
                          <button
                            key={pid}
                            type="button"
                            className="badge badge-danger"
                            onClick={() => selectEffect(pid)}
                            style={{ cursor: 'pointer' }}
                          >
                            #{pid} {pEff?.nameEn ?? pid}
                          </button>
                        );
                      })
                    )}
                  </div>
                </div>

                <div>
                  <div style={{ fontSize: '0.74rem', fontWeight: 700, color: 'var(--warn)', marginBottom: '0.4rem', display: 'flex', alignItems: 'center', gap: '0.35rem' }}>
                    <Sparkles size={13} />
                    <span>SoftBans Below 1/3× ({selectedEffect.softBansBelow.length})</span>
                  </div>
                  <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.3rem' }}>
                    {selectedEffect.softBansBelow.length === 0 ? (
                      <span className="muted" style={{ fontSize: '0.78rem' }}>None</span>
                    ) : (
                      selectedEffect.softBansBelow.map((pid) => {
                        const pEff = getEffectById(pid);
                        return (
                          <button
                            key={pid}
                            type="button"
                            className="badge badge-warn"
                            onClick={() => selectEffect(pid)}
                            style={{ cursor: 'pointer' }}
                          >
                            #{pid} {pEff?.nameEn ?? pid}
                          </button>
                        );
                      })
                    )}
                  </div>
                </div>

                <div>
                  <div style={{ fontSize: '0.74rem', fontWeight: 700, color: 'var(--warn)', marginBottom: '0.4rem', display: 'flex', alignItems: 'center', gap: '0.35rem' }}>
                    <Sparkles size={13} />
                    <span>SoftBanned Above By 1/3× ({selectedEffect.softBannedAboveBy.length})</span>
                  </div>
                  <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.3rem' }}>
                    {selectedEffect.softBannedAboveBy.length === 0 ? (
                      <span className="muted" style={{ fontSize: '0.78rem' }}>None</span>
                    ) : (
                      selectedEffect.softBannedAboveBy.map((pid) => {
                        const pEff = getEffectById(pid);
                        return (
                          <button
                            key={pid}
                            type="button"
                            className="badge badge-warn"
                            onClick={() => selectEffect(pid)}
                            style={{ cursor: 'pointer' }}
                          >
                            #{pid} {pEff?.nameEn ?? pid}
                          </button>
                        );
                      })
                    )}
                  </div>
                </div>
              </div>
            </div>
          </section>
        ) : null}

        {/* 50-Effect Cards Grid */}
        <div className="effects-grid">
          {filtered.map((eff) => {
            const isSelected = selectedId === eff.id;
            return (
              <button
                key={eff.id}
                type="button"
                className={`effect-card ${isSelected ? 'selected' : ''}`}
                onClick={() => selectEffect(isSelected ? null : eff.id)}
              >
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '0.6rem', width: '100%' }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '0.6rem', minWidth: 0 }}>
                    <Sprite
                      src={getEffectSprite(eff.id)}
                      alt={eff.nameEn}
                      size={32}
                      fallbackText={String(eff.id)}
                    />
                    <div style={{ minWidth: 0 }}>
                      <div style={{ fontWeight: 700, fontSize: '0.9rem', color: 'var(--text-primary)' }}>
                        <span className="mono" style={{ color: 'var(--accent)', marginRight: '0.3rem' }}>
                          #{String(eff.id).padStart(2, '0')}
                        </span>
                        {eff.nameEn}
                      </div>
                      <div style={{ fontSize: '0.75rem', color: 'var(--text-secondary)' }}>
                        {eff.namePt}
                      </div>
                    </div>
                  </div>

                  <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-end', gap: '2px' }}>
                    <SlotSparkline probs={eff.slotProbs} />
                    <span className="mono" style={{ fontSize: '0.69rem', color: 'var(--text-muted)' }}>
                      {(eff.wandRate * 100).toFixed(1)}%
                    </span>
                  </div>
                </div>

                <p
                  style={{
                    margin: 0,
                    fontSize: '0.8rem',
                    color: 'var(--text-secondary)',
                    lineHeight: 1.45,
                  }}
                >
                  {eff.ruleV110}
                </p>

                <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.3rem', marginTop: 'auto', paddingTop: '0.2rem' }}>
                  <span className="badge">{eff.category}</span>
                  {eff.targeting === 'foes_only' ? (
                    <span className="badge badge-good">Foes Only</span>
                  ) : eff.targeting === 'all_actors' ? (
                    <span className="badge badge-danger">Hits Wizard!</span>
                  ) : null}
                  {eff.goldenUnlock ? <span className="badge badge-accent">Golden</span> : null}
                  {cliqueSet.has(eff.id) ? <span className="badge badge-purple">K₆</span> : null}
                  {eff.maxCopies === 1 ? <span className="badge badge-warn">Cap 1</span> : null}
                  {eff.maxCopies === 3 ? <span className="badge badge-info">Cap 3</span> : null}
                </div>
              </button>
            );
          })}
        </div>

        {filtered.length === 0 ? (
          <div className="card" style={{ textAlign: 'center', padding: '2rem', marginTop: '1rem' }}>
            <Wand2 size={24} color="var(--text-muted)" />
            <p style={{ marginTop: '0.5rem', marginBottom: 0 }}>
              No effects matched your current filters.
            </p>
          </div>
        ) : null}

        <PagerNav currentPath="/effects" />
      </div>
    </div>
  );
}
