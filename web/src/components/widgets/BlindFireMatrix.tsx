import { useState } from 'react';
import { Crosshair, Shield } from 'lucide-react';
import { cincoData, getAnimalSprite } from '../../hooks/useWikiData';
import type { BlindFireRow } from '../../types/wiki';
import { Sprite } from '../Sprite';

type GeometryMode = 'open' | 'wallBacked';

export function BlindFireMatrix() {
  const [geometry, setGeometry] = useState<GeometryMode>('open');
  const [wizardHp, setWizardHp] = useState<number>(5);

  const rows: BlindFireRow[] =
    geometry === 'open'
      ? cincoData.theoremsData.blindFireMatrix.open
      : cincoData.theoremsData.blindFireMatrix.wallBacked;

  const getVerdict = (row: BlindFireRow) => {
    const meleeLethal = row.meleeCost >= wizardHp;
    if (meleeLethal) {
      return {
        label: geometry === 'wallBacked' ? 'BLIND-FIRE (AVOID WALL!)' : 'BLIND-FIRE (ONLY SURVIVAL)',
        cls: geometry === 'wallBacked' ? 'badge-warn' : 'badge-good',
        note:
          geometry === 'wallBacked'
            ? `Melee is 100% lethal at ${wizardHp} HP; open blind-fire gives ~5.6% higher survival than wall-backed (10.6% Explosion self-kill).`
            : `Melee is 100% lethal at ${wizardHp} HP; blind-fire gives ${row.safeTurn.toFixed(1)}% immediate survival!`,
      };
    }
    if (row.netHpSaved > 0) {
      return {
        label: 'BLIND-FIRE',
        cls: 'badge-good',
        note: `Saves +${row.netHpSaved.toFixed(3)} expected HP vs. melee + ~14 bits of scouting. ${row.verdict}`,
      };
    }
    return {
      label: 'MELEE',
      cls: 'badge-danger',
      note:
        row.speciesId === 0 && wizardHp < 5
          ? 'Even with Shrimp Cocktail active (<5 HP), blind-fire still loses ~0.60 HP vs. free melee.'
          : row.verdict,
    };
  };

  return (
    <div className="widget-box">
      <div className="widget-head">
        <div>
          <div className="widget-title">
            <Crosshair size={17} color="var(--accent)" />
            <span>Blind-Fire vs. Melee Exact Crossover Matrix (N = 50,000 / species)</span>
          </div>
          <div className="widget-sub">
            Exact Rust v1.10 Monte Carlo phase transition at 3 HP — toggle board geometry and Wizard HP to inspect live verdicts.
          </div>
        </div>

        <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.6rem', alignItems: 'center' }}>
          <div className="segmented" role="group" aria-label="Geometry mode">
            <button
              type="button"
              className={`seg-btn ${geometry === 'open' ? 'active' : ''}`}
              onClick={() => setGeometry('open')}
            >
              Open Point-Blank
            </button>
            <button
              type="button"
              className={`seg-btn ${geometry === 'wallBacked' ? 'active' : ''}`}
              onClick={() => setGeometry('wallBacked')}
            >
              Wall-Backed
            </button>
          </div>

          <div className="segmented" role="group" aria-label="Wizard HP">
            <span
              style={{
                fontSize: '0.73rem',
                color: 'var(--text-muted)',
                padding: '0 0.4rem',
                display: 'inline-flex',
                alignItems: 'center',
                gap: '0.25rem',
              }}
            >
              <Shield size={12} /> HP
            </span>
            {[1, 2, 3, 4, 5].map((hp) => (
              <button
                key={hp}
                type="button"
                className={`seg-btn ${wizardHp === hp ? 'active' : ''}`}
                onClick={() => setWizardHp(hp)}
              >
                {hp}
              </button>
            ))}
          </div>
        </div>
      </div>

      <div className="widget-body" style={{ padding: 0 }}>
        <div className="table-wrap" style={{ margin: 0, border: 'none', borderRadius: 0 }}>
          <table className="data-table">
            <thead>
              <tr>
                <th>Animal</th>
                <th>1-Cast Kill</th>
                <th>Safe Turn</th>
                <th>Pure Dud</th>
                <th>Backfire</th>
                <th>E[Enc. HP]</th>
                <th>Melee HP</th>
                <th>Net ΔHP</th>
                <th>Optimal Verdict</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((row) => {
                const verdict = getVerdict(row);
                return (
                  <tr key={row.speciesId} title={verdict.note}>
                    <td>
                      <div style={{ display: 'flex', alignItems: 'center', gap: '0.55rem' }}>
                        <Sprite
                          src={getAnimalSprite(row.speciesId)}
                          alt={row.species}
                          size={26}
                          fallbackText={row.species.slice(0, 2)}
                        />
                        <div>
                          <div style={{ fontWeight: 700 }}>{row.species}</div>
                          <div className="mono" style={{ fontSize: '0.72rem', color: 'var(--text-muted)' }}>
                            {row.hp} HP
                          </div>
                        </div>
                      </div>
                    </td>
                    <td className="mono">{row.killRate.toFixed(2)}%</td>
                    <td className="mono">{row.safeTurn.toFixed(2)}%</td>
                    <td className="mono">{row.pureDud.toFixed(2)}%</td>
                    <td className="mono" style={{ color: 'var(--danger)' }}>
                      {row.backfire.toFixed(2)}%
                    </td>
                    <td className="mono">{row.totalEncHp.toFixed(3)}</td>
                    <td className="mono">
                      {row.meleeCost}
                      {row.meleeCost >= wizardHp ? (
                        <span style={{ color: 'var(--danger)', marginLeft: '0.25rem' }}>☠</span>
                      ) : null}
                    </td>
                    <td
                      className="mono"
                      style={{
                        fontWeight: 700,
                        color: row.netHpSaved > 0 ? 'var(--good)' : 'var(--danger)',
                      }}
                    >
                      {row.netHpSaved > 0 ? `+${row.netHpSaved.toFixed(3)}` : row.netHpSaved.toFixed(3)}
                    </td>
                    <td>
                      <span className={`badge ${verdict.cls}`}>{verdict.label}</span>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>

        <div
          style={{
            padding: '0.75rem 1.1rem',
            borderTop: '1px solid var(--border-subtle)',
            background: 'var(--bg-inset)',
            fontSize: '0.8rem',
            color: 'var(--text-secondary)',
            display: 'flex',
            flexWrap: 'wrap',
            justifyContent: 'space-between',
            gap: '0.5rem',
          }}
        >
          <span>
            {geometry === 'wallBacked'
              ? 'Wall-backed activates ExactTarget (13) (+6–10% kill rate) AND 10.63% point-blank Explosion (3) self-damage.'
              : 'Open lanes have 0.00% Explosion self-damage; Rooster has 0.00% upward-Polymorph risk (already max 4 HP).'}
          </span>
          <span className="mono" style={{ color: 'var(--accent)' }}>
            Wizard HP = {wizardHp}/5 · Hover any row for exact rationale
          </span>
        </div>
      </div>
    </div>
  );
}
