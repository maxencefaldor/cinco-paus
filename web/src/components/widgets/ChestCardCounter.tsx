import { useMemo, useState } from 'react';
import { Coins, Flame, RotateCcw } from 'lucide-react';
import { cincoData, getItemSprite } from '../../hooks/useWikiData';
import { Sprite } from '../Sprite';

type ExtraTreasureKind = 'gem' | 'potion' | 'book' | 'chest';

const TREASURE_META: {
  kind: ExtraTreasureKind;
  itemId: number;
  label: string;
  pts12: number;
  pts3: number;
}[] = [
  { kind: 'gem', itemId: 1, label: 'Gem', pts12: 1, pts3: 2 },
  { kind: 'potion', itemId: 2, label: 'Potion', pts12: 1, pts3: 1 },
  { kind: 'book', itemId: 3, label: 'Book', pts12: 1, pts3: 1 },
  { kind: 'chest', itemId: 4, label: 'Chest', pts12: 5, pts3: 5 },
];

export function ChestCardCounter() {
  const [bagDraws, setBagDraws] = useState<ExtraTreasureKind[]>([]);
  const [stage3, setStage3] = useState<boolean>(true);
  const [zoneCapUsed, setZoneCapUsed] = useState<number>(0);

  const counts = useMemo(() => {
    const c: Record<ExtraTreasureKind, number> = {
      gem: 0,
      potion: 0,
      book: 0,
      chest: 0,
    };
    for (const d of bagDraws) c[d] += 1;
    return c;
  }, [bagDraws]);

  const posterior = useMemo(() => {
    const m = bagDraws.length;
    const remTotal = 5 - m;
    if (remTotal <= 0) {
      return {
        remTotal: 0,
        probs: { gem: 0.25, potion: 0.25, book: 0.25, chest: 0.25 },
        ev: stage3 ? 2.25 : 2.0,
      };
    }

    const weights: Record<ExtraTreasureKind, number> = {
      gem: 0,
      potion: 0,
      book: 0,
      chest: 0,
    };

    for (const hyp of TREASURE_META) {
      let valid = true;
      let w = 1;
      for (const t of TREASURE_META) {
        const initCount = 1 + (hyp.kind === t.kind ? 1 : 0);
        const obs = counts[t.kind];
        if (obs > initCount) {
          valid = false;
          break;
        }
        for (let k = 0; k < obs; k++) {
          w *= initCount - k;
        }
      }
      weights[hyp.kind] = valid ? w : 0;
    }

    const sumW = weights.gem + weights.potion + weights.book + weights.chest;
    if (sumW === 0) {
      return {
        remTotal,
        probs: { gem: 0, potion: 0, book: 0, chest: 0 },
        ev: 0,
      };
    }

    const probs: Record<ExtraTreasureKind, number> = {
      gem: 0,
      potion: 0,
      book: 0,
      chest: 0,
    };

    for (const hyp of TREASURE_META) {
      const pHyp = weights[hyp.kind] / sumW;
      for (const t of TREASURE_META) {
        const initCount = 1 + (hyp.kind === t.kind ? 1 : 0);
        const rem = initCount - counts[t.kind];
        probs[t.kind] += pHyp * (rem / remTotal);
      }
    }

    const ev = TREASURE_META.reduce(
      (acc, t) => acc + probs[t.kind] * (stage3 ? t.pts3 : t.pts12),
      0,
    );

    return { remTotal, probs, ev };
  }, [bagDraws, counts, stage3]);

  const canAddKind = (kind: ExtraTreasureKind): boolean => {
    if (bagDraws.length >= 5) return false;
    const nextCounts = { ...counts, [kind]: counts[kind] + 1 };
    let twos = 0;
    for (const t of TREASURE_META) {
      if (nextCounts[t.kind] > 2) return false;
      if (nextCounts[t.kind] === 2) twos += 1;
    }
    return twos <= 1;
  };

  const addDraw = (kind: ExtraTreasureKind) => {
    if (!canAddKind(kind)) return;
    setBagDraws((prev) => [...prev, kind]);
    setZoneCapUsed((c) => (c < 10 ? c + 1 : c));
  };

  const fireMushrooms53 = () => {
    if (zoneCapUsed >= 10) return;
    setZoneCapUsed((c) => c + 5);
  };

  const matchingNoChestRow =
    counts.chest === 0
      ? cincoData.theoremsData.chestCardCounting.find(
          (r) => r.chestsSeen === 0 && r.nonChestsSeen === bagDraws.length,
        )
      : undefined;

  return (
    <div className="widget-box">
      <div className="widget-head">
        <div>
          <div className="widget-title">
            <Coins size={17} color="var(--accent)" />
            <span>extra_deck 5-Bag Card Counter &amp; 10-Cap Tracker</span>
          </div>
          <div className="widget-sub">
            Click observed random extra treasures in the current 5-bag [X, Gem, Potion, Book, Chest] for exact Bayesian next-draw odds &amp; EV.
          </div>
        </div>

        <div style={{ display: 'flex', gap: '0.45rem', alignItems: 'center', flexWrap: 'wrap' }}>
          <div className="segmented">
            <button
              type="button"
              className={`seg-btn ${!stage3 ? 'active' : ''}`}
              onClick={() => setStage3(false)}
            >
              Stages 1–2 (Gem = 1 pt)
            </button>
            <button
              type="button"
              className={`seg-btn ${stage3 ? 'active' : ''}`}
              onClick={() => setStage3(true)}
            >
              Stage 3 Maxed (Gem = 2 pts)
            </button>
          </div>
          <button
            type="button"
            className="btn btn-sm"
            onClick={() => setBagDraws([])}
            title="Start a fresh 5-bag"
          >
            <RotateCcw size={13} />
            <span>New Bag</span>
          </button>
        </div>
      </div>

      <div className="widget-body">
        <div
          style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fit, minmax(135px, 1fr))',
            gap: '0.6rem',
            marginBottom: '1rem',
          }}
        >
          {TREASURE_META.map((t) => {
            const allowed = canAddKind(t.kind);
            const pNext = posterior.probs[t.kind] * 100;
            return (
              <button
                key={t.kind}
                type="button"
                className="card card-interactive"
                disabled={!allowed}
                style={{
                  padding: '0.7rem 0.8rem',
                  textAlign: 'left',
                  opacity: allowed ? 1 : 0.45,
                  cursor: allowed ? 'pointer' : 'not-allowed',
                  borderColor:
                    t.kind === 'chest' && pNext >= 50 ? 'var(--good-border)' : undefined,
                }}
                onClick={() => addDraw(t.kind)}
              >
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '0.35rem' }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '0.45rem' }}>
                    <Sprite src={getItemSprite(t.itemId)} alt={t.label} size={24} />
                    <strong style={{ fontSize: '0.88rem' }}>{t.label}</strong>
                  </div>
                  <span className="badge">{counts[t.kind]} seen</span>
                </div>
                <div
                  className="mono"
                  style={{
                    fontSize: '0.96rem',
                    fontWeight: 700,
                    color: t.kind === 'chest' ? 'var(--accent)' : 'var(--text-primary)',
                  }}
                >
                  {bagDraws.length >= 5 ? 'Bag empty' : `${pNext.toFixed(1)}% next`}
                </div>
              </button>
            );
          })}
        </div>

        {/* Bag Sequence + Headline EV Stats */}
        <div
          style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))',
            gap: '0.85rem',
            marginBottom: '1rem',
          }}
        >
          <div
            style={{
              padding: '0.85rem 1rem',
              borderRadius: 'var(--radius-md)',
              background: 'var(--bg-inset)',
              border: '1px solid var(--border-subtle)',
            }}
          >
            <div style={{ fontSize: '0.73rem', textTransform: 'uppercase', letterSpacing: '0.06em', color: 'var(--text-muted)' }}>
              Current 5-Bag ({bagDraws.length} / 5 drawn)
            </div>
            <div style={{ display: 'flex', gap: '0.45rem', alignItems: 'center', marginTop: '0.55rem', minHeight: '32px' }}>
              {[0, 1, 2, 3, 4].map((idx) => {
                const draw = bagDraws[idx];
                const meta = TREASURE_META.find((t) => t.kind === draw);
                return (
                  <div
                    key={idx}
                    style={{
                      width: 34,
                      height: 34,
                      borderRadius: 8,
                      border: `1px ${meta ? 'solid var(--accent-border)' : 'dashed var(--border-default)'}`,
                      background: meta ? 'var(--accent-soft)' : 'transparent',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                    }}
                  >
                    {meta ? (
                      <Sprite src={getItemSprite(meta.itemId)} alt={meta.label} size={22} />
                    ) : (
                      <span className="mono muted" style={{ fontSize: '0.72rem' }}>
                        {idx + 1}
                      </span>
                    )}
                  </div>
                );
              })}
              {bagDraws.length === 5 ? (
                <button
                  type="button"
                  className="btn btn-sm btn-accent"
                  onClick={() => setBagDraws([])}
                >
                  Refill Bag
                </button>
              ) : null}
            </div>
          </div>

          <div
            style={{
              padding: '0.85rem 1rem',
              borderRadius: 'var(--radius-md)',
              background: 'var(--bg-inset)',
              border: '1px solid var(--border-subtle)',
            }}
          >
            <div style={{ fontSize: '0.73rem', textTransform: 'uppercase', letterSpacing: '0.06em', color: 'var(--text-muted)' }}>
              Exact Next Random Draw Equity
            </div>
            <div style={{ display: 'flex', alignItems: 'baseline', gap: '0.9rem', marginTop: '0.35rem' }}>
              <span className="mono" style={{ fontSize: '1.35rem', fontWeight: 800, color: 'var(--accent)' }}>
                {(posterior.probs.chest * 100).toFixed(1)}% Chest
              </span>
              <span className="mono" style={{ fontSize: '0.95rem', color: 'var(--good)' }}>
                E[next] = {posterior.ev.toFixed(3)} pts
              </span>
            </div>
            <div style={{ fontSize: '0.77rem', color: 'var(--text-secondary)', marginTop: '0.25rem' }}>
              {bagDraws.length === 4 && counts.chest === 0
                ? '100.0% GUARANTEED CHEST NEXT — feed Long Hand +12 (+10 pts) or Duplicate!'
                : matchingNoChestRow
                  ? `Zero-Chest ladder (${matchingNoChestRow.nonChestsSeen} non-Chests): ${matchingNoChestRow.pNextChest.toFixed(1)}% Chest · E = ${(stage3 ? matchingNoChestRow.evStage3 : matchingNoChestRow.evStage12).toFixed(3)} pts.`
                  : 'Compare vs. Duplicate on a Chest: +5.00 deterministic pts/cap-slot (2.22×–2.50×).'}
            </div>
          </div>
        </div>

        {/* 10-Treasure-per-Zone Cap Meter + Mushrooms +53 Overshoot */}
        <div
          style={{
            padding: '0.9rem 1rem',
            borderRadius: 'var(--radius-md)',
            background: 'var(--bg-elevated)',
            border: '1px solid var(--border-subtle)',
          }}
        >
          <div
            style={{
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'center',
              flexWrap: 'wrap',
              gap: '0.5rem',
              marginBottom: '0.5rem',
            }}
          >
            <div>
              <strong style={{ fontSize: '0.88rem' }}>
                Zone Extra-Treasure Hard Cap: <span className="mono">{zoneCapUsed} / 10</span>
              </strong>
              {zoneCapUsed > 10 ? (
                <span className="badge badge-purple" style={{ marginLeft: '0.5rem' }}>
                  Mushrooms +53 Overshoot (+{zoneCapUsed - 10} over cap!)
                </span>
              ) : zoneCapUsed === 10 ? (
                <span className="badge badge-danger" style={{ marginLeft: '0.5rem' }}>
                  CAP FULL — Roosters / Golden / Duplicate Blocked!
                </span>
              ) : (
                <span className="badge badge-good" style={{ marginLeft: '0.5rem' }}>
                  {10 - zoneCapUsed} cap slots remaining
                </span>
              )}
            </div>

            <div style={{ display: 'flex', gap: '0.4rem', flexWrap: 'wrap' }}>
              <button
                type="button"
                className="btn btn-sm"
                onClick={() => setZoneCapUsed((c) => Math.max(0, c - 1))}
              >
                -1
              </button>
              <button
                type="button"
                className="btn btn-sm"
                onClick={() => setZoneCapUsed((c) => Math.min(10, c + 1))}
              >
                +1 Drop
              </button>
              <button
                type="button"
                className="btn btn-sm btn-accent"
                disabled={zoneCapUsed >= 10}
                onClick={fireMushrooms53}
                title="Mushrooms +53 checks cap < 10 ONCE and spawns all 5 treasures (up to 9 → 14!)"
              >
                <Flame size={13} />
                <span>Mushrooms +53 (+5)</span>
              </button>
              <button
                type="button"
                className="btn btn-sm"
                onClick={() => setZoneCapUsed(0)}
              >
                Exit Zone (Reset 0)
              </button>
            </div>
          </div>

          <div className="progress-track" style={{ height: '10px' }}>
            <div
              className="progress-fill"
              style={{
                width: `${Math.min(100, (zoneCapUsed / 10) * 100)}%`,
                background:
                  zoneCapUsed > 10
                    ? 'var(--purple)'
                    : zoneCapUsed >= 10
                      ? 'var(--danger)'
                      : 'var(--accent)',
              }}
            />
          </div>
          <div style={{ fontSize: '0.77rem', color: 'var(--text-secondary)', marginTop: '0.45rem' }}>
            Every extra treasure source shares this counter. Only <strong>Mushrooms +53 (Tesouro de Cinco)</strong> checks <code>cap &lt; 10</code> once and spawns all 5 treasures, allowing up to <code>14 / 10</code> when triggered at <code>9 / 10</code>!
          </div>
        </div>
      </div>
    </div>
  );
}
