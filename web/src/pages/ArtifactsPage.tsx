import { useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { ChevronDown, ChevronRight, Gem, Sparkles } from 'lucide-react';
import { cincoData, getArtifactIcon, getArtifactSprite } from '../hooks/useWikiData';
import type { ArtifactUpgradeEntry } from '../types/wiki';
import { PagerNav } from '../components/Layout';
import { SoundButton } from '../components/SoundButton';
import { Sprite } from '../components/Sprite';

const SHARED_FAMILIES = [
  'Braço Forte',
  'A Energia',
  'Curar',
  'Abrir',
  'Embaralhar',
  'Trocar',
  'O Espelho',
  'A Saída',
] as const;

function isGemCostUpgrade(upg: ArtifactUpgradeEntry): boolean {
  const hay = `${upg.namePt} ${upg.nameEn} ${upg.ruleV110}`.toLowerCase();
  return hay.includes('caro') || hay.includes('spend 1 gem') || hay.includes('spends 1 gem');
}

function matchesFamily(upg: ArtifactUpgradeEntry, family: string): boolean {
  return upg.namePt.toLowerCase().includes(family.toLowerCase());
}

export function ArtifactsPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const [query, setQuery] = useState('');
  const [onlyGemCost, setOnlyGemCost] = useState(false);
  const [activeFamily, setActiveFamily] = useState<string>('all');

  const focusedArtifactId = searchParams.get('id') !== null ? Number(searchParams.get('id')) : null;
  const focusedUpgradeId = searchParams.get('upgrade') !== null ? Number(searchParams.get('upgrade')) : null;

  const [expandedIds, setExpandedIds] = useState<Set<number>>(() => {
    if (focusedArtifactId !== null && !Number.isNaN(focusedArtifactId)) {
      return new Set([focusedArtifactId]);
    }
    return new Set([0, 1, 6, 9]); // Default expand flagship artifacts
  });

  const toggleExpand = (id: number) => {
    setExpandedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const expandAll = () => setExpandedIds(new Set(cincoData.artifacts.map((a) => a.id)));
  const collapseAll = () => setExpandedIds(new Set());

  const hasUpgradeFilter = query.trim().length > 0 || onlyGemCost || activeFamily !== 'all';

  const filteredArtifacts = useMemo(() => {
    const q = query.trim().toLowerCase();
    return cincoData.artifacts
      .map((art) => {
        const artSelfMatch =
          !onlyGemCost &&
          activeFamily === 'all' &&
          (!q || `${art.id} ${art.nameEn} ${art.namePt} ${art.textPt} ${art.textEn} ${art.baseRuleV110}`.toLowerCase().includes(q));

        const matchingUpgrades = art.upgrades.filter((upg) => {
          if (onlyGemCost && !isGemCostUpgrade(upg)) return false;
          if (activeFamily !== 'all' && !matchesFamily(upg, activeFamily)) return false;
          if (!q) return true;
          return `${upg.id} +${upg.id} ${upg.nameEn} ${upg.namePt} ${upg.ruleV110} ${art.nameEn} ${art.namePt}`
            .toLowerCase()
            .includes(q);
        });

        const visible = artSelfMatch || matchingUpgrades.length > 0;
        return {
          artifact: art,
          upgrades: hasUpgradeFilter ? matchingUpgrades : art.upgrades,
          visible,
        };
      })
      .filter((entry) => entry.visible);
  }, [query, onlyGemCost, activeFamily, hasUpgradeFilter]);

  const totalMatchingUpgrades = filteredArtifacts.reduce(
    (acc, item) => acc + item.upgrades.length,
    0,
  );

  return (
    <div className="page-frame wide">
      <div className="page-content">
        <header className="page-header">
          <div className="page-eyebrow">Leaves · Complete Encyclopedia · 10 Artifacts &amp; 80 Upgrades</div>
          <h1>10 Artifacts &amp; 80 Upgrades (0..=79)</h1>
          <p className="page-subtitle">
            All 10 run-spanning Artifacts and all 80 oracle-verified v1.10 Upgrades (<code>8*id .. 8*id + 7</code>), searchable by Portuguese/English name, Gem-cost (<code>Caro</code>), or shared cross-Artifact upgrade family.
          </p>
        </header>

        {/* Controls */}
        <div className="toolbar">
          <input
            type="text"
            className="search-input"
            placeholder="Search Artifacts or +ID upgrades (e.g. +77, Embriaguez, Mushrooms, Gem)..."
            value={query}
            onChange={(e) => setQuery(e.target.value)}
          />
          <button
            type="button"
            className={`btn ${onlyGemCost ? 'btn-accent' : ''}`}
            onClick={() => setOnlyGemCost((v) => !v)}
          >
            <Gem size={14} />
            <span>Gem Cost (Caro)</span>
          </button>
          <button type="button" className="btn btn-sm" onClick={expandAll}>
            Expand All
          </button>
          <button type="button" className="btn btn-sm" onClick={collapseAll}>
            Collapse All
          </button>
        </div>

        {/* Shared Upgrade Families */}
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.4rem', marginBottom: '1.25rem', alignItems: 'center' }}>
          <span style={{ fontSize: '0.75rem', color: 'var(--text-muted)', fontWeight: 700, marginRight: '0.2rem' }}>
            Shared Family:
          </span>
          <button
            type="button"
            className={`btn btn-sm ${activeFamily === 'all' ? 'btn-accent' : ''}`}
            onClick={() => setActiveFamily('all')}
          >
            All Families
          </button>
          {SHARED_FAMILIES.map((fam) => (
            <button
              key={fam}
              type="button"
              className={`btn btn-sm ${activeFamily === fam ? 'btn-accent' : ''}`}
              onClick={() => setActiveFamily((prev) => (prev === fam ? 'all' : fam))}
            >
              {fam}
            </button>
          ))}
          <span className="mono muted" style={{ fontSize: '0.78rem', marginLeft: 'auto' }}>
            {filteredArtifacts.length} artifacts · {totalMatchingUpgrades} upgrades shown
          </span>
        </div>

        {/* Artifacts List */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: '0.9rem' }}>
          {filteredArtifacts.map(({ artifact, upgrades }) => {
            const isExpanded =
              hasUpgradeFilter ||
              expandedIds.has(artifact.id) ||
              focusedArtifactId === artifact.id;

            return (
              <section
                key={artifact.id}
                id={`artifact-${artifact.id}`}
                className="card"
                style={{
                  padding: 0,
                  overflow: 'hidden',
                  borderColor:
                    focusedArtifactId === artifact.id ? 'var(--accent)' : undefined,
                }}
              >
                <div
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    gap: '0.85rem',
                    padding: '1rem 1.15rem',
                    background: isExpanded ? 'var(--bg-elevated)' : 'transparent',
                  }}
                >
                  <button
                    type="button"
                    onClick={() => {
                      toggleExpand(artifact.id);
                      if (focusedArtifactId !== null) setSearchParams({});
                    }}
                    aria-expanded={isExpanded}
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      gap: '0.85rem',
                      minWidth: 0,
                      flex: 1,
                      background: 'transparent',
                      border: 'none',
                      padding: 0,
                      textAlign: 'left',
                      color: 'inherit',
                      cursor: 'pointer',
                    }}
                  >
                    <div style={{ display: 'flex', alignItems: 'center', gap: '0.35rem', flexShrink: 0 }}>
                      <Sprite
                        src={getArtifactSprite(artifact.id)}
                        alt={artifact.nameEn}
                        size={38}
                        fallbackText={`A${artifact.id}`}
                      />
                      <Sprite
                        src={getArtifactIcon(artifact.id)}
                        alt={`${artifact.nameEn} icon`}
                        size={22}
                        fallbackText=""
                      />
                    </div>

                    <div style={{ minWidth: 0 }}>
                      <div style={{ display: 'flex', alignItems: 'center', flexWrap: 'wrap', gap: '0.45rem' }}>
                        <strong style={{ fontSize: '1.02rem' }}>
                          <span className="mono" style={{ color: 'var(--accent)', marginRight: '0.35rem' }}>
                            #{artifact.id}
                          </span>
                          {artifact.nameEn}
                        </strong>
                        <span className="muted" style={{ fontSize: '0.86rem' }}>
                          ({artifact.namePt})
                        </span>
                        {artifact.targetType === 'passive' ? (
                          <span className="badge badge-purple">Passive</span>
                        ) : (
                          <span className="badge">{artifact.targetType}</span>
                        )}
                      </div>
                      <p style={{ margin: '0.3rem 0 0', fontSize: '0.86rem', color: 'var(--text-secondary)' }}>
                        {artifact.baseRuleV110}
                      </p>
                    </div>
                  </button>

                  <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', flexShrink: 0 }}>
                    <SoundButton soundKey={`artifact:${artifact.id}`} label="SFX" />
                    <button
                      type="button"
                      className="btn btn-sm"
                      onClick={() => {
                        toggleExpand(artifact.id);
                        if (focusedArtifactId !== null) setSearchParams({});
                      }}
                      aria-label={isExpanded ? `Collapse ${artifact.nameEn}` : `Expand ${artifact.nameEn}`}
                      style={{ padding: '0.2rem 0.5rem' }}
                    >
                      <span className="mono" style={{ color: 'var(--accent)' }}>
                        {upgrades.length} / {artifact.upgrades.length}
                      </span>
                      {isExpanded ? <ChevronDown size={16} /> : <ChevronRight size={16} />}
                    </button>
                  </div>
                </div>

                {isExpanded ? (
                  <div style={{ borderTop: '1px solid var(--border-subtle)' }}>
                    <table className="data-table">
                      <thead>
                        <tr>
                          <th style={{ width: '64px' }}>ID</th>
                          <th style={{ width: '240px' }}>Upgrade (EN / PT)</th>
                          <th>Exact v1.10 Rule</th>
                          <th style={{ width: '130px' }}>Tags</th>
                        </tr>
                      </thead>
                      <tbody>
                        {upgrades.map((upg) => {
                          const gem = isGemCostUpgrade(upg);
                          const isFocused = focusedUpgradeId === upg.id;
                          return (
                            <tr
                              key={upg.id}
                              id={`upgrade-${upg.id}`}
                              style={{
                                background: isFocused ? 'var(--accent-soft)' : undefined,
                              }}
                            >
                              <td className="mono" style={{ fontWeight: 700, color: 'var(--accent)' }}>
                                +{upg.id}
                              </td>
                              <td>
                                <div style={{ fontWeight: 600 }}>{upg.nameEn}</div>
                                <div style={{ fontSize: '0.76rem', color: 'var(--text-secondary)' }}>
                                  {upg.namePt}
                                </div>
                              </td>
                              <td style={{ fontSize: '0.86rem' }}>{upg.ruleV110}</td>
                              <td>
                                <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.3rem' }}>
                                  {gem ? (
                                    <span className="badge badge-warn">1 Gem</span>
                                  ) : null}
                                  {SHARED_FAMILIES.filter((f) => matchesFamily(upg, f)).map((f) => (
                                    <span key={f} className="badge badge-info">
                                      {f}
                                    </span>
                                  ))}
                                </div>
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                ) : null}
              </section>
            );
          })}
        </div>

        {filteredArtifacts.length === 0 ? (
          <div className="card" style={{ textAlign: 'center', padding: '2rem', marginTop: '1rem' }}>
            <Sparkles size={22} color="var(--text-muted)" />
            <p style={{ marginTop: '0.5rem', marginBottom: 0 }}>
              No artifacts or upgrades matched your filters.
            </p>
          </div>
        ) : null}

        <PagerNav currentPath="/artifacts" />
      </div>
    </div>
  );
}
