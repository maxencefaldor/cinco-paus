import { useMemo, useState, type MouseEvent } from 'react';
import { Lock, Search, Unlock } from 'lucide-react';
import { EFFECTS } from '../data/effects';
import {
  FREE_FLOATING_SET,
  GOLDEN_UNLOCK_SET,
  GROUPED_EFFECT_ORDER,
  HARDBAN_AFTER,
  HARDBAN_BEFORE,
  K6_ECONOMY_SET,
  SAMPLING_GROUPS,
  SLOT_PRIORS,
  SOFTBAN_AFTER,
  getCrossWandCap,
  getGroupForEffect,
  getPairRelation,
  hasHardBan,
  hasSoftBan,
} from '../data/effectSampling';
import { withBase } from '../lib/base';
import { Sprite, getEffectSprite } from './Sprite';

type AtlasTab = 'matrix' | 'table';
type MatrixOrder = 'grouped' | 'id';
type TableSort = 'grouped' | 'top-heavy' | 'bottom-heavy' | 'id';

const CELL = 11;
const GRID_X = 96;
const GRID_Y = 82;
const GRID_SIZE = 50 * CELL; // 550

function relationMeta(earlier: number, later: number): {
  label: string;
  tone: 'danger' | 'coral' | 'warn' | 'muted' | 'safe';
  detail: string;
} {
  const eA = EFFECTS[earlier];
  const eB = EFFECTS[later];
  const rel = getPairRelation(earlier, later);
  if (rel === 'self') {
    return {
      label: 'Same Effect',
      tone: 'muted',
      detail: `${eA.nameEn} (#${earlier}) cannot appear twice on the same Wand.`,
    };
  }
  if (rel === 'mutual-hard') {
    return {
      label: 'Mutual HardBan (0%)',
      tone: 'danger',
      detail: `${eA.nameEn} (#${earlier}) and ${eB.nameEn} (#${later}) can never share a Wand in either order.`,
    };
  }
  if (rel === 'oneway-hard') {
    const revSoft = hasSoftBan(later, earlier);
    return {
      label: 'One-Way HardBan (0%)',
      tone: 'coral',
      detail: `${eA.nameEn} (#${earlier}) cannot sit above ${eB.nameEn} (#${later}). Reverse (${eB.nameEn} above ${eA.nameEn}) is ${revSoft ? 'SoftBanned (1/3×).' : 'legal.'}`,
    };
  }
  if (rel === 'soft') {
    const revHard = hasHardBan(later, earlier);
    const revSoft = hasSoftBan(later, earlier);
    const revTxt = revHard
      ? 'HardBanned (0%)'
      : revSoft
        ? 'also SoftBanned (1/3×)'
        : 'legal';
    return {
      label: 'SoftBan (1/3×)',
      tone: 'warn',
      detail: `${eA.nameEn} (#${earlier}) above ${eB.nameEn} (#${later}) keeps only 1/3 candidate survival weight. Reverse is ${revTxt}.`,
    };
  }
  const revHard = hasHardBan(later, earlier);
  const revSoft = hasSoftBan(later, earlier);
  const revTxt = revHard
    ? `Reverse (${eB.nameEn} above ${eA.nameEn}) is HardBanned (0%).`
    : revSoft
      ? `Reverse (${eB.nameEn} above ${eA.nameEn}) is SoftBanned (1/3×).`
      : 'Legal in both orders.';
  return {
    label: 'Legal',
    tone: 'safe',
    detail: `${eA.nameEn} (#${earlier}) above ${eB.nameEn} (#${later}) is unconstrained. ${revTxt}`,
  };
}

function heatStyle(pct: number): { background: string; color: string; fontWeight: number } {
  if (pct <= 0) {
    return { background: '#f5f1e6', color: '#a8a092', fontWeight: 500 };
  }
  // Range across 50 effects is roughly 0.65% to 3.40%.
  const t = Math.max(0, Math.min(1, (pct - 0.65) / 2.75));
  if (t < 0.25) {
    return { background: '#eef4fc', color: '#1e3a5f', fontWeight: 500 };
  }
  if (t < 0.5) {
    return { background: '#d4e4f7', color: '#17325c', fontWeight: 500 };
  }
  if (t < 0.75) {
    return { background: '#9bc0ee', color: '#0f2547', fontWeight: 600 };
  }
  return { background: '#1d4ed8', color: '#ffffff', fontWeight: 600 };
}

