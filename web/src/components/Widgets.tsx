import { Fragment, useMemo, useState } from 'react';
import { RotateCcw } from 'lucide-react';
import { ZONE_METAS, useTheme, type ZoneKey } from '../hooks/useTheme';
import {
  OFFICIAL_ASSETS,
  Sprite,
  getCreatureSprite,
  getItemSprite,
} from './Sprite';

/* ==========================================================================
   1. ParityExplorer — Interactive 5x5 Checkerboard & First-Hit Visualizer
   ========================================================================== */

interface Pos {
  readonly x: number;
  readonly y: number;
}

type PlacementMode = 'wizard' | 'foe';

function makeEmptyHWalls(): boolean[][] {
  return Array.from({ length: 4 }, () => Array.from({ length: 5 }, () => false));
}

function makeEmptyVWalls(): boolean[][] {
  return Array.from({ length: 5 }, () => Array.from({ length: 4 }, () => false));
}

interface BfsResult {
  readonly distance: number | null;
  readonly pathSet: ReadonlyMap<string, number>;
}

function shortestPath5x5(
  start: Pos,
  goal: Pos,
  hWalls: readonly (readonly boolean[])[],
  vWalls: readonly (readonly boolean[])[],
): BfsResult {
  const key = (x: number, y: number) => `${x},${y}`;
  const dist = new Map<string, number>();
  const parent = new Map<string, Pos>();
  const queue: Pos[] = [start];
  dist.set(key(start.x, start.y), 0);

  while (queue.length > 0) {
    const cur = queue.shift()!;
    const curDist = dist.get(key(cur.x, cur.y))!;
    if (cur.x === goal.x && cur.y === goal.y) {
      const pathSet = new Map<string, number>();
      let step: Pos | undefined = goal;
      while (step) {
        const k = key(step.x, step.y);
        pathSet.set(k, dist.get(k) ?? 0);
        step = parent.get(k);
      }
      return { distance: curDist, pathSet };
    }

    const neighbors: Pos[] = [];
    // West
    if (cur.x > 0 && !vWalls[cur.y][cur.x - 1]) neighbors.push({ x: cur.x - 1, y: cur.y });
    // East
    if (cur.x < 4 && !vWalls[cur.y][cur.x]) neighbors.push({ x: cur.x + 1, y: cur.y });
    // North
    if (cur.y > 0 && !hWalls[cur.y - 1][cur.x]) neighbors.push({ x: cur.x, y: cur.y - 1 });
    // South
    if (cur.y < 4 && !hWalls[cur.y][cur.x]) neighbors.push({ x: cur.x, y: cur.y + 1 });

    for (const next of neighbors) {
      const nk = key(next.x, next.y);
      if (!dist.has(nk)) {
        dist.set(nk, curDist + 1);
        parent.set(nk, cur);
        queue.push(next);
      }
    }
  }

  return { distance: null, pathSet: new Map() };
}

