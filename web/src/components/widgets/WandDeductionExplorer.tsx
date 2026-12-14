import { useMemo, useState } from 'react';
import { RotateCcw, ShieldAlert, Sparkles, Wand2 } from 'lucide-react';
import { cincoData, getEffectById, getEffectSprite } from '../../hooks/useWikiData';
import type { EffectEntry } from '../../types/wiki';
import { Sprite } from '../Sprite';

type SlotAssignment = [
  number | null,
  number | null,
  number | null,
  number | null,
  number | null,
];

interface CandidateEval {
  effect: EffectEntry;
  prob: number;
  softPenaltyCount: number;
  softPartners: number[];
}

interface SlotAnalysis {
  slot: number;
  assigned: number | null;
  candidates: CandidateEval[];
  entropyBits: number;
  hardBlockedBy: { effectId: number; reason: string }[];
  goldenLockedOut: boolean;
}

const EMPTY_SLOTS: SlotAssignment = [null, null, null, null, null];

export function WandDeductionExplorer() {
  const [slots, setSlots] = useState<SlotAssignment>([null, null, null, null, null]);
  const [activeSlot, setActiveSlot] = useState<number>(0);
  const [hasUpgradedAnimals, setHasUpgradedAnimals] = useState<boolean>(false);
  const [forgetMode, setForgetMode] = useState<boolean>(false);
  const [pickerQuery, setPickerQuery] = useState<string>('');
  const [pickerOpen, setPickerOpen] = useState<boolean>(false);

  const hardBanSet = useMemo(() => {
    const s = new Set<string>();
    for (const [u, v] of cincoData.sampling.hardbanEdges) {
      s.add(`${u}->${v}`);
    }
    return s;
  }, []);

  const softBanSet = useMemo(() => {
    const s = new Set<string>();
    for (const [u, v] of cincoData.sampling.softbanEdges) {
      s.add(`${u}->${v}`);
    }
    return s;
  }, []);

  const goldenUnlockSet = useMemo(
    () => new Set<number>(cincoData.sampling.goldenUnlock),
    [],
  );

  const treasureCliqueSet = useMemo(
    () => new Set<number>(cincoData.sampling.treasureClique),
    [],
  );

  const cliqueHolder = useMemo(() => {
    for (let i = 0; i < 5; i++) {
      const id = slots[i];
      if (id !== null && id !== undefined && treasureCliqueSet.has(id)) {
        return { slot: i, effectId: id };
      }
    }
    return null;
  }, [slots, treasureCliqueSet]);

  const slot4Id = slots[4];
  const slot4UnlocksGolden =
    slot4Id === null ? null : goldenUnlockSet.has(slot4Id);

  const analyses = useMemo<SlotAnalysis[]>(() => {
    return [0, 1, 2, 3, 4].map((slot) => {
      const assigned = slots[slot] ?? null;
      if (assigned !== null) {
        return {
          slot,
          assigned,
          candidates: [],
          entropyBits: 0,
          hardBlockedBy: [],
          goldenLockedOut: false,
        };
      }

      const hardBlockedBy: { effectId: number; reason: string }[] = [];
      const raw: { effect: EffectEntry; weight: number; softPartners: number[] }[] = [];
      let goldenLockedOut = false;

      for (const eff of cincoData.effects) {
        const c = eff.id;

        // Already on wand
        if (slots.includes(c)) continue;

        // Streak-gated Drain (25)
        if (c === 25 && !hasUpgradedAnimals) continue;

        // Positional hard rules
        if (c === 29 && slot === 0) {
          hardBlockedBy.push({ effectId: c, reason: 'Additional never in slot 0' });
          continue;
        }
        if (c === 39 && slot === 4) {
          goldenLockedOut = true;
          hardBlockedBy.push({ effectId: c, reason: 'Golden never in slot 4' });
          continue;
        }
        if (c === 39 && forgetMode && slot4Id !== null && !goldenUnlockSet.has(slot4Id)) {
          goldenLockedOut = true;
          hardBlockedBy.push({
            effectId: c,
            reason: `slot 4 (#${slot4Id}) ∉ GOLDEN_UNLOCK`,
          });
          continue;
        }

        // Check directed HARDBAN and SOFTBAN against every assigned slot
        let blockedReason: string | null = null;
        const softPartners: number[] = [];

        for (let other = 0; other < 5; other++) {
          const otherId = slots[other];
          if (otherId === null || otherId === undefined || other === slot) continue;
          if (other < slot) {
            if (hardBanSet.has(`${otherId}->${c}`)) {
              blockedReason = `HardBanned below slot ${other} (#${otherId})`;
              break;
            }
            if (softBanSet.has(`${otherId}->${c}`)) {
              softPartners.push(otherId);
            }
          } else {
            if (hardBanSet.has(`${c}->${otherId}`)) {
              blockedReason = `HardBans slot ${other} (#${otherId}) below`;
              break;
            }
            if (softBanSet.has(`${c}->${otherId}`)) {
              softPartners.push(otherId);
            }
          }
        }

        if (blockedReason) {
          hardBlockedBy.push({ effectId: c, reason: blockedReason });
          continue;
        }

        const basePrior =
          eff.slotProbs[slot] && eff.slotProbs[slot] > 0
            ? eff.slotProbs[slot]
            : c === 25 && hasUpgradedAnimals
              ? 0.014
              : 0.015;
        const softFactor = Math.pow(1 / 3, softPartners.length);
        raw.push({
          effect: eff,
          weight: basePrior * softFactor,
          softPartners,
        });
      }

      const totalWeight = raw.reduce((acc, item) => acc + item.weight, 0);
      const candidates: CandidateEval[] = raw
        .map((item) => ({
          effect: item.effect,
          prob: totalWeight > 0 ? item.weight / totalWeight : 0,
          softPenaltyCount: item.softPartners.length,
          softPartners: item.softPartners,
        }))
        .sort((a, b) => b.prob - a.prob);

      const entropyBits = candidates.reduce((acc, c) => {
        if (c.prob <= 0) return acc;
        return acc - c.prob * Math.log2(c.prob);
      }, 0);

      return {
        slot,
        assigned: null,
        candidates,
        entropyBits,
        hardBlockedBy,
        goldenLockedOut,
      };
    });
  }, [slots, hasUpgradedAnimals, forgetMode, slot4Id, goldenUnlockSet, hardBanSet, softBanSet]);

  const currentAnalysis = analyses[activeSlot] ?? analyses[0]!;
  const totalEntropy = analyses.reduce((acc, a) => acc + a.entropyBits, 0);

  const setSlotValue = (slotIdx: number, effectId: number | null) => {
    setSlots((prev) => {
      const next: SlotAssignment = [...prev] as SlotAssignment;
      // Avoid duplicates if selecting an effect already in another slot
      if (effectId !== null) {
        for (let i = 0; i < 5; i++) {
          if (next[i] === effectId) next[i] = null;
        }
      }
      next[slotIdx] = effectId;
      return next;
    });
    setPickerOpen(false);
    setPickerQuery('');
  };

  const pickerEffects = useMemo(() => {
    const q = pickerQuery.trim().toLowerCase();
    return cincoData.effects.filter((eff) => {
      if (eff.id === 25 && !hasUpgradedAnimals) return false;
      if (!q) return true;
      return `${eff.id} ${eff.nameEn} ${eff.namePt} ${eff.category}`
        .toLowerCase()
        .includes(q);
    });
  }, [pickerQuery, hasUpgradedAnimals]);

  return (
    <div className="widget-box">
      <div className="widget-head">
        <div>
          <div className="widget-title">
            <Wand2 size={17} color="var(--accent)" />
            <span>Interactive Wand Slot Deduction Explorer</span>
          </div>
          <div className="widget-sub">
            Assign any known slots to compute exact surviving candidates under 207 HARDBAN edges, 44 SOFTBAN (1/3) penalties, the K₆ treasure clique, and the Golden terminal-slot law.
          </div>
        </div>
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.45rem', alignItems: 'center' }}>
          <button
            type="button"
            className={`btn btn-sm ${hasUpgradedAnimals ? 'btn-accent' : ''}`}
            onClick={() => setHasUpgradedAnimals((v) => !v)}
            title="Streak Game 5+ unlocks Effect #25 Drain"
          >
            Streak 5+ (Drain): {hasUpgradedAnimals ? 'ON' : 'OFF'}
          </button>
          <button
            type="button"
            className={`btn btn-sm ${forgetMode ? 'btn-accent' : ''}`}
            onClick={() => setForgetMode((v) => !v)}
            title="Apply exact Forget / sample_slot Golden terminal-slot rule"
          >
            Forget Re-roll Law: {forgetMode ? 'ON' : 'OFF'}
          </button>
          <button
            type="button"
            className="btn btn-sm"
            onClick={() => {
              setSlots([...EMPTY_SLOTS] as SlotAssignment);
              setActiveSlot(0);
              setPickerOpen(false);
            }}
          >
            <RotateCcw size={13} />
            <span>Reset</span>
          </button>
        </div>
      </div>

      <div className="widget-body">
        {/* Presets & Global Status */}
        <div
          style={{
            display: 'flex',
            flexWrap: 'wrap',
            justifyContent: 'space-between',
            alignItems: 'center',
            gap: '0.6rem',
            marginBottom: '1rem',
          }}
        >
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.4rem' }}>
            <span className="badge badge-info">
              Wand Entropy: {totalEntropy.toFixed(2)} bits
            </span>
            {cliqueHolder ? (
              <span className="badge badge-purple">
                K₆ Clique Locked by #{cliqueHolder.effectId} ({getEffectById(cliqueHolder.effectId)?.nameEn})
              </span>
            ) : (
              <span className="badge badge-good">K₆ Economy Clique: Open (6/6)</span>
            )}
            {slot4UnlocksGolden === null ? (
              <span className="badge">Golden (39) Terminal Law: slot 4 unknown (31.1% unlock)</span>
            ) : slot4UnlocksGolden ? (
              <span className="badge badge-accent">
                Golden (39) UNLOCKED by slot 4 (#{slot4Id})
              </span>
            ) : (
              <span className="badge badge-danger">
                Golden (39) 0.00% under Forget (slot 4 #{slot4Id} ∉ G)
              </span>
            )}
          </div>

          <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.35rem' }}>
            <button
              type="button"
              className="btn btn-sm"
              onClick={() => {
                setSlots([27, null, null, null, null]);
                setActiveSlot(1);
              }}
            >
              Preset: TimeWarp Top
            </button>
            <button
              type="button"
              className="btn btn-sm"
              onClick={() => {
                setSlots([18, null, null, null, 9]);
                setForgetMode(true);
                setActiveSlot(2);
              }}
            >
              Preset: Energy + RoosterDeath
            </button>
            <button
              type="button"
              className="btn btn-sm"
              onClick={() => {
                setSlots([null, null, null, null, 0]);
                setForgetMode(true);
                setActiveSlot(0);
              }}
            >
              Preset: Golden Unlocked
            </button>
          </div>
        </div>

        {/* Main 2-column Wand + Posterior Inspector */}
        <div
          style={{
            display: 'grid',
            gridTemplateColumns: 'minmax(240px, 290px) minmax(0, 1fr)',
            gap: '1.1rem',
            alignItems: 'start',
          }}
        >
          {/* Vertical 5-slot Wand */}
          <div
            style={{
              display: 'flex',
              flexDirection: 'column',
              gap: '0.5rem',
              padding: '0.8rem',
              borderRadius: 'var(--radius-md)',
              background: 'var(--bg-inset)',
              border: '1px solid var(--border-subtle)',
            }}
          >
            <div
              style={{
                fontFamily: 'var(--font-mono)',
                fontSize: '0.72rem',
                textTransform: 'uppercase',
                letterSpacing: '0.07em',
                color: 'var(--text-muted)',
                display: 'flex',
                justifyContent: 'space-between',
              }}
            >
              <span>Active Wand (Top → Bottom)</span>
              <span>Click to edit</span>
            </div>

            {analyses.map((a) => {
              const assignedEff = a.assigned !== null ? getEffectById(a.assigned) : undefined;
              const isSelected = activeSlot === a.slot;
              const topCand = a.candidates[0];
              return (
                <div
                  key={a.slot}
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    gap: '0.6rem',
                    padding: '0.58rem 0.65rem',
                    borderRadius: '8px',
                    border: `1px solid ${isSelected ? 'var(--accent)' : 'var(--border-subtle)'}`,
                    background: isSelected ? 'var(--accent-soft)' : 'var(--bg-surface)',
                    cursor: 'pointer',
                  }}
                  onClick={() => {
                    setActiveSlot(a.slot);
                    setPickerOpen(true);
                  }}
                >
                  <span
                    className="mono"
                    style={{
                      fontSize: '0.72rem',
                      color: isSelected ? 'var(--accent)' : 'var(--text-muted)',
                      width: '26px',
                    }}
                  >
                    S{a.slot}
                  </span>

                  {assignedEff ? (
                    <>
                      <Sprite
                        src={getEffectSprite(assignedEff.id)}
                        alt={assignedEff.nameEn}
                        size={28}
                        fallbackText={String(assignedEff.id)}
                      />
                      <div style={{ flex: 1, minWidth: 0 }}>
                        <div
                          style={{
                            fontWeight: 700,
                            fontSize: '0.84rem',
                            whiteSpace: 'nowrap',
                            overflow: 'hidden',
                            textOverflow: 'ellipsis',
                          }}
                        >
                          #{assignedEff.id} {assignedEff.nameEn}
                        </div>
                        <div style={{ fontSize: '0.72rem', color: 'var(--text-secondary)' }}>
                          {assignedEff.namePt}
                        </div>
                      </div>
                      <button
                        type="button"
                        className="btn btn-sm"
                        onClick={(e) => {
                          e.stopPropagation();
                          setSlotValue(a.slot, null);
                        }}
                        title="Clear slot back to Unknown"
                      >
                        ×
                      </button>
                    </>
                  ) : (
                    <>
                      <span
                        className="sprite-fallback"
                        style={{ width: 28, height: 28, color: 'var(--text-muted)' }}
                      >
                        ?
                      </span>
                      <div style={{ flex: 1, minWidth: 0 }}>
                        <div style={{ fontSize: '0.82rem', fontWeight: 600, color: 'var(--text-secondary)' }}>
                          Unknown · {a.candidates.length} eligible
                        </div>
                        <div style={{ fontSize: '0.72rem', color: 'var(--text-muted)' }}>
                          {topCand
                            ? `Top: ${topCand.effect.nameEn} (${(topCand.prob * 100).toFixed(1)}%)`
                            : 'No eligible effects'}
                        </div>
                      </div>
                      <span className="mono" style={{ fontSize: '0.7rem', color: 'var(--text-muted)' }}>
                        {a.entropyBits.toFixed(1)}b
                      </span>
                    </>
                  )}
                </div>
              );
            })}
          </div>

          {/* Right Panel: Picker or Slot Posterior Distribution */}
          <div style={{ minWidth: 0 }}>
            {pickerOpen ? (
              <div
                style={{
                  padding: '0.85rem',
                  borderRadius: 'var(--radius-md)',
                  background: 'var(--bg-inset)',
                  border: '1px solid var(--accent-border)',
                }}
              >
                <div
                  style={{
                    display: 'flex',
                    justifyContent: 'space-between',
                    alignItems: 'center',
                    gap: '0.5rem',
                    marginBottom: '0.65rem',
                  }}
                >
                  <strong style={{ fontSize: '0.88rem' }}>
                    Assign Effect to Slot {activeSlot}
                  </strong>
                  <div style={{ display: 'flex', gap: '0.4rem' }}>
                    <button
                      type="button"
                      className="btn btn-sm"
                      onClick={() => setSlotValue(activeSlot, null)}
                    >
                      Mark Unknown
                    </button>
                    <button
                      type="button"
                      className="btn btn-sm"
                      onClick={() => setPickerOpen(false)}
                    >
                      Done
                    </button>
                  </div>
                </div>
                <input
                  type="text"
                  className="search-input"
                  style={{ width: '100%', marginBottom: '0.65rem' }}
                  placeholder="Filter by ID, English or Portuguese name..."
                  value={pickerQuery}
                  onChange={(e) => setPickerQuery(e.target.value)}
                />
                <div
                  style={{
                    display: 'grid',
                    gridTemplateColumns: 'repeat(auto-fill, minmax(175px, 1fr))',
                    gap: '0.4rem',
                    maxHeight: '260px',
                    overflowY: 'auto',
                  }}
                >
                  {pickerEffects.map((eff) => {
                    const alreadyUsed = slots.includes(eff.id) && slots[activeSlot] !== eff.id;
                    return (
                      <button
                        key={eff.id}
                        type="button"
                        className="btn btn-sm"
                        style={{
                          justifyContent: 'flex-start',
                          opacity: alreadyUsed ? 0.45 : 1,
                          borderColor:
                            slots[activeSlot] === eff.id ? 'var(--accent)' : undefined,
                        }}
                        onClick={() => setSlotValue(activeSlot, eff.id)}
                      >
                        <Sprite
                          src={getEffectSprite(eff.id)}
                          alt={eff.nameEn}
                          size={18}
                          fallbackText={String(eff.id)}
                        />
                        <span
                          style={{
                            overflow: 'hidden',
                            textOverflow: 'ellipsis',
                            whiteSpace: 'nowrap',
                          }}
                        >
                          #{eff.id} {eff.nameEn}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>
            ) : currentAnalysis.assigned !== null ? (
              <div
                style={{
                  padding: '1rem',
                  borderRadius: 'var(--radius-md)',
                  background: 'var(--bg-inset)',
                  border: '1px solid var(--border-subtle)',
                }}
              >
                {(() => {
                  const eff = getEffectById(currentAnalysis.assigned);
                  if (!eff) return null;
                  return (
                    <>
                      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '0.75rem', marginBottom: '0.75rem' }}>
                        <div style={{ display: 'flex', alignItems: 'center', gap: '0.65rem' }}>
                          <Sprite src={getEffectSprite(eff.id)} alt={eff.nameEn} size={36} />
                          <div>
                            <div style={{ fontWeight: 700 }}>
                              Slot {currentAnalysis.slot}: #{eff.id} {eff.nameEn} ({eff.namePt})
                            </div>
                            <div style={{ fontSize: '0.8rem', color: 'var(--text-secondary)' }}>
                              {eff.ruleV110}
                            </div>
                          </div>
                        </div>
                        <button
                          type="button"
                          className="btn btn-sm"
                          onClick={() => setPickerOpen(true)}
                        >
                          Change
                        </button>
                      </div>
                      <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.4rem', marginTop: '0.5rem' }}>
                        <span className="badge badge-danger">
                          HardBans below: {eff.hardBansBelow.length}
                        </span>
                        <span className="badge badge-warn">
                          SoftBans below (1/3×): {eff.softBansBelow.length}
                        </span>
                        <span className="badge">Cap/Hand: {eff.maxCopies}</span>
                      </div>
                      <p style={{ marginTop: '0.75rem', marginBottom: 0, fontSize: '0.82rem', color: 'var(--text-secondary)' }}>
                        Select any <strong>Unknown</strong> slot on the left to inspect its exact posterior distribution and eliminated effects.
                      </p>
                    </>
                  );
                })()}
              </div>
            ) : (
              <div>
                <div
                  style={{
                    display: 'flex',
                    justifyContent: 'space-between',
                    alignItems: 'center',
                    marginBottom: '0.6rem',
                    flexWrap: 'wrap',
                    gap: '0.4rem',
                  }}
                >
                  <div style={{ fontWeight: 700, fontSize: '0.9rem' }}>
                    Slot {currentAnalysis.slot} Posterior — Top Candidates ({currentAnalysis.candidates.length} surviving · {currentAnalysis.entropyBits.toFixed(2)} bits)
                  </div>
                  <button
                    type="button"
                    className="btn btn-sm btn-accent"
                    onClick={() => setPickerOpen(true)}
                  >
                    Assign Slot {currentAnalysis.slot}
                  </button>
                </div>

                <div style={{ display: 'flex', flexDirection: 'column', gap: '0.36rem' }}>
                  {currentAnalysis.candidates.slice(0, 10).map((cand) => {
                    const maxProb = currentAnalysis.candidates[0]?.prob ?? 0.05;
                    const widthPct = maxProb > 0 ? Math.max(4, (cand.prob / maxProb) * 100) : 0;
                    return (
                      <div
                        key={cand.effect.id}
                        style={{
                          display: 'grid',
                          gridTemplateColumns: '24px minmax(115px, 165px) 1fr 56px',
                          alignItems: 'center',
                          gap: '0.55rem',
                          fontSize: '0.81rem',
                        }}
                      >
                        <Sprite
                          src={getEffectSprite(cand.effect.id)}
                          alt={cand.effect.nameEn}
                          size={22}
                          fallbackText={String(cand.effect.id)}
                        />
                        <div style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                          <span className="mono muted">#{cand.effect.id}</span>{' '}
                          <span>{cand.effect.nameEn}</span>
                          {cand.softPenaltyCount > 0 ? (
                            <span
                              className="badge badge-warn"
                              style={{ marginLeft: '0.35rem', padding: '0 0.32rem', fontSize: '0.66rem' }}
                              title={`SoftBanned (1/3×) by #${cand.softPartners.join(', #')}`}
                            >
                              1/{Math.pow(3, cand.softPenaltyCount)}×
                            </span>
                          ) : null}
                        </div>
                        <div className="progress-track">
                          <div
                            className="progress-fill"
                            style={{
                              width: `${widthPct}%`,
                              background:
                                cand.softPenaltyCount > 0 ? 'var(--warn)' : 'var(--accent)',
                            }}
                          />
                        </div>
                        <span className="mono" style={{ textAlign: 'right', fontSize: '0.78rem' }}>
                          {(cand.prob * 100).toFixed(2)}%
                        </span>
                      </div>
                    );
                  })}
                </div>

                {/* Hard-Banned / Eliminated Summary */}
                {currentAnalysis.hardBlockedBy.length > 0 ? (
                  <div style={{ marginTop: '0.9rem' }}>
                    <div
                      style={{
                        display: 'flex',
                        alignItems: 'center',
                        gap: '0.35rem',
                        fontSize: '0.76rem',
                        fontWeight: 700,
                        color: 'var(--danger)',
                        marginBottom: '0.4rem',
                      }}
                    >
                      <ShieldAlert size={14} />
                      <span>
                        Eliminated from Slot {currentAnalysis.slot} ({currentAnalysis.hardBlockedBy.length} ruled out at 0.00%)
                      </span>
                    </div>
                    <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.32rem' }}>
                      {currentAnalysis.hardBlockedBy.slice(0, 16).map((b) => {
                        const eff = getEffectById(b.effectId);
                        return (
                          <span
                            key={b.effectId}
                            className="badge badge-danger"
                            title={b.reason}
                          >
                            #{b.effectId} {eff?.nameEn ?? b.effectId}
                          </span>
                        );
                      })}
                      {currentAnalysis.hardBlockedBy.length > 16 ? (
                        <span className="badge">
                          +{currentAnalysis.hardBlockedBy.length - 16} more
                        </span>
                      ) : null}
                    </div>
                  </div>
                ) : (
                  <div
                    style={{
                      marginTop: '0.85rem',
                      fontSize: '0.78rem',
                      color: 'var(--text-secondary)',
                      display: 'flex',
                      alignItems: 'center',
                      gap: '0.35rem',
                    }}
                  >
                    <Sparkles size={14} color="var(--accent)" />
                    <span>
                      Click any slot on the left (or try a preset above) to trigger HARDBAN cascades and SOFTBAN (1/3×) re-weighting.
                    </span>
                  </div>
                )}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
