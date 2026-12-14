import { useMemo, useState } from 'react';
import { BarChart3, Sparkles } from 'lucide-react';
import { cincoData } from '../../hooks/useWikiData';
import type { ScoutingBenchmarkRow } from '../../types/wiki';

type Regime = 'turn1' | 'midZone';
type SortKey = 'eig' | 'hp';

export function ScoutingChart() {
  const [regime, setRegime] = useState<Regime>('turn1');
  const [sortBy, setSortBy] = useState<SortKey>('eig');

  const rows = useMemo(() => {
    const list = [...cincoData.theoremsData.scoutingBenchmarks];
    list.sort((a, b) => {
      if (sortBy === 'eig') {
        return regime === 'turn1' ? b.turn1Bits - a.turn1Bits : b.midZoneBits - a.midZoneBits;
      }
      return regime === 'turn1'
        ? b.turn1DeltaHp - a.turn1DeltaHp
        : b.midZoneDeltaHp - a.midZoneDeltaHp;
    });
    return list;
  }, [regime, sortBy]);

  const maxEig = Math.max(
    ...rows.map((r) => (regime === 'turn1' ? r.turn1Bits : r.midZoneBits)),
    16,
  );

  const classifyRow = (row: ScoutingBenchmarkRow) => {
    const p = row.pattern.toLowerCase();
    if (p.includes('3-wall niche')) return 'refuted';
    if (p.includes('animal') && p.includes('any range')) return 'pareto';
    if (p.includes('l-corner') || p.includes('center (2,2) empty')) return 'optimal-empty';
    if (p.includes('board-optimal')) return 'ceiling';
    return 'standard';
  };

  return (
    <div className="widget-box">
      <div className="widget-head">
        <div>
          <div className="widget-title">
            <BarChart3 size={17} color="var(--accent)" />
            <span>Shannon EIG Scouting Benchmark (Turn 1 vs. Mid-Zone)</span>
          </div>
          <div className="widget-sub">
            Expected Information Gain in bits (exact Bayesian belief state across 500 Zones) paired with mean HP delta.
          </div>
        </div>

        <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.5rem' }}>
          <div className="segmented">
            <button
              type="button"
              className={`seg-btn ${regime === 'turn1' ? 'active' : ''}`}
              onClick={() => setRegime('turn1')}
            >
              R1 · Turn 1 (5 HP)
            </button>
            <button
              type="button"
              className={`seg-btn ${regime === 'midZone' ? 'active' : ''}`}
              onClick={() => setRegime('midZone')}
            >
              R2 · Mid-Zone (4 HP, 0-Chg)
            </button>
          </div>
          <div className="segmented">
            <button
              type="button"
              className={`seg-btn ${sortBy === 'eig' ? 'active' : ''}`}
              onClick={() => setSortBy('eig')}
            >
              Sort: EIG
            </button>
            <button
              type="button"
              className={`seg-btn ${sortBy === 'hp' ? 'active' : ''}`}
              onClick={() => setSortBy('hp')}
            >
              Sort: HP Safety
            </button>
          </div>
        </div>
      </div>

      <div className="widget-body">
        <div style={{ display: 'flex', flexDirection: 'column', gap: '0.55rem' }}>
          {rows.map((row) => {
            const eig = regime === 'turn1' ? row.turn1Bits : row.midZoneBits;
            const pctOpt = regime === 'turn1' ? row.r1PctOpt : row.r2PctOpt;
            const dudIg = regime === 'turn1' ? row.r1DudIg : row.r2DudIg;
            const hpDelta = regime === 'turn1' ? row.turn1DeltaHp : row.midZoneDeltaHp;
            const tag = classifyRow(row);

            const barColor =
              tag === 'pareto'
                ? 'var(--good)'
                : tag === 'refuted'
                  ? 'var(--danger)'
                  : tag === 'optimal-empty'
                    ? 'var(--accent)'
                    : tag === 'ceiling'
                      ? 'var(--info)'
                      : 'rgba(236, 234, 228, 0.35)';

            return (
              <div
                key={row.pattern}
                title={`${row.verdict} (${pctOpt.toFixed(1)}% of optimal · Dud IG: ${dudIg.toFixed(2)} bits)`}
                style={{
                  display: 'grid',
                  gridTemplateColumns: 'minmax(160px, 235px) 1fr 145px',
                  alignItems: 'center',
                  gap: '0.75rem',
                  padding: '0.35rem 0.5rem',
                  borderRadius: '6px',
                  background:
                    tag === 'pareto'
                      ? 'rgba(76, 201, 155, 0.07)'
                      : tag === 'refuted'
                        ? 'rgba(232, 100, 114, 0.08)'
                        : 'transparent',
                }}
              >
                <div style={{ fontSize: '0.82rem', fontWeight: tag !== 'standard' ? 700 : 500 }}>
                  {row.pattern}
                  {tag === 'pareto' ? (
                    <span className="badge badge-good" style={{ marginLeft: '0.4rem', fontSize: '0.64rem' }}>
                      Pareto Best
                    </span>
                  ) : tag === 'refuted' ? (
                    <span className="badge badge-danger" style={{ marginLeft: '0.4rem', fontSize: '0.64rem' }}>
                      -1.3b Trap
                    </span>
                  ) : null}
                </div>

                <div>
                  <div className="progress-track" style={{ height: '10px' }}>
                    <div
                      className="progress-fill"
                      style={{
                        width: `${(eig / maxEig) * 100}%`,
                        background: barColor,
                      }}
                    />
                  </div>
                </div>

                <div
                  className="mono"
                  style={{
                    fontSize: '0.76rem',
                    display: 'flex',
                    justifyContent: 'space-between',
                    gap: '0.45rem',
                  }}
                >
                  <strong style={{ color: barColor === 'rgba(236, 234, 228, 0.35)' ? 'var(--text-primary)' : barColor }}>
                    {eig.toFixed(2)} b
                  </strong>
                  <span style={{ color: hpDelta >= -0.2 ? 'var(--good)' : 'var(--text-secondary)' }}>
                    {hpDelta.toFixed(3)} HP
                  </span>
                </div>
              </div>
            );
          })}
        </div>

        <div
          style={{
            marginTop: '1rem',
            padding: '0.75rem 0.9rem',
            borderRadius: 'var(--radius-sm)',
            background: 'var(--bg-inset)',
            border: '1px solid var(--border-subtle)',
            fontSize: '0.8rem',
            color: 'var(--text-secondary)',
            display: 'flex',
            gap: '0.5rem',
            alignItems: 'flex-start',
          }}
        >
          <Sparkles size={15} color="var(--accent)" style={{ flexShrink: 0, marginTop: '2px' }} />
          <span>
            <strong>Key Refutation:</strong> Firing into a 1-tile <strong>East 3-Wall Niche</strong> loses <strong>1.27–1.30 bits</strong> versus an <strong>East L-Corner</strong> because a U-niche kills <code>Reflection (42)</code>, <code>Build (30)</code>, and <code>Thorns (33)</code> (34.67% combined mass) to chase <code>HiddenTreasure (37)</code> (9.76%). Meanwhile, <strong>Safe-Range Animal Blind-Fire</strong> Pareto-dominates every empty lane on both EIG (+2.7–3.2 bits) and HP safety!
          </span>
        </div>
      </div>
    </div>
  );
}