export function ParityExplorer() {
  const [wizard, setWizard] = useState<Pos>({ x: 1, y: 2 });
  const [foe, setFoe] = useState<Pos>({ x: 3, y: 2 });
  const [mode, setMode] = useState<PlacementMode>('foe');
  const [hWalls, setHWalls] = useState<boolean[][]>(makeEmptyHWalls);
  const [vWalls, setVWalls] = useState<boolean[][]>(makeEmptyVWalls);

  const bfs = useMemo(
    () => shortestPath5x5(wizard, foe, hWalls, vWalls),
    [wizard, foe, hWalls, vWalls],
  );

  const sameColor = (wizard.x + wizard.y) % 2 === (foe.x + foe.y) % 2;

  const toggleHWall = (y: number, x: number) => {
    setHWalls((prev) =>
      prev.map((row, ry) => (ry === y ? row.map((v, rx) => (rx === x ? !v : v)) : row)),
    );
  };

  const toggleVWall = (y: number, x: number) => {
    setVWalls((prev) =>
      prev.map((row, ry) => (ry === y ? row.map((v, rx) => (rx === x ? !v : v)) : row)),
    );
  };

  const handleTileClick = (x: number, y: number) => {
    if (mode === 'wizard') {
      if (x === foe.x && y === foe.y) return;
      setWizard({ x, y });
    } else {
      if (x === wizard.x && y === wizard.y) return;
      setFoe({ x, y });
    }
  };

  const applyPreset = (preset: 'danger' | 'safe' | 'detour') => {
    const nextH = makeEmptyHWalls();
    const nextV = makeEmptyVWalls();
    if (preset === 'danger') {
      setWizard({ x: 1, y: 2 });
      setFoe({ x: 3, y: 2 });
    } else if (preset === 'safe') {
      setWizard({ x: 1, y: 2 });
      setFoe({ x: 4, y: 2 });
    } else {
      setWizard({ x: 1, y: 2 });
      setFoe({ x: 2, y: 2 });
      nextV[2][1] = true;
      nextV[1][1] = true;
      nextV[0][1] = true;
    }
    setHWalls(nextH);
    setVWalls(nextV);
  };

  let verdictTone: 'safe' | 'danger' | 'neutral' = 'neutral';
  let verdictHeading = 'Path blocked by Walls';
  let verdictBody =
    'No open path connects the Wizard and this Foe. Notice that square parity is fixed by coordinates alone — Walls can lengthen a path by even steps, but can never flip Even to Odd.';

  if (bfs.distance !== null) {
    if (bfs.distance === 1) {
      verdictTone = 'safe';
      verdictHeading = 'Wizard strikes first right now (d = 1)';
      verdictBody =
        'You are orthogonally adjacent on your own turn. Bump immediately to deal the first hit before the Foe can act.';
    } else if (bfs.distance === 2) {
      verdictTone = 'danger';
      verdictHeading = 'Danger zone (d = 2, Even parity)';
      verdictBody =
        'Stepping toward this melee Foe puts you at d = 1 at the end of your turn, handing it the first strike. Cast a Wand, spend a tempo turn, or force the Foe to come to you.';
    } else if (bfs.distance % 2 === 1) {
      verdictTone = 'safe';
      verdictHeading = `Wizard holds first-hit tempo (d = ${bfs.distance}, Odd)`;
      verdictBody =
        'Because the shortest path is odd, walking straight toward each other closes the gap in pairs of steps (d -> d-2 -> ... -> 1), landing you adjacent on your turn.';
    } else {
      verdictTone = 'danger';
      verdictHeading = `Foe holds first-hit tempo (d = ${bfs.distance}, Even)`;
      verdictBody =
        'Walking straight toward each other reduces the distance by 2 per full turn until you meet at d = 2. To reverse tempo, burn a non-moving action (Cast or Artifact) rather than stepping.';
    }
  }

  return (
    <div className="widget-card">
      <div className="widget-head">
        <div>
          <div className="widget-title">Checkerboard Parity Explorer</div>
          <div className="widget-subtitle">
            Click tiles to place the Wizard or Foe; click any seam between tiles to toggle a Wall.
          </div>
        </div>
        <button
          type="button"
          className="widget-btn"
          onClick={() => applyPreset('danger')}
        >
          <RotateCcw size={13} aria-hidden="true" />
          <span>Reset</span>
        </button>
      </div>

      <div className="widget-body">
        <div className="widget-controls">
          <button
            type="button"
            className={`widget-btn ${mode === 'wizard' ? 'active' : ''}`}
            onClick={() => setMode('wizard')}
          >
            <Sprite src={OFFICIAL_ASSETS.wizard} alt="" size={16} />
            <span>Place Wizard</span>
          </button>
          <button
            type="button"
            className={`widget-btn ${mode === 'foe' ? 'active' : ''}`}
            onClick={() => setMode('foe')}
          >
            <Sprite src={getCreatureSprite('2')} alt="" size={16} />
            <span>Place Foe</span>
          </button>
          <button
            type="button"
            className="widget-btn"
            onClick={() => applyPreset('danger')}
          >
            Danger (d = 2)
          </button>
          <button
            type="button"
            className="widget-btn"
            onClick={() => applyPreset('safe')}
          >
            Safe Tempo (d = 3)
          </button>
          <button
            type="button"
            className="widget-btn"
            onClick={() => applyPreset('detour')}
          >
            Wall Detour (d = 3)
          </button>
        </div>

        <div className="parity-layout">
          <div className="parity-board-wrap">
            <div className="parity-grid" role="grid" aria-label="Interactive 5 by 5 parity board">
              {Array.from({ length: 9 }, (_, gy) =>
                Array.from({ length: 9 }, (_, gx) => {
                  const isTileRow = gy % 2 === 0;
                  const isTileCol = gx % 2 === 0;

                  if (isTileRow && isTileCol) {
                    const x = gx / 2;
                    const y = gy / 2;
                    const isWiz = wizard.x === x && wizard.y === y;
                    const isFoe = foe.x === x && foe.y === y;
                    const stepIdx = bfs.pathSet.get(`${x},${y}`);
                    const onPath = stepIdx !== undefined && !isWiz && !isFoe;
                    const shade = (x + y) % 2 === 0 ? 'light' : 'dark';

                    return (
                      <button
                        key={`${gx}-${gy}`}
                        type="button"
                        className={`parity-cell ${shade} ${onPath ? 'on-path' : ''}`}
                        onClick={() => handleTileClick(x, y)}
                        aria-label={`Tile (${x}, ${y})${isWiz ? ', Wizard' : ''}${isFoe ? ', Foe' : ''}`}
                      >
                        {isWiz ? (
                          <Sprite src={OFFICIAL_ASSETS.wizard} alt="Wizard" size={30} />
                        ) : isFoe ? (
                          <Sprite src={getCreatureSprite('2')} alt="Foe" size={30} />
                        ) : onPath ? (
                          <span className="parity-step-num">{stepIdx}</span>
                        ) : null}
                      </button>
                    );
                  }

                  if (isTileRow && !isTileCol) {
                    const y = gy / 2;
                    const x = (gx - 1) / 2;
                    const blocked = vWalls[y][x];
                    return (
                      <button
                        key={`${gx}-${gy}`}
                        type="button"
                        className={`parity-wall-v ${blocked ? 'blocked' : ''}`}
                        onClick={() => toggleVWall(y, x)}
                        aria-label={`Toggle vertical wall between (${x},${y}) and (${x + 1},${y})`}
                        aria-pressed={blocked}
                      />
                    );
                  }

                  if (!isTileRow && isTileCol) {
                    const y = (gy - 1) / 2;
                    const x = gx / 2;
                    const blocked = hWalls[y][x];
                    return (
                      <button
                        key={`${gx}-${gy}`}
                        type="button"
                        className={`parity-wall-h ${blocked ? 'blocked' : ''}`}
                        onClick={() => toggleHWall(y, x)}
                        aria-label={`Toggle horizontal wall between (${x},${y}) and (${x},${y + 1})`}
                        aria-pressed={blocked}
                      />
                    );
                  }

                  return <div key={`${gx}-${gy}`} className="parity-corner" aria-hidden="true" />;
                }),
              )}
            </div>
          </div>

          <div className="parity-readout">
            <div className="metric-pair">
              <div className="metric-box">
                <div className="metric-label">Shortest Path</div>
                <div className="metric-value">
                  {bfs.distance === null
                    ? 'Blocked'
                    : `${bfs.distance} ${bfs.distance === 1 ? 'step' : 'steps'}`}
                </div>
              </div>
              <div className="metric-box">
                <div className="metric-label">Square Parity</div>
                <div className="metric-value">
                  {sameColor ? 'Even (Same)' : 'Odd (Opposite)'}
                </div>
              </div>
            </div>

            <div className={`verdict-box ${verdictTone === 'neutral' ? '' : verdictTone}`}>
              <strong>{verdictHeading}</strong>
              <p style={{ marginTop: '0.35rem' }}>{verdictBody}</p>
            </div>

            <p style={{ fontSize: '0.8rem', color: 'var(--ink-muted)', lineHeight: 1.55 }}>
              Invariant: every orthogonal move flips square color, so any path between two tiles
              always shares the parity of{' '}
              <code>(|dx| + |dy|) mod 2</code> — Walls can detour a Foe, never flip its parity.
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}

/* ==========================================================================
   2. ZoneAtlas — Interactive Zone 1–5 + Secret Room Generator Reference
   ========================================================================== */

interface AnimalToken {
  readonly id: number;
  readonly name: string;
  readonly hp: number;
}

const ANIMAL_LOOKUP: Record<'S' | 'G' | 'L' | 'F' | 'R', AnimalToken> = {
  S: { id: 0, name: 'Shrimp', hp: 1 },
  G: { id: 1, name: 'Ghost', hp: 1 },
  L: { id: 2, name: 'Lizard', hp: 2 },
  F: { id: 3, name: 'Frog', hp: 3 },
  R: { id: 4, name: 'Rooster', hp: 4 },
};

interface ZoneSpec {
  readonly key: ZoneKey;
  readonly wallDensity: string;
  readonly locksNote: string;
  readonly tourNote: string;
  readonly shortcutPass: string;
  readonly waveA: readonly ('S' | 'G' | 'L' | 'F' | 'R')[];
  readonly waveB: readonly ('S' | 'G' | 'L' | 'F' | 'R')[];
  readonly tactic: string;
}

const ZONE_SPECS: readonly ZoneSpec[] = [
  {
    key: 1,
    wallDensity: '12.5% H / 12.5% V',
    locksNote: 'Locked Treasure enclosure only (1–4 Locks)',
    tourNote: '24 actions before first Frog reinforcement',
    shortcutPass: 'None (open sandstone gallery)',
    waveA: ['S', 'S', 'G', 'L', 'L'],
    waveB: ['S', 'S', 'S', 'L', 'L'],
    tactic:
      'Open sightlines make Zone 1 the safest floor to probe unknown Wands without taking melee hits.',
  },
  {
    key: 2,
    wallDensity: '12.5% H / 37.5% V',
    locksNote: 'Locked Treasure enclosure only (1–4 Locks)',
    tourNote: '24 actions before first Frog reinforcement',
    shortcutPass: 'None (tall vertical partitions favor N/S lanes)',
    waveA: ['S', 'S', 'L', 'L', 'F'],
    waveB: ['S', 'G', 'L', 'L', 'L'],
    tactic:
      'Vertical Walls are three times denser than horizontal Walls — expect long North–South corridors and use Reflection or Penetration carefully.',
  },
  {
    key: 3,
    wallDensity: '37.5% H / 37.5% V',
    locksNote: 'Locked Treasure enclosure only (1–4 Locks)',
    tourNote: '24 actions (tight maze increases tour length)',
    shortcutPass: 'Inner Walls with detour >= 5 open with 50% chance',
    waveA: ['S', 'G', 'G', 'F', 'F'],
    waveB: ['S', 'G', 'L', 'L', 'F'],
    tactic:
      'High Wall density creates dead ends where Ghosts can be cornered and killed directly in melee.',
  },
  {
    key: 4,
    wallDensity: '37.5% H / 37.5% V',
    locksNote: 'Treasure enclosure + extra Lock shortcuts (>= 1 guaranteed)',
    tourNote: '24 actions (picking up the Key opens the whole map)',
    shortcutPass: 'Inner Walls with detour >= 5 become Locks (50%, repeat until >= 1)',
    waveA: ['S', 'S', 'G', 'L', 'R'],
    waveB: ['G', 'L', 'L', 'F', 'F'],
    tactic:
      'Because the Key unlocks both the Treasure vault and every purple shortcut Lock simultaneously, grabbing the Key early dramatically changes Foe routing.',
  },
  {
    key: 5,
    wallDensity: '25.0% H / 25.0% V',
    locksNote: 'Locked Treasure enclosure only (1–4 Locks)',
    tourNote: '24 actions — stepping through Exit wins the Game',
    shortcutPass: 'None (balanced final arena)',
    waveA: ['S', 'L', 'F', 'F', 'R'],
    waveB: ['S', 'S', 'G', 'R', 'R'],
    tactic:
      'Up to two Roosters appear here — leaving a clean tile under each Rooster maximizes extra Treasure Score before exiting to win.',
  },
  {
    key: 'secret',
    wallDensity: '37.5% H / 25.0% V',
    locksNote: 'Locked Treasure drawn from extra_deck (requires 5 Keys to enter)',
    tourNote: 'Starts at 25, ticks to 24 when the Secret Room modal closes',
    shortcutPass: 'None; no Secret Door; preserves Zone number on Exit',
    waveA: ['G', 'G', 'G', 'F', 'R'],
    waveB: ['G', 'G', 'L', 'F', 'R'],
    tactic:
      'Entering recharges active Wands 0–4 (not Personal Wand) and grants a free Artifact or upgrade modal — prepare for two or three Ghosts at once.',
  },
];

export function ZoneAtlas() {
  const { setZone } = useTheme();
  const [selectedIdx, setSelectedIdx] = useState(0);

  const meta = ZONE_METAS[selectedIdx] ?? ZONE_METAS[0];
  const spec = ZONE_SPECS[selectedIdx] ?? ZONE_SPECS[0];

  const sumHp = (wave: readonly ('S' | 'G' | 'L' | 'F' | 'R')[]) =>
    wave.reduce((acc, ch) => acc + ANIMAL_LOOKUP[ch].hp, 0);

  return (
    <div className="widget-card">
      <div className="widget-head">
        <div>
          <div className="widget-title">Zone &amp; Secret Room Atlas (v1.10)</div>
          <div className="widget-subtitle">
            Official Wall densities, shortcut passes, Locks, and 50/50 Animal waves.
          </div>
        </div>
        <button
          type="button"
          className="widget-btn"
          onClick={() => setZone(meta.key)}
        >
          Apply {meta.nameEn} Palette
        </button>
      </div>

      <div className="widget-body">
        <div className="widget-controls" role="tablist" aria-label="Select Zone">
          {ZONE_METAS.map((z, idx) => (
            <button
              key={String(z.key)}
              type="button"
              role="tab"
              aria-selected={idx === selectedIdx}
              className={`widget-btn ${idx === selectedIdx ? 'active' : ''}`}
              onClick={() => setSelectedIdx(idx)}
            >
              <span
                style={{
                  width: 8,
                  height: 8,
                  borderRadius: '50%',
                  background: z.accent,
                  display: 'inline-block',
                }}
              />
              <span>{z.nameEn}</span>
            </button>
          ))}
        </div>

        <div className="atlas-preview-row">
          <div>
            <div
              className="atlas-tile-mosaic"
              style={{
                ['--zone-preview-border' as string]: meta.border,
              }}
              aria-label={`${meta.nameEn} official floor and wall tiles`}
            >
              {Array.from({ length: 9 }, (_, idx) => {
                const isWallTile = idx === 1 || idx === 4;
                return (
                  <img
                    key={idx}
                    src={isWallTile ? meta.wall : meta.floor}
                    alt=""
                    width={36}
                    height={36}
                    className="pixel-art"
                    style={{
                      width: 36,
                      height: 36,
                      background: meta.floorColor,
                    }}
                  />
                );
              })}
            </div>
            <div
              style={{
                marginTop: '0.45rem',
                fontSize: '0.75rem',
                color: 'var(--ink-muted)',
                textAlign: 'center',
              }}
            >
              {meta.namePt}
            </div>
          </div>

          <div style={{ display: 'flex', flexDirection: 'column', gap: '0.65rem' }}>
            <div className="metric-pair">
              <div className="metric-box">
                <div className="metric-label">Wall Thresholds</div>
                <div className="metric-value" style={{ fontSize: '0.92rem' }}>
                  {spec.wallDensity}
                </div>
              </div>
              <div className="metric-box">
                <div className="metric-label">Turn Clock</div>
                <div className="metric-value" style={{ fontSize: '0.84rem', fontWeight: 500 }}>
                  {spec.tourNote}
                </div>
              </div>
            </div>

            <div className="metric-box">
              <div className="metric-label">Locks &amp; Shortcut Pass</div>
              <div style={{ fontSize: '0.86rem', color: 'var(--ink-body)', marginTop: '0.2rem' }}>
                {spec.locksNote}. <em>{spec.shortcutPass}.</em>
              </div>
            </div>
          </div>
        </div>

        <div className="atlas-waves">
          {[
            { label: 'Wave A (50%)', wave: spec.waveA },
            { label: 'Wave B (50%)', wave: spec.waveB },
          ].map((entry) => (
            <div key={entry.label} className="atlas-wave-box">
              <div
                style={{
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                }}
              >
                <span className="metric-label">{entry.label}</span>
                <span style={{ fontFamily: 'var(--font-mono)', fontSize: '0.74rem', color: 'var(--accent)' }}>
                  {sumHp(entry.wave)} total HP
                </span>
              </div>
              <div className="atlas-wave-sprites">
                {entry.wave.map((code, idx) => {
                  const info = ANIMAL_LOOKUP[code];
                  return (
                    <span
                      key={`${code}-${idx}`}
                      title={`${info.name} (${info.hp} HP)`}
                      className="sprite-frame"
                    >
                      <Sprite
                        src={getCreatureSprite(String(info.id))}
                        alt={info.name}
                        size={24}
                      />
                    </span>
                  );
                })}
              </div>
            </div>
          ))}
        </div>

        <p
          style={{
            marginTop: '0.9rem',
            fontFamily: 'var(--font-prose)',
            fontSize: '0.96rem',
            color: 'var(--ink-secondary)',
            lineHeight: 1.6,
          }}
        >
          {spec.tactic}
        </p>
      </div>
    </div>
  );
}

/* ==========================================================================
   3. DeckOdds — Interactive 5-Card zone_deck / extra_deck Counter
   ========================================================================== */

type DeckKind = 'zone' | 'extra';
type TreasureKind = 1 | 2 | 3 | 4;

interface TreasureMeta {
  readonly id: TreasureKind;
  readonly name: string;
  readonly score: number;
}

const TREASURES: readonly TreasureMeta[] = [
  { id: 1, name: 'Gem', score: 1 },
  { id: 2, name: 'Potion', score: 1 },
  { id: 3, name: 'Book', score: 1 },
  { id: 4, name: 'Chest', score: 5 },
];

const ZONE_DECK_INITIAL: Record<TreasureKind, number> = {
  1: 1,
  2: 1,
  3: 2,
  4: 1,
};

function computeExtraDeckOdds(seen: readonly TreasureKind[]) {
  const counts: Record<TreasureKind, number> = { 1: 0, 2: 0, 3: 0, 4: 0 };
  for (const id of seen) counts[id] += 1;

  const remainingTotal = 5 - seen.length;
  if (remainingTotal <= 0) {
    return {
      probs: { 1: 0.25, 2: 0.25, 3: 0.25, 4: 0.25 } as Record<TreasureKind, number>,
      expectedRemaining: { 1: 1.25, 2: 1.25, 3: 1.25, 4: 1.25 } as Record<TreasureKind, number>,
      wildLocked: null as TreasureKind | null,
      refilled: true,
    };
  }

  // Exact Bayesian posterior over which Treasure is the 5th "wild" duplicate in Shuffle([Wild, 1, 2, 3, 4])
  const weights: Record<TreasureKind, number> = { 1: 0, 2: 0, 3: 0, 4: 0 };
  let totalWeight = 0;
  let wildLocked: TreasureKind | null = null;
  let validWilds = 0;

  for (const w of [1, 2, 3, 4] as const) {
    let valid = true;
    let likelihood = 1;
    for (const t of [1, 2, 3, 4] as const) {
      const cap = 1 + (t === w ? 1 : 0);
      if (counts[t] > cap) {
        valid = false;
        break;
      }
      if (cap === 2 && counts[t] >= 1) {
        likelihood *= 2;
      }
    }
    if (valid) {
      weights[w] = likelihood;
      totalWeight += likelihood;
      validWilds += 1;
      wildLocked = w;
    }
  }

  if (validWilds !== 1) wildLocked = null;

  const probs: Record<TreasureKind, number> = { 1: 0, 2: 0, 3: 0, 4: 0 };
  const expectedRemaining: Record<TreasureKind, number> = { 1: 0, 2: 0, 3: 0, 4: 0 };

  for (const t of [1, 2, 3, 4] as const) {
    let expRem = 0;
    for (const w of [1, 2, 3, 4] as const) {
      if (weights[w] === 0 || totalWeight === 0) continue;
      const post = weights[w] / totalWeight;
      const rem = 1 + (t === w ? 1 : 0) - counts[t];
      expRem += post * rem;
    }
    expectedRemaining[t] = expRem;
    probs[t] = expRem / remainingTotal;
  }

  return { probs, expectedRemaining, wildLocked, refilled: false };
}

export function DeckOdds() {
  const [deck, setDeck] = useState<DeckKind>('zone');
  const [seen, setSeen] = useState<TreasureKind[]>([]);

  const seenCounts = useMemo(() => {
    const map: Record<TreasureKind, number> = { 1: 0, 2: 0, 3: 0, 4: 0 };
    for (const id of seen) map[id] += 1;
    return map;
  }, [seen]);

  const remainingTotal = 5 - seen.length;

  const canMark = (id: TreasureKind): boolean => {
    if (seen.length >= 5) return false;
    if (deck === 'zone') {
      return seenCounts[id] < ZONE_DECK_INITIAL[id];
    }
    // extra_deck: at most one type can be seen twice, all others at most once
    const hasDouble = ([1, 2, 3, 4] as const).some((t) => seenCounts[t] >= 2);
    const maxForThis = hasDouble && seenCounts[id] < 2 ? 1 : 2;
    return seenCounts[id] < maxForThis;
  };

  const extraCalc = useMemo(() => computeExtraDeckOdds(seen), [seen]);

  const probs: Record<TreasureKind, number> = useMemo(() => {
    if (deck === 'extra') return extraCalc.probs;
    if (remainingTotal <= 0) return { 1: 0, 2: 0, 3: 0, 4: 0 };
    return {
      1: (ZONE_DECK_INITIAL[1] - seenCounts[1]) / remainingTotal,
      2: (ZONE_DECK_INITIAL[2] - seenCounts[2]) / remainingTotal,
      3: (ZONE_DECK_INITIAL[3] - seenCounts[3]) / remainingTotal,
      4: (ZONE_DECK_INITIAL[4] - seenCounts[4]) / remainingTotal,
    };
  }, [deck, extraCalc.probs, remainingTotal, seenCounts]);

  const expectedScore = useMemo(() => {
    return TREASURES.reduce((acc, t) => acc + probs[t.id] * t.score, 0);
  }, [probs]);

  const switchDeck = (next: DeckKind) => {
    setDeck(next);
    setSeen([]);
  };

  const markSeen = (id: TreasureKind) => {
    if (!canMark(id)) return;
    setSeen((prev) => [...prev, id]);
  };

  const removeAt = (idx: number) => {
    setSeen((prev) => prev.filter((_, i) => i !== idx));
  };

  return (
    <div className="widget-card">
      <div className="widget-head">
        <div>
          <div className="widget-title">Treasure Bag Odds Counter</div>
          <div className="widget-subtitle">
            Click each Treasure you have already seen in this 5-card cycle to update exact odds.
          </div>
        </div>
        <button type="button" className="widget-btn" onClick={() => setSeen([])}>
          <RotateCcw size={13} aria-hidden="true" />
          <span>New Bag</span>
        </button>
      </div>

      <div className="widget-body">
        <div className="widget-controls">
          <button
            type="button"
            className={`widget-btn ${deck === 'zone' ? 'active' : ''}`}
            onClick={() => switchDeck('zone')}
          >
            zone_deck (5 Locked Treasures / Game)
          </button>
          <button
            type="button"
            className={`widget-btn ${deck === 'extra' ? 'active' : ''}`}
            onClick={() => switchDeck('extra')}
          >
            extra_deck (Roosters, Golden, Secret Room)
          </button>
        </div>

        <div className="deck-cards">
          {TREASURES.map((t) => {
            const pct = Math.round(probs[t.id] * 1000) / 10;
            const disabled = !canMark(t.id);
            const subLabel =
              deck === 'zone'
                ? `${ZONE_DECK_INITIAL[t.id] - seenCounts[t.id]} left`
                : extraCalc.refilled
                  ? 'Fresh bag'
                  : `E = ${extraCalc.expectedRemaining[t.id].toFixed(2)} left`;

            return (
              <button
                key={t.id}
                type="button"
                className="deck-card-btn"
                disabled={disabled}
                onClick={() => markSeen(t.id)}
                title={disabled ? 'No more copies possible in this cycle' : `Mark ${t.name} as seen`}
              >
                <Sprite src={getItemSprite(t.id)} alt={t.name} size={28} />
                <span className="deck-card-name">
                  {t.name} (+{t.score})
                </span>
                <span className="deck-card-prob">{pct.toFixed(1)}%</span>
                <span className="deck-card-meta">{subLabel}</span>
                <div className="deck-bar-track">
                  <div className="deck-bar-fill" style={{ width: `${pct}%` }} />
                </div>
              </button>
            );
          })}
        </div>

        <div className="deck-seen-strip">
          <span style={{ fontWeight: 600, color: 'var(--ink-primary)' }}>
            Seen ({seen.length}/5):
          </span>
          {seen.length === 0 ? (
            <span>None yet — click a Treasure card above to record a draw.</span>
          ) : (
            seen.map((id, idx) => {
              const info = TREASURES.find((t) => t.id === id)!;
              return (
                <button
                  key={`${id}-${idx}`}
                  type="button"
                  className="pill pill-accent"
                  onClick={() => removeAt(idx)}
                  title="Click to undo this draw"
                  style={{ cursor: 'pointer' }}
                >
                  {info.name} ×
                </button>
              );
            })
          )}
          <span
            style={{
              marginLeft: 'auto',
              fontFamily: 'var(--font-mono)',
              fontSize: '0.78rem',
              color: 'var(--accent)',
            }}
          >
            {seen.length === 5 && deck === 'zone'
              ? 'All 5 Zones drawn'
              : `E[Score] = +${expectedScore.toFixed(2)}`}
          </span>
        </div>

        <p style={{ marginTop: '0.8rem', fontSize: '0.8rem', color: 'var(--ink-muted)', lineHeight: 1.55 }}>
          {deck === 'zone' ? (
            <Fragment>
              Every Game initializes <code>zone_deck</code> as a shuffled bag of{' '}
              <strong>1 Gem, 1 Potion, 2 Books, and 1 Chest</strong>. Counting locked Treasures
              across Zones 1–4 tells you with certainty whether Zone 5 holds the +5 Chest.
            </Fragment>
          ) : (
            <Fragment>
              Whenever <code>extra_deck</code> empties, it refills with{' '}
              <code>Shuffle([Wild, Gem, Potion, Book, Chest])</code> where <code>Wild</code> is
              uniform over the 4 Treasures.
              {extraCalc.wildLocked !== null && (
                <>
                  {' '}
                  <strong>
                    Wild card locked as {TREASURES.find((t) => t.id === extraCalc.wildLocked)?.name}
                  </strong>{' '}
                  (all remaining draws in this cycle are now deterministic).
                </>
              )}
            </Fragment>
          )}
        </p>
      </div>
    </div>
  );
}
