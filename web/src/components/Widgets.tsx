import { Fragment, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { RotateCcw, Search } from 'lucide-react';
import { EFFECTS } from '../data/effects';
import { ZONE_METAS, useTheme, type ZoneKey } from '../hooks/useTheme';
import {
  OFFICIAL_ASSETS,
  Sprite,
  getCreatureSprite,
  getEffectSprite,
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

/* ==========================================================================
   4. WandDeduction — Interactive v1.10 HardBan / SoftBan / K6 / Golden Explorer
   Exact constraint graphs mirrored from crates/cinco-core/src/effect.rs
   ========================================================================== */

const HARDBAN_AFTER: Readonly<Record<number, readonly number[]>> = {
  0: [5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 25, 28],
  1: [21, 27],
  3: [21],
  4: [5, 6, 7, 8, 9, 11, 12, 13, 14, 25, 28],
  5: [25, 28],
  6: [0],
  7: [25, 28],
  8: [25, 28],
  9: [25, 28],
  10: [4, 25, 28],
  11: [25, 28],
  12: [5, 25, 28, 43],
  13: [5, 25, 28],
  14: [5, 25, 28],
  15: [3, 20, 24],
  18: [24, 36, 37, 38, 39],
  20: [3, 15],
  21: [0, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 22, 23, 24, 25, 26, 27, 28, 35, 48, 49],
  // Verified v1.10 Round-4: Sleep (22) does NOT HardBan Drain (25); Duplicate (24) DOES HardBan Drain (25).
  22: [0, 4, 5, 7, 8, 9, 10, 11, 12, 13, 14, 48, 49],
  23: [0, 4, 5, 6, 7, 8, 9, 10, 12, 13, 14, 49],
  24: [18, 25, 26, 36, 37, 38, 39],
  25: [23],
  26: [0, 4, 5, 7, 8, 9, 10, 11, 12, 13, 14, 48, 49],
  27: [0, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 21, 22, 23, 24, 25, 26, 28, 35, 48, 49],
  31: [38],
  33: [21, 27],
  35: [24],
  36: [18, 21, 23, 24, 27, 35, 37, 38, 39],
  37: [18, 21, 23, 24, 27, 35, 36, 38, 39],
  38: [18, 24, 35, 36, 37, 39],
  39: [18, 24, 35, 36, 37, 38],
  40: [42],
  41: [42],
  42: [40, 41],
  43: [12],
  44: [29],
  46: [47],
  48: [0, 4, 5, 7, 8, 9, 10, 11, 12, 13, 14, 25, 28, 49],
  49: [25, 28],
};

const SOFTBAN_AFTER: Readonly<Record<number, readonly number[]>> = {
  3: [33],
  5: [11, 15],
  6: [12, 13, 14, 22],
  11: [5, 16],
  15: [5],
  16: [11],
  20: [36, 37],
  21: [23], // shadowed by HARDBAN[21]
  22: [6],
  23: [11, 21, 24, 27, 28, 35, 48],
  24: [0, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 22, 23, 48],
  27: [23], // shadowed by HARDBAN[27]
  28: [24],
  33: [3],
  35: [11],
  36: [20],
  37: [20],
  48: [23],
};

const GOLDEN_UNLOCK_SET = new Set<number>([
  0, 1, 2, 3, 4, 5, 7, 8, 10, 11, 12, 13, 14, 26, 28, 29, 33, 48, 49,
]);

const K6_CLIQUE_SET = new Set<number>([18, 24, 36, 37, 38, 39]);

const UNIQUE_CAP_1_SET = new Set<number>([4, 9, 24, 25, 27, 32, 33, 46, 47, 49]);

const WAND_DEDUCTION_PRESETS: readonly { readonly id: number; readonly label: string }[] = [
  { id: 18, label: 'K6: Energy (#18)' },
  { id: 24, label: 'Duplicate (#24)' },
  { id: 27, label: 'Time Warp (#27)' },
  { id: 42, label: 'Reflection (#42)' },
  { id: 39, label: 'Golden (#39)' },
  { id: 25, label: 'Drain (#25)' },
  { id: 22, label: 'Sleep (#22)' },
];

function transposeAdjacency(
  source: Readonly<Record<number, readonly number[]>>,
): Record<number, number[]> {
  const rev: Record<number, number[]> = {};
  for (const [uStr, vs] of Object.entries(source)) {
    const u = Number(uStr);
    for (const v of vs) {
      if (!rev[v]) rev[v] = [];
      rev[v].push(u);
    }
  }
  for (const list of Object.values(rev)) {
    list.sort((a, b) => a - b);
  }
  return rev;
}

const HARDBAN_BEFORE: Readonly<Record<number, readonly number[]>> = transposeAdjacency(HARDBAN_AFTER);
const SOFTBAN_BEFORE: Readonly<Record<number, readonly number[]>> = transposeAdjacency(SOFTBAN_AFTER);

function getCrossWandCap(id: number): 1 | 2 | 3 {
  if (id === 0) return 3;
  if (UNIQUE_CAP_1_SET.has(id)) return 1;
  return 2;
}

function EffectChipList({
  ids,
  partnerSet,
  shadowCheck,
  tone,
  emptyLabel,
}: {
  readonly ids: readonly number[];
  readonly partnerSet: ReadonlySet<number>;
  readonly shadowCheck?: (id: number) => boolean;
  readonly tone: 'danger' | 'warning';
  readonly emptyLabel: string;
}) {
  if (ids.length === 0) {
    return (
      <p style={{ fontSize: '0.8rem', color: 'var(--ink-muted)', marginTop: '0.35rem' }}>
        {emptyLabel}
      </p>
    );
  }

  const chipStyle =
    tone === 'danger'
      ? {
          borderColor: 'rgba(228, 120, 114, 0.34)',
          background: 'rgba(228, 120, 114, 0.08)',
          color: 'var(--ink-primary)',
        }
      : {
          borderColor: 'rgba(232, 146, 104, 0.34)',
          background: 'rgba(232, 146, 104, 0.08)',
          color: 'var(--ink-primary)',
        };

  return (
    <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.4rem', marginTop: '0.45rem' }}>
      {ids.map((id) => {
        const eff = EFFECTS[id];
        if (!eff) return null;
        const mutual = partnerSet.has(id);
        const shadowed = shadowCheck ? shadowCheck(id) : false;
        return (
          <Link
            key={id}
            to={`/effects/${id}`}
            className="pill"
            style={{
              ...chipStyle,
              padding: '0.24rem 0.55rem',
              gap: '0.38rem',
              textDecoration: 'none',
            }}
            title={`Open #${id} ${eff.nameEn} (${eff.namePt})${mutual ? ' — symmetric mutual ban' : ''}${shadowed ? ' — shadowed by HardBan (still draws RNG)' : ''}`}
          >
            <Sprite src={getEffectSprite(id)} alt="" size={15} />
            <span style={{ fontFamily: 'var(--font-mono)', fontSize: '0.7rem', color: 'var(--ink-muted)' }}>
              #{id}
            </span>
            <span>{eff.nameEn}</span>
            {mutual && (
              <span
                style={{
                  fontFamily: 'var(--font-mono)',
                  fontSize: '0.68rem',
                  color: tone === 'danger' ? 'var(--tone-danger)' : 'var(--tone-warning)',
                }}
              >
                ↔
              </span>
            )}
            {shadowed && (
              <span
                style={{
                  fontFamily: 'var(--font-mono)',
                  fontSize: '0.66rem',
                  color: 'var(--ink-muted)',
                }}
              >
                (shadowed)
              </span>
            )}
          </Link>
        );
      })}
    </div>
  );
}

export function WandDeduction() {
  const [selectedId, setSelectedId] = useState<number>(24);
  const [query, setQuery] = useState<string>('');

  const filteredEffects = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return EFFECTS;
    return EFFECTS.filter((e) =>
      `${e.id} ${e.nameEn} ${e.namePt} ${e.category}`.toLowerCase().includes(q),
    );
  }, [query]);

  const effect = EFFECTS[selectedId] ?? EFFECTS[0];
  const copyCap = getCrossWandCap(effect.id);
  const inK6 = K6_CLIQUE_SET.has(effect.id);
  const unlocksGolden = GOLDEN_UNLOCK_SET.has(effect.id);

  const hardAfter = HARDBAN_AFTER[effect.id] ?? [];
  const hardBefore = HARDBAN_BEFORE[effect.id] ?? [];
  const softAfter = SOFTBAN_AFTER[effect.id] ?? [];
  const softBefore = SOFTBAN_BEFORE[effect.id] ?? [];

  const hardAfterSet = useMemo(() => new Set(hardAfter), [hardAfter]);
  const hardBeforeSet = useMemo(() => new Set(hardBefore), [hardBefore]);
  const softAfterSet = useMemo(() => new Set(softAfter), [softAfter]);
  const softBeforeSet = useMemo(() => new Set(softBefore), [softBefore]);

  const slotLockLabel =
    effect.id === 29
      ? 'Never slot 0 (slots 1–4)'
      : effect.id === 39
        ? 'Never slot 4 · needs slots[4] ∈ G'
        : effect.id === 25
          ? 'Streak Game 5+ only'
          : 'Any slot (0–4)';

  const goldenLabel =
    effect.id === 39
      ? 'Requires slots[4] ∈ G (31.11%)'
      : effect.id === 9
        ? 'No (Rooster Death excluded)'
        : unlocksGolden
          ? 'Yes — unlocks Golden in slots[4]'
          : 'No — 0.00% Golden if in slots[4]';

  const deductionNote = useMemo(() => {
    if (effect.id === 39) {
      return 'Golden (39) never spawns in slot 4. Under Forget / Haruspex +2 / Trash Rod +73 (sample_slot), it is legal strictly when slots[4] is one of the 19 GOLDEN_UNLOCK Effects (31.11% of fresh Wands) and no other K6 economy Effect occupies the Wand.';
    }
    if (effect.id === 24) {
      return 'Duplicate (24) is cap-1 across active Wands, belongs to the K6 economy clique (ruling out Energy, Lost/Hidden Treasure, The Pillar, and Golden), HardBans Drain (25) and Toxic (26) below it, and SoftBans 15 killers below it at 1/3 weight.';
    }
    if (effect.id === 22) {
      return 'Sleep (22) HardBans 13 direct/conditional killers below it (so a sleeping beam cannot kill right after), yet does NOT HardBan Drain (25) — verified live in v1.10. It also shares a symmetric SoftBan (1/3) with Mask (6).';
    }
    if (effect.id === 25) {
      return 'Drain (25) unlocks only from Game 5 of a Streak onward (cap-1 across active Wands). It has 16 incoming HardBans (including Duplicate (24) above it, though Sleep (22) above it is legal) and HardBans Polymorph (23) below it.';
    }
    if (effect.id === 27 || effect.id === 21) {
      return `${effect.nameEn} (#${effect.id}) has the widest outgoing HardBan fan in v1.10 (22 Effects): revealing it in slot 0 guarantees zero direct beam killers, incapacitators, or Collection anywhere below it on that Wand.`;
    }
    if (inK6) {
      return `${effect.nameEn} (#${effect.id}) belongs to the K6 Treasure-Economy Clique: revealing it immediately rules out all 5 other K6 economy Effects across every remaining slot of this Wand.`;
    }
    if (hardAfter.length === 0 && hardBefore.length === 0 && softAfter.length === 0 && softBefore.length === 0) {
      return `${effect.nameEn} (#${effect.id}) has zero HardBan or SoftBan edges — it can appear above or below any other Effect, climbing steadily toward slot 4 as the eligible pool shrinks.`;
    }
    return `Revealing ${effect.nameEn} (#${effect.id}) rules out ${hardAfter.length} Effect${hardAfter.length === 1 ? '' : 's'} in lower slots and ${hardBefore.length} Effect${hardBefore.length === 1 ? '' : 's'} in higher slots (plus ${softAfter.length + softBefore.length} SoftBan edges weighted at 1/3 each).`;
  }, [effect, hardAfter.length, hardBefore.length, inK6, softAfter.length, softBefore.length]);

  return (
    <div className="widget-card">
      <div className="widget-head">
        <div>
          <div className="widget-title">Wand Deduction &amp; Ban Graph Explorer (v1.10)</div>
          <div className="widget-subtitle">
            Inspect exact cross-Wand caps, Golden slot-4 eligibility, HardBan (0%), and SoftBan (1/3×) edges for all 50 Effects.
          </div>
        </div>
        <Link to={`/effects/${effect.id}`} className="widget-btn">
          Full #{effect.id} Reference →
        </Link>
      </div>

      <div className="widget-body">
        <div className="widget-controls" role="group" aria-label="Quick Effect presets">
          {WAND_DEDUCTION_PRESETS.map((p) => (
            <button
              key={p.id}
              type="button"
              className={`widget-btn ${selectedId === p.id ? 'active' : ''}`}
              onClick={() => {
                setSelectedId(p.id);
                setQuery('');
              }}
            >
              <Sprite src={getEffectSprite(p.id)} alt="" size={15} />
              <span>{p.label}</span>
            </button>
          ))}
        </div>

        <div
          style={{
            display: 'grid',
            gridTemplateColumns: 'minmax(0, 1fr) minmax(210px, 1.2fr)',
            gap: '0.65rem',
            marginBottom: '1rem',
          }}
        >
          <div className="filter-input-wrap" style={{ minWidth: 0, flex: 'none' }}>
            <Search size={14} className="filter-input-icon" aria-hidden="true" />
            <input
              type="search"
              className="filter-input"
              value={query}
              onChange={(e) => {
                const next = e.target.value;
                setQuery(next);
                const match = EFFECTS.find((eff) =>
                  `${eff.id} ${eff.nameEn} ${eff.namePt} ${eff.category}`
                    .toLowerCase()
                    .includes(next.trim().toLowerCase()),
                );
                if (match && next.trim().length > 0) {
                  setSelectedId(match.id);
                }
              }}
              placeholder="Filter 50 Effects by name or #id..."
              aria-label="Filter Effects"
            />
          </div>

          <select
            aria-label="Choose Effect to inspect"
            value={selectedId}
            onChange={(e) => setSelectedId(Number(e.target.value))}
            style={{
              height: 36,
              padding: '0 0.75rem',
              borderRadius: 'var(--radius-sm)',
              border: '1px solid var(--border-subtle)',
              background: 'var(--bg-ground)',
              color: 'var(--ink-primary)',
              fontSize: '0.84rem',
              fontFamily: 'var(--font-ui)',
            }}
          >
            {filteredEffects.map((e) => (
              <option key={e.id} value={e.id}>
                #{String(e.id).padStart(2, '0')} · {e.nameEn} ({e.namePt})
              </option>
            ))}
          </select>
        </div>

        {/* Selected Effect Banner */}
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            gap: '0.85rem',
            padding: '0.8rem 0.95rem',
            borderRadius: 'var(--radius-md)',
            background: 'var(--bg-ground)',
            border: '1px solid var(--border-accent)',
            marginBottom: '0.9rem',
          }}
        >
          <Sprite src={getEffectSprite(effect.id)} alt={effect.nameEn} size={34} framed="sm" />
          <div style={{ minWidth: 0, flex: 1 }}>
            <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'baseline', gap: '0.45rem' }}>
              <span style={{ fontFamily: 'var(--font-mono)', fontSize: '0.78rem', color: 'var(--accent)' }}>
                #{String(effect.id).padStart(2, '0')}
              </span>
              <strong style={{ fontSize: '1rem', color: 'var(--ink-primary)' }}>{effect.nameEn}</strong>
              <span style={{ fontFamily: 'var(--font-prose)', fontStyle: 'italic', fontSize: '0.92rem', color: 'var(--ink-muted)' }}>
                {effect.namePt}
              </span>
              <span className="pill" style={{ marginLeft: 'auto' }}>
                {effect.category}
              </span>
            </div>
            <p style={{ fontSize: '0.84rem', color: 'var(--ink-secondary)', marginTop: '0.2rem', lineHeight: 1.45 }}>
              {effect.summary}
            </p>
          </div>
        </div>

        {/* 4 Core Sampling Metrics */}
        <div
          style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fit, minmax(165px, 1fr))',
            gap: '0.6rem',
            marginBottom: '1rem',
          }}
        >
          <div className="metric-box">
            <div className="metric-label">Cross-Wand Copy Cap</div>
            <div className="metric-value" style={{ fontSize: '0.92rem' }}>
              {copyCap === 1 ? '1 (Unique)' : copyCap === 3 ? '3 (Attack)' : '2 (Standard)'}
            </div>
            <div style={{ fontSize: '0.72rem', color: 'var(--ink-muted)', marginTop: '0.15rem' }}>
              Active Wands 0–4 only
            </div>
          </div>

          <div className="metric-box">
            <div className="metric-label">Slot Lock / Gate</div>
            <div className="metric-value" style={{ fontSize: '0.84rem', fontWeight: 500 }}>
              {slotLockLabel}
            </div>
          </div>

          <div className="metric-box">
            <div className="metric-label">Golden Eligibility (slots[4])</div>
            <div
              className="metric-value"
              style={{
                fontSize: '0.82rem',
                fontWeight: 500,
                color: unlocksGolden || effect.id === 39 ? 'var(--tone-safe)' : 'var(--ink-secondary)',
              }}
            >
              {goldenLabel}
            </div>
          </div>

          <div className="metric-box">
            <div className="metric-label">K6 Economy Clique</div>
            <div
              className="metric-value"
              style={{
                fontSize: '0.84rem',
                fontWeight: 500,
                color: inK6 ? 'var(--accent)' : 'var(--ink-secondary)',
              }}
            >
              {inK6 ? 'Member (bans all 5)' : 'Outside K6'}
            </div>
          </div>
        </div>

        {/* Directed HardBan Panels */}
        <div
          style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fit, minmax(250px, 1fr))',
            gap: '0.75rem',
            marginBottom: '0.85rem',
          }}
        >
          <div className="metric-box">
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <span className="metric-label" style={{ color: 'var(--tone-danger)' }}>
                HardBan BELOW #{effect.id} (0% legal)
              </span>
              <span style={{ fontFamily: 'var(--font-mono)', fontSize: '0.74rem', color: 'var(--ink-muted)' }}>
                d+ = {hardAfter.length}
              </span>
            </div>
            <EffectChipList
              ids={hardAfter}
              partnerSet={hardBeforeSet}
              tone="danger"
              emptyLabel="No Effects are HardBanned in lower slots below this Effect."
            />
          </div>

          <div className="metric-box">
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <span className="metric-label" style={{ color: 'var(--tone-danger)' }}>
                HardBan ABOVE #{effect.id} (0% legal)
              </span>
              <span style={{ fontFamily: 'var(--font-mono)', fontSize: '0.74rem', color: 'var(--ink-muted)' }}>
                d− = {hardBefore.length}
              </span>
            </div>
            <EffectChipList
              ids={hardBefore}
              partnerSet={hardAfterSet}
              tone="danger"
              emptyLabel="Zero incoming HardBans — probability climbs steadily toward slot 4."
            />
          </div>
        </div>

        {/* Directed SoftBan Panel */}
        <div className="metric-box" style={{ marginBottom: '0.9rem' }}>
          <div style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'space-between', gap: '0.4rem' }}>
            <span className="metric-label" style={{ color: 'var(--tone-warning)' }}>
              SoftBan Edges (1/3× survival weight · non-short-circuiting RNG)
            </span>
            <span style={{ fontFamily: 'var(--font-mono)', fontSize: '0.74rem', color: 'var(--ink-muted)' }}>
              {softAfter.length} below · {softBefore.length} above
            </span>
          </div>
          <div
            style={{
              display: 'grid',
              gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))',
              gap: '0.75rem',
              marginTop: '0.45rem',
            }}
          >
            <div>
              <div style={{ fontSize: '0.74rem', color: 'var(--ink-muted)' }}>SoftBanned BELOW #{effect.id}:</div>
              <EffectChipList
                ids={softAfter}
                partnerSet={softBeforeSet}
                shadowCheck={(v) => hardAfterSet.has(v)}
                tone="warning"
                emptyLabel="None below."
              />
            </div>
            <div>
              <div style={{ fontSize: '0.74rem', color: 'var(--ink-muted)' }}>SoftBanned ABOVE #{effect.id}:</div>
              <EffectChipList
                ids={softBefore}
                partnerSet={softAfterSet}
                shadowCheck={(u) => hardBeforeSet.has(u)}
                tone="warning"
                emptyLabel="None above."
              />
            </div>
          </div>
        </div>

        <div className="verdict-box">
          <strong>Live Deduction Summary:</strong> {deductionNote}
        </div>
      </div>
    </div>
  );
}