export function EffectSamplingMatrix() {
  const [tab, setTab] = useState<AtlasTab>('matrix');
  const [order, setOrder] = useState<MatrixOrder>('grouped');
  const [hoverPair, setHoverPair] = useState<readonly [number, number] | null>(null);
  const [lockedPair, setLockedPair] = useState<readonly [number, number] | null>(null);
  const [highlightGroup, setHighlightGroup] = useState<string | null>(null);

  const [tableSort, setTableSort] = useState<TableSort>('grouped');
  const [tableQuery, setTableQuery] = useState('');

  const ids = useMemo(
    () => (order === 'grouped' ? GROUPED_EFFECT_ORDER : EFFECTS.map((e) => e.id)),
    [order],
  );

  const groupSpans = useMemo(() => {
    if (order !== 'grouped') return [];
    const spans: {
      key: string;
      label: string;
      shortLabel: string;
      color: string;
      start: number;
      len: number;
    }[] = [];
    let cursor = 0;
    for (const g of SAMPLING_GROUPS) {
      spans.push({
        key: g.key,
        label: g.label,
        shortLabel: g.shortLabel,
        color: g.color,
        start: cursor,
        len: g.effectIds.length,
      });
      cursor += g.effectIds.length;
    }
    return spans;
  }, [order]);

  const activePair = lockedPair ?? hoverPair;
  const activeIndices = useMemo(() => {
    if (!activePair) return null;
    const r = ids.indexOf(activePair[0]);
    const c = ids.indexOf(activePair[1]);
    return r >= 0 && c >= 0 ? ([r, c] as const) : null;
  }, [activePair, ids]);

  const activeInfo = activePair ? relationMeta(activePair[0], activePair[1]) : null;

  const sortedRows = useMemo(() => {
    const q = tableQuery.trim().toLowerCase();
    const base =
      tableSort === 'grouped'
        ? GROUPED_EFFECT_ORDER.map((id) => EFFECTS[id])
        : [...EFFECTS];

    const filtered = q
      ? base.filter((e) =>
          `${e.id} ${e.nameEn} ${e.namePt} ${e.category}`.toLowerCase().includes(q),
        )
      : base;

    if (tableSort === 'id') {
      return [...filtered].sort((a, b) => a.id - b.id);
    }
    if (tableSort === 'top-heavy') {
      return [...filtered].sort((a, b) => SLOT_PRIORS[a.id].mean - SLOT_PRIORS[b.id].mean);
    }
    if (tableSort === 'bottom-heavy') {
      return [...filtered].sort((a, b) => SLOT_PRIORS[b.id].mean - SLOT_PRIORS[a.id].mean);
    }
    return filtered;
  }, [tableSort, tableQuery]);

  const highlightedIdSet = useMemo(() => {
    if (!highlightGroup) return null;
    const g = SAMPLING_GROUPS.find((x) => x.key === highlightGroup);
    return g ? new Set(g.effectIds) : null;
  }, [highlightGroup]);

  const nonLegalCells = useMemo(() => {
    const cells: {
      readonly rIdx: number;
      readonly cIdx: number;
      readonly rowId: number;
      readonly colId: number;
      readonly fill: string;
    }[] = [];
    for (let rIdx = 0; rIdx < ids.length; rIdx += 1) {
      const rowId = ids[rIdx];
      for (let cIdx = 0; cIdx < ids.length; cIdx += 1) {
        const colId = ids[cIdx];
        const rel = getPairRelation(rowId, colId);
        if (rel === 'legal') continue;
        const fill =
          rel === 'self'
            ? '#ded7c8'
            : rel === 'mutual-hard'
              ? '#991b1b'
              : rel === 'oneway-hard'
                ? '#dc2626'
                : '#d97706';
        cells.push({ rIdx, cIdx, rowId, colId, fill });
      }
    }
    return cells;
  }, [ids]);

  const cellFromPointer = (e: MouseEvent<SVGRectElement>): readonly [number, number] | null => {
    const rect = e.currentTarget.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return null;
    const cIdx = Math.floor(((e.clientX - rect.left) / rect.width) * 50);
    const rIdx = Math.floor(((e.clientY - rect.top) / rect.height) * 50);
    if (rIdx < 0 || rIdx >= 50 || cIdx < 0 || cIdx >= 50) return null;
    return [ids[rIdx], ids[cIdx]] as const;
  };

  return (
    <div className="cp-widget cp-atlas not-content">
      <div className="cp-widget-head">
        <div>
          <div className="cp-widget-title">Effect Sampling Atlas</div>
          <div className="cp-widget-subtitle">
            All 207 HardBans, 44 SoftBans, copy caps, slot locks, and exact slot probabilities across 1,000,000 Wands.
          </div>
        </div>
        <div className="cp-atlas-tabs" role="tablist" aria-label="Sampling atlas view">
          <button
            type="button"
            role="tab"
            aria-selected={tab === 'matrix'}
            className={`cp-widget-btn ${tab === 'matrix' ? 'active' : ''}`}
            onClick={() => setTab('matrix')}
          >
            50×50 Ban Matrix
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={tab === 'table'}
            className={`cp-widget-btn ${tab === 'table' ? 'active' : ''}`}
            onClick={() => setTab('table')}
          >
            Slot Probabilities
          </button>
        </div>
      </div>

      {tab === 'matrix' ? (
        <div className="cp-widget-body">
          <div className="cp-atlas-toolbar">
            <div className="cp-atlas-order" role="group" aria-label="Matrix ordering">
              <button
                type="button"
                className={`cp-widget-btn ${order === 'grouped' ? 'active' : ''}`}
                onClick={() => setOrder('grouped')}
              >
                Grouped by Ban Theory
              </button>
              <button
                type="button"
                className={`cp-widget-btn ${order === 'id' ? 'active' : ''}`}
                onClick={() => {
                  setOrder('id');
                  setHighlightGroup(null);
                }}
              >
                Official ID (#0–#49)
              </button>
            </div>

            <div className="cp-atlas-legend" aria-label="Matrix color legend">
              <span className="cp-atlas-legend-item">
                <span className="cp-swatch" style={{ background: '#991b1b' }} />
                Mutual HardBan (0%)
              </span>
              <span className="cp-atlas-legend-item">
                <span className="cp-swatch" style={{ background: '#dc2626' }} />
                One-Way HardBan (Row → Col)
              </span>
              <span className="cp-atlas-legend-item">
                <span className="cp-swatch" style={{ background: '#d97706' }} />
                SoftBan (1/3×)
              </span>
            </div>
          </div>

          <div className="cp-atlas-readout" aria-live="polite">
            {activePair && activeInfo ? (
              <>
                <div className="cp-atlas-readout-pair">
                  <span className="cp-atlas-eff-tag">
                    <Sprite src={getEffectSprite(activePair[0])} alt="" size={22} />
                    <strong>
                      #{activePair[0]} {EFFECTS[activePair[0]].nameEn}
                    </strong>
                  </span>
                  <span className="cp-atlas-arrow">above</span>
                  <span className="cp-atlas-eff-tag">
                    <Sprite src={getEffectSprite(activePair[1])} alt="" size={22} />
                    <strong>
                      #{activePair[1]} {EFFECTS[activePair[1]].nameEn}
                    </strong>
                  </span>
                  <span className={`cp-atlas-pill cp-atlas-pill-${activeInfo.tone}`}>
                    {activeInfo.label}
                  </span>
                  {lockedPair && (
                    <button
                      type="button"
                      className="cp-atlas-unlock"
                      onClick={() => setLockedPair(null)}
                      title="Unlock selected cell"
                    >
                      <Unlock size={12} aria-hidden="true" />
                      Unlock
                    </button>
                  )}
                </div>
                <div className="cp-atlas-readout-detail">{activeInfo.detail}</div>
              </>
            ) : (
              <div className="cp-atlas-readout-idle">
                <Lock size={13} aria-hidden="true" style={{ opacity: 0.55 }} />
                <span>
                  Hover any cell to read the directed rule (<strong>Row</strong> in an earlier slot above{' '}
                  <strong>Column</strong> in a lower slot). Click a cell to lock it.
                </span>
              </div>
            )}
          </div>

          <div className="cp-atlas-svg-wrap">
            <svg
              viewBox={`0 0 ${GRID_X + GRID_SIZE + 34} ${GRID_Y + GRID_SIZE + 14}`}
              className="cp-atlas-svg"
              role="img"
              aria-label="50 by 50 Effect Sampling Ban Matrix"
              onMouseLeave={() => setHoverPair(null)}
            >
              {/* Axis captions */}
              <text
                x={GRID_X + GRID_SIZE / 2}
                y={13}
                textAnchor="middle"
                className="cp-atlas-axis-title"
              >
                Later Slot (Column) →
              </text>
              <text
                x={12}
                y={GRID_Y + GRID_SIZE / 2}
                textAnchor="middle"
                transform={`rotate(-90 12 ${GRID_Y + GRID_SIZE / 2})`}
                className="cp-atlas-axis-title"
              >
                ← Earlier Slot (Row)
              </text>

              {/* Grid parchment backdrop */}
              <rect
                x={GRID_X}
                y={GRID_Y}
                width={GRID_SIZE}
                height={GRID_SIZE}
                fill="#faf7f0"
                stroke="#bfb6a4"
                strokeWidth={1}
              />

              {/* Group brackets & labels (Grouped mode) */}
              {order === 'grouped'
                ? groupSpans.map((sp) => {
                    const x0 = GRID_X + sp.start * CELL;
                    const y0 = GRID_Y + sp.start * CELL;
                    const spanPx = sp.len * CELL;
                    const midX = x0 + spanPx / 2;
                    const midY = y0 + spanPx / 2;
                    const isFocused = highlightGroup === sp.key;
                    return (
                      <g key={sp.key}>
                        {/* Top color bar */}
                        <rect
                          x={x0 + 0.5}
                          y={GRID_Y - 7}
                          width={spanPx - 1}
                          height={5}
                          rx={1.5}
                          fill={sp.color}
                          opacity={highlightGroup && !isFocused ? 0.35 : 0.92}
                        />
                        {/* Top angled label */}
                        <text
                          x={midX}
                          y={GRID_Y - 12}
                          textAnchor="start"
                          transform={`rotate(-36 ${midX} ${GRID_Y - 12})`}
                          className="cp-atlas-group-label"
                          fill={isFocused ? sp.color : '#3b352c'}
                          fontWeight={isFocused ? 700 : 600}
                        >
                          {sp.shortLabel}
                        </text>

                        {/* Left color bar */}
                        <rect
                          x={GRID_X - 7}
                          y={y0 + 0.5}
                          width={5}
                          height={spanPx - 1}
                          rx={1.5}
                          fill={sp.color}
                          opacity={highlightGroup && !isFocused ? 0.35 : 0.92}
                        />
                        {/* Left group label */}
                        <text
                          x={GRID_X - 11}
                          y={midY + 3.5}
                          textAnchor="end"
                          className="cp-atlas-group-label"
                          fill={isFocused ? sp.color : '#3b352c'}
                          fontWeight={isFocused ? 700 : 600}
                        >
                          {sp.shortLabel}
                        </text>

                        {/* Subtle group dividers */}
                        {sp.start > 0 && (
                          <>
                            <line
                              x1={x0}
                              y1={GRID_Y}
                              x2={x0}
                              y2={GRID_Y + GRID_SIZE}
                              stroke="#c7bfb0"
                              strokeWidth={1}
                            />
                            <line
                              x1={GRID_X}
                              y1={y0}
                              x2={GRID_X + GRID_SIZE}
                              y2={y0}
                              stroke="#c7bfb0"
                              strokeWidth={1}
                            />
                          </>
                        )}
                      </g>
                    );
                  })
                : /* Official ID ticks every 5 */
                  Array.from({ length: 10 }, (_, k) => k * 5).map((tick) => {
                    const px = GRID_X + tick * CELL;
                    const py = GRID_Y + tick * CELL;
                    return (
                      <g key={tick}>
                        <text
                          x={px + CELL / 2}
                          y={GRID_Y - 8}
                          textAnchor="middle"
                          className="cp-atlas-id-tick"
                        >
                          #{tick}
                        </text>
                        <text
                          x={GRID_X - 8}
                          y={py + CELL * 0.78}
                          textAnchor="end"
                          className="cp-atlas-id-tick"
                        >
                          #{tick}
                        </text>
                        {tick > 0 && (
                          <>
                            <line
                              x1={px}
                              y1={GRID_Y}
                              x2={px}
                              y2={GRID_Y + GRID_SIZE}
                              stroke="#e2dbd0"
                              strokeWidth={0.8}
                            />
                            <line
                              x1={GRID_X}
                              y1={py}
                              x2={GRID_X + GRID_SIZE}
                              y2={py}
                              stroke="#e2dbd0"
                              strokeWidth={0.8}
                            />
                          </>
                        )}
                      </g>
                    );
                  })}

              {/* Crosshair band on hover / lock */}
              {activeIndices && (
                <g pointerEvents="none">
                  <rect
                    x={GRID_X}
                    y={GRID_Y + activeIndices[0] * CELL}
                    width={GRID_SIZE}
                    height={CELL}
                    fill="rgba(29, 78, 216, 0.11)"
                  />
                  <rect
                    x={GRID_X + activeIndices[1] * CELL}
                    y={GRID_Y}
                    width={CELL}
                    height={GRID_SIZE}
                    fill="rgba(29, 78, 216, 0.11)"
                  />
                </g>
              )}

              {/* Sparse non-legal matrix cells (~300 rects instead of 2,500) */}
              {nonLegalCells.map(({ rIdx, cIdx, rowId, colId, fill }) => {
                const dimmed =
                  highlightedIdSet !== null &&
                  !highlightedIdSet.has(rowId) &&
                  !highlightedIdSet.has(colId);
                return (
                  <rect
                    key={`${rowId}-${colId}`}
                    x={GRID_X + cIdx * CELL + 0.75}
                    y={GRID_Y + rIdx * CELL + 0.75}
                    width={CELL - 1.5}
                    height={CELL - 1.5}
                    rx={1.5}
                    fill={fill}
                    opacity={dimmed ? 0.2 : 1}
                    pointerEvents="none"
                  />
                );
              })}

              {/* Single transparent hit-target over the 50x50 grid */}
              <rect
                x={GRID_X}
                y={GRID_Y}
                width={GRID_SIZE}
                height={GRID_SIZE}
                fill="transparent"
                style={{ cursor: 'crosshair' }}
                onMouseMove={(e) => {
                  const pair = cellFromPointer(e);
                  if (pair) setHoverPair(pair);
                }}
                onMouseLeave={() => setHoverPair(null)}
                onClick={(e) => {
                  const pair = cellFromPointer(e);
                  if (!pair) return;
                  setLockedPair((prev) =>
                    prev && prev[0] === pair[0] && prev[1] === pair[1] ? null : pair,
                  );
                }}
              />

              {/* Active cell outline */}
              {activeIndices && (
                <rect
                  x={GRID_X + activeIndices[1] * CELL}
                  y={GRID_Y + activeIndices[0] * CELL}
                  width={CELL}
                  height={CELL}
                  fill="none"
                  stroke="#111827"
                  strokeWidth={1.6}
                  pointerEvents="none"
                />
              )}
            </svg>
          </div>

          {order === 'grouped' && (
            <div className="cp-atlas-groups">
              {SAMPLING_GROUPS.map((g) => {
                const active = highlightGroup === g.key;
                return (
                  <button
                    key={g.key}
                    type="button"
                    className={`cp-atlas-group-chip ${active ? 'active' : ''}`}
                    onClick={() => setHighlightGroup(active ? null : g.key)}
                  >
                    <span className="cp-atlas-group-dot" style={{ background: g.color }} />
                    <span>{g.label}</span>
                  </button>
                );
              })}
            </div>
          )}
        </div>
      ) : (
        <div className="cp-widget-body">
          <div className="cp-atlas-toolbar">
            <div className="cp-atlas-order" role="group" aria-label="Sort 50 Effects">
              {(
                [
                  ['grouped', 'By Group'],
                  ['top-heavy', 'Top-Heavy First'],
                  ['bottom-heavy', 'Bottom-Heavy First'],
                  ['id', 'ID #0–#49'],
                ] as const
              ).map(([key, label]) => (
                <button
                  key={key}
                  type="button"
                  className={`cp-widget-btn ${tableSort === key ? 'active' : ''}`}
                  onClick={() => setTableSort(key)}
                >
                  {label}
                </button>
              ))}
            </div>

            <div className="cp-search-wrap" style={{ maxWidth: 230 }}>
              <Search size={14} className="cp-search-icon" aria-hidden="true" />
              <input
                type="search"
                className="cp-search-input"
                value={tableQuery}
                onChange={(e) => setTableQuery(e.target.value)}
                placeholder="Filter Effects..."
                aria-label="Filter slot skew table"
              />
            </div>
          </div>

          <div className="cp-table-scroll cp-atlas-table-wrap">
            <table className="cp-catalog-table cp-atlas-table">
              <thead>
                <tr>
                  <th>Effect</th>
                  <th>Cap</th>
                  <th>Rules</th>
                  <th title="HardBan outgoing / incoming">Bans ↓/↑</th>
                  <th>S0</th>
                  <th>S1</th>
                  <th>S2</th>
                  <th>S3</th>
                  <th>S4</th>
                  <th>Wand %</th>
                </tr>
              </thead>
              <tbody>
                {sortedRows.map((eff) => {
                  const prior = SLOT_PRIORS[eff.id];
                  const cap = getCrossWandCap(eff.id);
                  const grp = getGroupForEffect(eff.id);
                  const hbOut = (HARDBAN_AFTER[eff.id] ?? []).length;
                  const hbIn = (HARDBAN_BEFORE[eff.id] ?? []).length;
                  const sbOut = (SOFTBAN_AFTER[eff.id] ?? []).length;

                  const tags: { label: string; cls: string }[] = [];
                  if (eff.id === 29) tags.push({ label: 'No S0', cls: 'cp-tag-lock' });
                  if (eff.id === 39) tags.push({ label: 'No S4', cls: 'cp-tag-lock' });
                  if (eff.id === 25) tags.push({ label: 'Game 5+', cls: 'cp-tag-lock' });
                  if (K6_ECONOMY_SET.has(eff.id)) tags.push({ label: 'K6', cls: 'cp-tag-k6' });
                  if (GOLDEN_UNLOCK_SET.has(eff.id)) tags.push({ label: 'G4', cls: 'cp-tag-g4' });
                  if (FREE_FLOATING_SET.has(eff.id)) tags.push({ label: 'Free', cls: 'cp-tag-free' });

                  return (
                    <tr key={eff.id}>
                      <td>
                        <div className="cp-atlas-eff-cell">
                          <span
                            className="cp-atlas-group-dot"
                            style={{ background: grp.color }}
                            title={grp.label}
                          />
                          <Sprite src={getEffectSprite(eff.id)} alt="" size={24} />
                          <a href={withBase(`/effects/${eff.id}/`)} className="cp-cell-link">
                            <span className="cp-mono-val" style={{ marginRight: 4 }}>
                              #{eff.id}
                            </span>
                            {eff.nameEn}
                          </a>
                        </div>
                      </td>
                      <td>
                        <span className={`cp-cap-pill cp-cap-${cap}`}>{cap}×</span>
                      </td>
                      <td>
                        <div className="cp-atlas-tags">
                          {tags.length > 0 ? (
                            tags.map((t) => (
                              <span key={t.label} className={`cp-mini-tag ${t.cls}`}>
                                {t.label}
                              </span>
                            ))
                          ) : (
                            <span className="cp-atlas-dash">—</span>
                          )}
                        </div>
                      </td>
                      <td className="cp-mono-val" style={{ whiteSpace: 'nowrap', fontSize: '0.76rem' }}>
                        {hbOut}/{hbIn}
                        {sbOut > 0 && (
                          <span style={{ color: '#b45309', marginLeft: 3 }} title="SoftBans below">
                            ~{sbOut}
                          </span>
                        )}
                      </td>
                      {prior.slots.map((pct, sIdx) => {
                        const st = heatStyle(pct);
                        return (
                          <td
                            key={sIdx}
                            className="cp-heat-cell"
                            style={{
                              background: st.background,
                              color: st.color,
                              fontWeight: st.fontWeight,
                            }}
                          >
                            {pct === 0 ? '0' : pct.toFixed(2)}
                          </td>
                        );
                      })}
                      <td className="cp-mono-val" style={{ whiteSpace: 'nowrap', fontWeight: 600 }}>
                        {prior.wand.toFixed(1)}%{prior.streakOnly ? '*' : ''}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          <div className="cp-atlas-footnote">
            <strong>Tags:</strong> <code>K6</code> Economy mutual-exclusion clique, <code>G4</code> unlocks Golden re-rolls when in slot 4, <code>Free</code> zero HardBans in either direction. <code>*</code> Drain (#25) is 0.0% in Games 1–4; values shown are for Streak Game 5+.
          </div>
        </div>
      )}
    </div>
  );
}