/* ==========================================================================
   5. ScoutingChart — Interactive Shannon EIG & HP Safety Scouting Benchmark
   ========================================================================== */

type ScoutingRegime = 'r1' | 'r2' | 'r3';
type ScoutingSort = 'eig' | 'hp';

interface ScoutingLaneRow {
  readonly id: string;
  readonly pattern: string;
  readonly isEmptyLane: boolean;
  readonly tag: 'ceiling' | 'pareto' | 'optimal-empty' | 'south' | 'north' | 'refuted' | 'standard';
  readonly r1: { readonly eig: number; readonly pctOpt: number; readonly dudIg: number; readonly hpDelta: number };
  readonly r2: { readonly eig: number; readonly pctOpt: number; readonly dudIg: number; readonly hpDelta: number };
  readonly r3: { readonly eig: number; readonly pctOpt: number; readonly dudIg: number; readonly hpDelta: number };
  readonly note: string;
}

const SCOUTING_ROWS: readonly ScoutingLaneRow[] = [
  {
    id: 'board-optimal',
    pattern: 'Board-Optimal Shot',
    isEmptyLane: false,
    tag: 'ceiling',
    r1: { eig: 14.626, pctOpt: 100.0, dudIg: 3.036, hpDelta: -0.448 },
    r2: { eig: 15.761, pctOpt: 100.0, dudIg: 3.300, hpDelta: -0.357 },
    r3: { eig: 14.519, pctOpt: 100.0, dudIg: 3.144, hpDelta: -0.450 },
    note: 'Theoretical upper bound across all legal cast directions on the Zone.',
  },
  {
    id: 'blind-fire-adj',
    pattern: 'Blind-Fire Adjacent Animal',
    isEmptyLane: false,
    tag: 'standard',
    r1: { eig: 14.073, pctOpt: 96.3, dudIg: 3.067, hpDelta: -0.558 },
    r2: { eig: 15.111, pctOpt: 95.9, dudIg: 3.476, hpDelta: -0.442 },
    r3: { eig: 13.978, pctOpt: 96.3, dudIg: 3.136, hpDelta: -0.564 },
    note: 'Highest raw heuristic EIG, but pays close-range retaliation and Explosion risk.',
  },
  {
    id: 'center-animal',
    pattern: 'Center (2,2) + Animal',
    isEmptyLane: false,
    tag: 'standard',
    r1: { eig: 13.949, pctOpt: 94.6, dudIg: 3.029, hpDelta: -0.298 },
    r2: { eig: 14.851, pctOpt: 93.6, dudIg: 3.306, hpDelta: -0.217 },
    r3: { eig: 13.982, pctOpt: 95.6, dudIg: 3.085, hpDelta: -0.301 },
    note: 'High-value hybrid testing The Earthquake alongside direct Animal triggers.',
  },
  {
    id: 'safe-animal',
    pattern: 'Blind-Fire Animal (Safe Range)',
    isEmptyLane: false,
    tag: 'pareto',
    r1: { eig: 13.486, pctOpt: 92.3, dudIg: 2.773, hpDelta: -0.175 },
    r2: { eig: 14.402, pctOpt: 91.5, dudIg: 3.049, hpDelta: -0.092 },
    r3: { eig: 13.194, pctOpt: 91.0, dudIg: 2.828, hpDelta: -0.171 },
    note: 'Pareto-optimal champion: ~91–92% of board-optimal EIG with the smallest HP loss.',
  },
  {
    id: 'center-empty',
    pattern: 'Center (2,2) Empty Lane',
    isEmptyLane: true,
    tag: 'optimal-empty',
    r1: { eig: 10.822, pctOpt: 75.5, dudIg: 1.929, hpDelta: -0.359 },
    r2: { eig: 11.168, pctOpt: 72.3, dudIg: 1.966, hpDelta: -0.311 },
    r3: { eig: 10.968, pctOpt: 76.5, dudIg: 1.965, hpDelta: -0.369 },
    note: 'Top full-HP empty-lane scout: probes The Earthquake, Thorns, Build, and border triggers.',
  },
  {
    id: 'south-heal',
    pattern: 'Bottom-Wall Heal (South)',
    isEmptyLane: true,
    tag: 'south',
    r1: { eig: 9.809, pctOpt: 67.2, dudIg: 1.601, hpDelta: -0.336 },
    r2: { eig: 10.794, pctOpt: 68.7, dudIg: 1.767, hpDelta: -0.185 },
    r3: { eig: 9.449, pctOpt: 65.1, dudIg: 1.629, hpDelta: -0.347 },
    note: 'Zero bonus at 5/5 HP; once wounded (<5 HP), jumps +0.985 bits and saves +0.151 HP via Earth Heal.',
  },
  {
    id: 'east-l-corner',
    pattern: 'Right-Wall L-Corner (East)',
    isEmptyLane: true,
    tag: 'optimal-empty',
    r1: { eig: 10.606, pctOpt: 72.8, dudIg: 1.790, hpDelta: -0.324 },
    r2: { eig: 10.776, pctOpt: 68.3, dudIg: 1.787, hpDelta: -0.319 },
    r3: { eig: 10.456, pctOpt: 72.3, dudIg: 1.822, hpDelta: -0.341 },
    note: 'Beats East 3-wall niches by +1.27 to +1.30 bits by preserving Reflection, Build, and Thorns.',
  },
  {
    id: 'east-open',
    pattern: 'Right-Wall Open (East)',
    isEmptyLane: true,
    tag: 'standard',
    r1: { eig: 10.514, pctOpt: 72.4, dudIg: 1.780, hpDelta: -0.346 },
    r2: { eig: 10.597, pctOpt: 67.6, dudIg: 1.776, hpDelta: -0.340 },
    r3: { eig: 10.328, pctOpt: 71.3, dudIg: 1.820, hpDelta: -0.365 },
    note: 'Strong full-HP East lane probing Strong Right Arm along an unobstructed corridor.',
  },
  {
    id: 'north-energy',
    pattern: 'Top-Wall Energy (North)',
    isEmptyLane: true,
    tag: 'north',
    r1: { eig: 9.831, pctOpt: 67.5, dudIg: 1.571, hpDelta: -0.297 },
    r2: { eig: 10.399, pctOpt: 66.3, dudIg: 1.750, hpDelta: -0.291 },
    r3: { eig: 10.094, pctOpt: 69.8, dudIg: 1.786, hpDelta: -0.298 },
    note: 'Zero bonus when that column’s Wand is charged; gains +0.57 to +0.59 bits over generic empty once empty.',
  },
  {
    id: 'west-root',
    pattern: 'Left-Wall Root (West)',
    isEmptyLane: true,
    tag: 'standard',
    r1: { eig: 10.298, pctOpt: 70.9, dudIg: 1.763, hpDelta: -0.435 },
    r2: { eig: 10.503, pctOpt: 67.1, dudIg: 1.765, hpDelta: -0.435 },
    r3: { eig: 9.861, pctOpt: 68.3, dudIg: 1.727, hpDelta: -0.439 },
    note: 'Avoid while other Charges remain: 13.61% Left Root risk pushes expected HP delta to -0.435.',
  },
  {
    id: 'generic-empty',
    pattern: 'Generic Open Lane (Empty)',
    isEmptyLane: true,
    tag: 'standard',
    r1: { eig: 9.882, pctOpt: 67.8, dudIg: 1.603, hpDelta: -0.263 },
    r2: { eig: 10.409, pctOpt: 66.3, dudIg: 1.710, hpDelta: -0.200 },
    r3: { eig: 9.502, pctOpt: 65.7, dudIg: 1.661, hpDelta: -0.274 },
    note: 'Baseline empty-lane cast with no border or center-tile bonus.',
  },
  {
    id: 'east-3wall-niche',
    pattern: 'Right-Wall 3-Wall Niche (East)',
    isEmptyLane: true,
    tag: 'refuted',
    r1: { eig: 9.311, pctOpt: 64.3, dudIg: 1.573, hpDelta: -0.354 },
    r2: { eig: 9.509, pctOpt: 61.3, dudIg: 1.589, hpDelta: -0.335 },
    r3: { eig: 9.569, pctOpt: 66.0, dudIg: 1.578, hpDelta: -0.337 },
    note: 'Refuted heuristic: loses 1.27–1.30 bits vs. East L-Corner by killing Reflection, Build, and Thorns.',
  },
];

export function ScoutingChart() {
  const [regime, setRegime] = useState<ScoutingRegime>('r1');
  const [sortBy, setSortBy] = useState<ScoutingSort>('eig');
  const [emptyOnly, setEmptyOnly] = useState<boolean>(false);

  const rows = useMemo(() => {
    const filtered = emptyOnly ? SCOUTING_ROWS.filter((r) => r.isEmptyLane) : [...SCOUTING_ROWS];
    filtered.sort((a, b) => {
      const ma = a[regime];
      const mb = b[regime];
      return sortBy === 'eig' ? mb.eig - ma.eig : mb.hpDelta - ma.hpDelta;
    });
    return filtered;
  }, [regime, sortBy, emptyOnly]);

  const maxEig = 16.0;

  const regimeCaption =
    regime === 'r1'
      ? 'Regime 1 (5/5 HP, all 5 Wands charged, 0 Gems): Safe-range Animal blind-fire (13.49 b, -0.175 HP) Pareto-dominates every empty lane. On empty lanes, Center (2,2) (10.82 b) and East L-Corner (10.61 b) crush East 3-Wall Niche (9.31 b) by up to 1.30 bits.'
      : regime === 'r2'
        ? 'Regime 2 (Wounded 4/5 HP, 0-Charge target Wand, 1 Gem): Safe-range Animal blind-fire hits 14.40 b at just -0.092 HP. On empty lanes, Bottom-Wall South jumps +0.985 bits (9.81 -> 10.79 b) and improves HP delta to -0.185 via Earth Heal (16)!'
        : 'Regime 3 (Empty Target Wand at 5/5 HP, 0 Gems): Isolates Energy (18) cleanly — Top-Wall North rises to 10.09 b (+0.592 bits over Generic Empty and +0.645 bits over South at full HP), while Center (2,2) and East L-Corner still top empty-lane EIG.';

  return (
    <div className="widget-card">
      <div className="widget-head">
        <div>
          <div className="widget-title">Shannon EIG Scouting Benchmark (Rust Exact Belief State)</div>
          <div className="widget-subtitle">
            Compare Expected Information Gain (bits) and expected HP delta across operational regimes.
          </div>
        </div>
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.4rem' }}>
          <button
            type="button"
            className={`widget-btn ${sortBy === 'eig' ? 'active' : ''}`}
            onClick={() => setSortBy('eig')}
          >
            Sort: EIG
          </button>
          <button
            type="button"
            className={`widget-btn ${sortBy === 'hp' ? 'active' : ''}`}
            onClick={() => setSortBy('hp')}
          >
            Sort: HP Safety
          </button>
          <button
            type="button"
            className={`widget-btn ${emptyOnly ? 'active' : ''}`}
            onClick={() => setEmptyOnly((v) => !v)}
          >
            Empty Lanes Only
          </button>
        </div>
      </div>

      <div className="widget-body">
        <div className="widget-controls" role="tablist" aria-label="Select scouting regime">
          <button
            type="button"
            role="tab"
            aria-selected={regime === 'r1'}
            className={`widget-btn ${regime === 'r1' ? 'active' : ''}`}
            onClick={() => setRegime('r1')}
          >
            R1: 5/5 HP · Full Charges
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={regime === 'r2'}
            className={`widget-btn ${regime === 'r2' ? 'active' : ''}`}
            onClick={() => setRegime('r2')}
          >
            R2: Wounded (&lt;5 HP)
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={regime === 'r3'}
            className={`widget-btn ${regime === 'r3' ? 'active' : ''}`}
            onClick={() => setRegime('r3')}
          >
            R3: Empty Wand (5/5 HP)
          </button>
        </div>

        <div style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem' }}>
          {rows.map((row) => {
            const m = row[regime];
            const isHighlightedSouth = row.tag === 'south' && regime === 'r2';
            const isHighlightedNorth = row.tag === 'north' && regime === 'r3';

            const barColor =
              row.tag === 'pareto'
                ? 'var(--tone-safe)'
                : row.tag === 'refuted'
                  ? 'var(--tone-danger)'
                  : isHighlightedSouth || isHighlightedNorth
                    ? 'var(--tone-insight)'
                    : row.tag === 'optimal-empty'
                      ? 'var(--accent)'
                      : row.tag === 'ceiling'
                        ? 'var(--tone-insight)'
                        : 'rgba(236, 231, 221, 0.34)';

            const rowBg =
              row.tag === 'pareto'
                ? 'rgba(122, 201, 136, 0.08)'
                : row.tag === 'refuted'
                  ? 'rgba(228, 120, 114, 0.08)'
                  : isHighlightedSouth || isHighlightedNorth
                    ? 'rgba(156, 228, 244, 0.08)'
                    : 'var(--bg-ground)';

            return (
              <div
                key={row.id}
                title={`${row.note} (${m.pctOpt.toFixed(1)}% of optimal · Dud IG: ${m.dudIg.toFixed(2)} bits)`}
                style={{
                  display: 'grid',
                  gridTemplateColumns: 'minmax(165px, 240px) minmax(80px, 1fr) 152px',
                  alignItems: 'center',
                  gap: '0.75rem',
                  padding: '0.5rem 0.7rem',
                  borderRadius: 'var(--radius-sm)',
                  background: rowBg,
                  border: '1px solid var(--border-subtle)',
                }}
              >
                <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: '0.38rem', fontSize: '0.82rem' }}>
                  <span style={{ fontWeight: row.tag !== 'standard' ? 600 : 400, color: 'var(--ink-primary)' }}>
                    {row.pattern}
                  </span>
                  {row.tag === 'pareto' && (
                    <span className="pill pill-low" style={{ padding: '0.1rem 0.42rem', fontSize: '0.66rem' }}>
                      Pareto Best
                    </span>
                  )}
                  {row.tag === 'refuted' && (
                    <span className="pill pill-high" style={{ padding: '0.1rem 0.42rem', fontSize: '0.66rem' }}>
                      -1.30 b Trap
                    </span>
                  )}
                  {isHighlightedSouth && (
                    <span className="pill pill-accent" style={{ padding: '0.1rem 0.42rem', fontSize: '0.66rem' }}>
                      +0.985 b
                    </span>
                  )}
                  {isHighlightedNorth && (
                    <span className="pill pill-accent" style={{ padding: '0.1rem 0.42rem', fontSize: '0.66rem' }}>
                      +0.59 b Energy
                    </span>
                  )}
                </div>

                <div>
                  <div className="deck-bar-track" style={{ height: 8, marginTop: 0 }}>
                    <div
                      className="deck-bar-fill"
                      style={{
                        width: `${Math.min(100, (m.eig / maxEig) * 100)}%`,
                        background: barColor,
                      }}
                    />
                  </div>
                </div>

                <div
                  style={{
                    fontFamily: 'var(--font-mono)',
                    fontSize: '0.76rem',
                    display: 'flex',
                    justifyContent: 'space-between',
                    gap: '0.45rem',
                  }}
                >
                  <strong style={{ color: row.tag === 'standard' ? 'var(--ink-primary)' : barColor }}>
                    {m.eig.toFixed(2)} b
                  </strong>
                  <span style={{ color: m.hpDelta >= -0.2 ? 'var(--tone-safe)' : 'var(--ink-secondary)' }}>
                    {m.hpDelta.toFixed(3)} HP
                  </span>
                </div>
              </div>
            );
          })}
        </div>

        <div className="verdict-box" style={{ marginTop: '0.95rem' }}>
          <strong>Regime Insight:</strong> {regimeCaption}
        </div>
      </div>
    </div>
  );
}

/* ==========================================================================
   6. BlindFireMatrix — Interactive 3-HP Blind-Fire vs. Melee Decision Explorer
   Exact Monte Carlo data (N = 50,000 fresh-prior casts per species)
   ========================================================================== */

type LaneGeometry = 'open' | 'wallBacked';
type WizardHpTier = 'safe' | 'critical';

interface BlindFireSpeciesRow {
  readonly speciesId: number;
  readonly species: string;
  readonly hp: number;
  readonly meleeCost: number;
  readonly killRate: number;
  readonly dmgRate: number;
  readonly safeTurn: number;
  readonly pureDud: number;
  readonly backfire: number;
  readonly explRate: number;
  readonly dupRate: number;
  readonly newShrRate: number;
  readonly polyUpRate: number;
  readonly totalEncHp: number;
  readonly netHpSaved: number;
  readonly baseNote: string;
}

const BLIND_FIRE_DATA: Readonly<Record<LaneGeometry, readonly BlindFireSpeciesRow[]>> = {
  open: [
    {
      speciesId: 0,
      species: 'Shrimp',
      hp: 1,
      meleeCost: 0,
      killRate: 19.82,
      dmgRate: 21.35,
      safeTurn: 62.58,
      pureDud: 22.96,
      backfire: 22.92,
      explRate: 0.0,
      dupRate: 5.96,
      newShrRate: 11.19,
      polyUpRate: 6.66,
      totalEncHp: 0.712,
      netHpSaved: -0.712,
      baseNote:
        'Melee kills a Shrimp for 0 HP and 0 Charges. Even wounded at 4 HP (activating Shrimp Cocktail: 25.21% kill), blind-firing still loses -0.604 HP vs. melee.',
    },
    {
      speciesId: 1,
      species: 'Ghost',
      hp: 1,
      meleeCost: 0,
      killRate: 19.13,
      dmgRate: 20.59,
      safeTurn: 67.64,
      pureDud: 19.13,
      backfire: 22.73,
      explRate: 0.0,
      dupRate: 5.96,
      newShrRate: 11.19,
      polyUpRate: 6.44,
      totalEncHp: 0.639,
      netHpSaved: -0.639,
      baseNote:
        'Never blind-fire point-blank against a Ghost: chase it into a corner for 0 HP, or instant-kill it in melee with Strong Right Arm (bypasses flee) or Sleep.',
    },
    {
      speciesId: 2,
      species: 'Lizard',
      hp: 2,
      meleeCost: 1,
      killRate: 11.69,
      dmgRate: 26.26,
      safeTurn: 62.49,
      pureDud: 19.68,
      backfire: 21.99,
      explRate: 0.0,
      dupRate: 6.08,
      newShrRate: 11.12,
      polyUpRate: 4.99,
      totalEncHp: 1.255,
      netHpSaved: -0.255,
      baseNote:
        'At 2+ HP, deterministic 1-HP melee beats blind-firing (1.255 expected HP). At 1 HP, melee is 0% survival while an open blind-fire gives 62.49% immediate survival.',
    },
    {
      speciesId: 3,
      species: 'Frog',
      hp: 3,
      meleeCost: 2,
      killRate: 11.33,
      dmgRate: 26.77,
      safeTurn: 62.67,
      pureDud: 19.56,
      backfire: 19.65,
      explRate: 0.0,
      dupRate: 6.04,
      newShrRate: 11.13,
      polyUpRate: 2.22,
      totalEncHp: 1.928,
      netHpSaved: 0.072,
      baseNote:
        'Phase transition crossed! Blind-firing saves +0.072 HP open (+0.165 wall-backed) over 2-HP melee while also earning ~14 bits of Wand scouting.',
    },
    {
      speciesId: 4,
      species: 'Rooster',
      hp: 4,
      meleeCost: 3,
      killRate: 10.1,
      dmgRate: 25.61,
      safeTurn: 62.04,
      pureDud: 19.95,
      backfire: 18.1,
      explRate: 0.0,
      dupRate: 6.32,
      newShrRate: 11.14,
      polyUpRate: 0.0,
      totalEncHp: 2.664,
      netHpSaved: 0.336,
      baseNote:
        'Always blind-fire Roosters: saves +0.336 HP open (+0.419 wall-backed) with 0.00% upward-Polymorph risk (every Polymorph strictly lowers HP from 4 to 1–3).',
    },
  ],
  wallBacked: [
    {
      speciesId: 0,
      species: 'Shrimp',
      hp: 1,
      meleeCost: 0,
      killRate: 30.27,
      dmgRate: 31.75,
      safeTurn: 57.08,
      pureDud: 23.63,
      backfire: 24.54,
      explRate: 10.63,
      dupRate: 5.55,
      newShrRate: 3.88,
      polyUpRate: 6.18,
      totalEncHp: 0.641,
      netHpSaved: -0.641,
      baseNote:
        'Even with wall-backed Exact Target boosting kills to 30.27%, Explosion (10.63%) and backfires lose -0.641 HP compared to a free 0-HP melee kill.',
    },
    {
      speciesId: 1,
      species: 'Ghost',
      hp: 1,
      meleeCost: 0,
      killRate: 29.58,
      dmgRate: 31.01,
      safeTurn: 61.81,
      pureDud: 19.78,
      backfire: 24.3,
      explRate: 10.64,
      dupRate: 5.56,
      newShrRate: 3.87,
      polyUpRate: 5.92,
      totalEncHp: 0.579,
      netHpSaved: -0.579,
      baseNote:
        'A wall-backed Ghost is already half-cornered — melee bump it for 0 HP instead of eating 10.64% Explosion self-damage and -0.579 expected HP.',
    },
    {
      speciesId: 2,
      species: 'Lizard',
      hp: 2,
      meleeCost: 1,
      killRate: 18.08,
      dmgRate: 36.01,
      safeTurn: 56.86,
      pureDud: 20.39,
      backfire: 23.05,
      explRate: 10.63,
      dupRate: 5.89,
      newShrRate: 3.38,
      polyUpRate: 4.69,
      totalEncHp: 1.167,
      netHpSaved: -0.167,
      baseNote:
        'Melee at 2+ HP (-0.167 HP). At 1 HP, avoid wall-backed casts if an open axis exists: 10.63% Explosion drops immediate survival from 62.49% down to 56.86%!',
    },
    {
      speciesId: 3,
      species: 'Frog',
      hp: 3,
      meleeCost: 2,
      killRate: 17.02,
      dmgRate: 36.53,
      safeTurn: 57.12,
      pureDud: 20.19,
      backfire: 20.79,
      explRate: 10.62,
      dupRate: 5.86,
      newShrRate: 3.3,
      polyUpRate: 2.09,
      totalEncHp: 1.835,
      netHpSaved: 0.165,
      baseNote:
        'Wall-backed Exact Target lifts Frog blind-fire savings to +0.165 HP (at 2+ HP) while cutting New Shrimp backfires from 11.13% down to 3.30%.',
    },
    {
      speciesId: 4,
      species: 'Rooster',
      hp: 4,
      meleeCost: 3,
      killRate: 15.74,
      dmgRate: 35.26,
      safeTurn: 56.27,
      pureDud: 20.85,
      backfire: 19.27,
      explRate: 10.62,
      dupRate: 6.32,
      newShrRate: 3.21,
      polyUpRate: 0.0,
      totalEncHp: 2.581,
      netHpSaved: 0.419,
      baseNote:
        'Highest blind-fire gain in the game (+0.419 HP saved at 2+ HP) with 0.00% upward-Polymorph risk and ~14 bits of scouting.',
    },
  ],
};

function evaluateBlindFireVerdict(
  row: BlindFireSpeciesRow,
  hpTier: WizardHpTier,
  geometry: LaneGeometry,
): { readonly label: string; readonly tone: 'safe' | 'danger'; readonly detail: string } {
  const meleeLethal = hpTier === 'critical' && row.meleeCost >= 1;
  if (meleeLethal) {
    return {
      label: geometry === 'wallBacked' ? 'BLIND-FIRE (PREFER OPEN LANE!)' : 'BLIND-FIRE (ONLY SURVIVAL)',
      tone: 'safe',
      detail:
        geometry === 'wallBacked'
          ? `At 1 HP, melee against ${row.species} is 0.00% survival. Wall-backed blind-fire survives ${row.safeTurn.toFixed(2)}% (vs. ${BLIND_FIRE_DATA.open[row.speciesId].safeTurn.toFixed(2)}% open) because Explosion adds 10.63% immediate self-kill.`
          : `At 1 HP, melee against ${row.species} is 0.00% survival (instant death on counter-attack). Open-lane blind-fire survives ${row.safeTurn.toFixed(2)}% of casts with 0.00% Explosion self-damage!`,
    };
  }
  if (row.netHpSaved > 0) {
    return {
      label: 'BLIND-FIRE',
      tone: 'safe',
      detail: row.baseNote,
    };
  }
  return {
    label: 'MELEE',
    tone: 'danger',
    detail: row.baseNote,
  };
}

export function BlindFireMatrix() {
  const [speciesId, setSpeciesId] = useState<number>(2);
  const [hpTier, setHpTier] = useState<WizardHpTier>('safe');
  const [geometry, setGeometry] = useState<LaneGeometry>('open');

  const rows = BLIND_FIRE_DATA[geometry];
  const selected = rows[speciesId] ?? rows[2];
  const verdict = evaluateBlindFireVerdict(selected, hpTier, geometry);
  const meleeLethal = hpTier === 'critical' && selected.meleeCost >= 1;

  return (
    <div className="widget-card">
      <div className="widget-head">
        <div>
          <div className="widget-title">Blind-Fire vs. Melee Crossover Matrix (N = 50,000 / Species)</div>
          <div className="widget-subtitle">
            Select species, Wizard HP, and lane geometry to inspect exact kill, incapacitate, backfire, and polymorph odds.
          </div>
        </div>
      </div>

      <div className="widget-body">
        {/* Controls Row 1: Species Selector */}
        <div className="widget-controls" role="tablist" aria-label="Select Animal species">
          {rows.map((r) => (
            <button
              key={r.speciesId}
              type="button"
              role="tab"
              aria-selected={r.speciesId === speciesId}
              className={`widget-btn ${r.speciesId === speciesId ? 'active' : ''}`}
              onClick={() => setSpeciesId(r.speciesId)}
            >
              <Sprite src={getCreatureSprite(String(r.speciesId))} alt="" size={18} />
              <span>
                {r.species} ({r.hp} HP)
              </span>
            </button>
          ))}
        </div>

        {/* Controls Row 2: Wizard HP & Geometry Toggles */}
        <div className="widget-controls" style={{ justifyContent: 'space-between' }}>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.4rem' }} role="group" aria-label="Wizard HP">
            <button
              type="button"
              className={`widget-btn ${hpTier === 'safe' ? 'active' : ''}`}
              onClick={() => setHpTier('safe')}
            >
              Wizard HP: ≥ 2 HP
            </button>
            <button
              type="button"
              className={`widget-btn ${hpTier === 'critical' ? 'active' : ''}`}
              onClick={() => setHpTier('critical')}
            >
              Wizard HP: 1 HP (Critical)
            </button>
          </div>

          <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.4rem' }} role="group" aria-label="Lane geometry">
            <button
              type="button"
              className={`widget-btn ${geometry === 'open' ? 'active' : ''}`}
              onClick={() => setGeometry('open')}
            >
              Open Lane
            </button>
            <button
              type="button"
              className={`widget-btn ${geometry === 'wallBacked' ? 'active' : ''}`}
              onClick={() => setGeometry('wallBacked')}
            >
              Wall-Backed
            </button>
          </div>
        </div>

        {/* Focused Species Metric Cards */}
        <div
          style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fit, minmax(155px, 1fr))',
            gap: '0.6rem',
            marginBottom: '0.9rem',
          }}
        >
          <div className="metric-box">
            <div className="metric-label">Melee Cost</div>
            <div
              className="metric-value"
              style={{ color: meleeLethal ? 'var(--tone-danger)' : 'var(--ink-primary)' }}
            >
              {meleeLethal ? `${selected.meleeCost} HP (Lethal)` : `${selected.meleeCost} HP`}
            </div>
            <div style={{ fontSize: '0.72rem', color: 'var(--ink-muted)', marginTop: '0.15rem' }}>
              {meleeLethal ? '0.00% survival' : 'Deterministic (first strike)'}
            </div>
          </div>

          <div className="metric-box">
            <div className="metric-label">Blind-Fire Expected Cost</div>
            <div className="metric-value">{selected.totalEncHp.toFixed(3)} HP</div>
            <div
              style={{
                fontFamily: 'var(--font-mono)',
                fontSize: '0.73rem',
                marginTop: '0.15rem',
                color: selected.netHpSaved > 0 ? 'var(--tone-safe)' : 'var(--tone-danger)',
              }}
            >
              Net ΔHP: {selected.netHpSaved > 0 ? `+${selected.netHpSaved.toFixed(3)}` : selected.netHpSaved.toFixed(3)}
            </div>
          </div>

          <div className="metric-box">
            <div className="metric-label">Kill / Safe Turn</div>
            <div className="metric-value" style={{ color: 'var(--tone-safe)' }}>
              {selected.killRate.toFixed(2)}% / {selected.safeTurn.toFixed(2)}%
            </div>
            <div style={{ fontSize: '0.72rem', color: 'var(--ink-muted)', marginTop: '0.15rem' }}>
              Pure dud: {selected.pureDud.toFixed(2)}%
            </div>
          </div>

          <div className="metric-box">
            <div className="metric-label">Backfire &amp; Poly+ Risk</div>
            <div className="metric-value" style={{ color: 'var(--tone-danger)' }}>
              {selected.backfire.toFixed(2)}% / {selected.polyUpRate.toFixed(2)}%
            </div>
            <div style={{ fontSize: '0.72rem', color: 'var(--ink-muted)', marginTop: '0.15rem' }}>
              Expl {selected.explRate.toFixed(1)}% · Dup {selected.dupRate.toFixed(1)}% · Shr {selected.newShrRate.toFixed(1)}%
            </div>
          </div>
        </div>

        <div className={`verdict-box ${verdict.tone}`} style={{ marginBottom: '1rem' }}>
          <strong>
            Verdict vs. {selected.species} ({geometry === 'open' ? 'Open' : 'Wall-Backed'},{' '}
            {hpTier === 'critical' ? '1 HP' : '≥2 HP'}): {verdict.label}
          </strong>
          <p style={{ marginTop: '0.35rem' }}>{verdict.detail}</p>
        </div>

        {/* Full 5-Species Comparison Table */}
        <div
          className="table-scroll"
          style={{
            borderRadius: 'var(--radius-sm)',
            border: '1px solid var(--border-subtle)',
            background: 'var(--bg-ground)',
          }}
        >
          <table className="editorial-table">
            <thead>
              <tr>
                <th>Animal</th>
                <th>Safe Turn</th>
                <th>Blind HP</th>
                <th>Melee</th>
                <th>Net ΔHP</th>
                <th>Verdict</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((r) => {
                const rv = evaluateBlindFireVerdict(r, hpTier, geometry);
                const isSelected = r.speciesId === speciesId;
                return (
                  <tr
                    key={r.speciesId}
                    onClick={() => setSpeciesId(r.speciesId)}
                    style={{
                      cursor: 'pointer',
                      background: isSelected ? 'rgba(var(--accent-rgb), 0.09)' : undefined,
                    }}
                  >
                    <td>
                      <div style={{ display: 'flex', alignItems: 'center', gap: '0.45rem' }}>
                        <Sprite src={getCreatureSprite(String(r.speciesId))} alt={r.species} size={22} />
                        <strong style={{ color: 'var(--ink-primary)' }}>{r.species}</strong>
                        <span style={{ fontFamily: 'var(--font-mono)', fontSize: '0.72rem', color: 'var(--ink-muted)' }}>
                          {r.hp}
                        </span>
                      </div>
                    </td>
                    <td style={{ fontFamily: 'var(--font-mono)', fontSize: '0.8rem' }}>{r.safeTurn.toFixed(1)}%</td>
                    <td style={{ fontFamily: 'var(--font-mono)', fontSize: '0.8rem' }}>{r.totalEncHp.toFixed(2)}</td>
                    <td style={{ fontFamily: 'var(--font-mono)', fontSize: '0.8rem' }}>
                      {r.meleeCost}
                      {hpTier === 'critical' && r.meleeCost >= 1 ? ' (0%)' : ''}
                    </td>
                    <td
                      style={{
                        fontFamily: 'var(--font-mono)',
                        fontSize: '0.8rem',
                        fontWeight: 600,
                        color: r.netHpSaved > 0 ? 'var(--tone-safe)' : 'var(--tone-danger)',
                      }}
                    >
                      {r.netHpSaved > 0 ? `+${r.netHpSaved.toFixed(2)}` : r.netHpSaved.toFixed(2)}
                    </td>
                    <td>
                      <span className={`pill ${rv.tone === 'safe' ? 'pill-low' : 'pill-high'}`}>
                        {rv.label}
                      </span>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
