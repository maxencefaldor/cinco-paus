import { useMemo, useState } from 'react';
import { Calculator, Shield, Swords } from 'lucide-react';
import {
  cincoData,
  getAnimalSprite,
  getAnimalUpgradeSprite,
  spriteMap,
} from '../hooks/useWikiData';
import { PagerNav } from '../components/Layout';
import { SoundButton } from '../components/SoundButton';
import { Sprite } from '../components/Sprite';

type UpgradeFilter = 'all' | 'wand' | 'trait' | 'offLos';

const DEFAULT_SPAWNS_PER_GAME: Record<number, number> = {
  0: 7.5,
  1: 4.0,
  2: 7.5,
  3: 4.0,
  4: 2.0,
};

function HealthPips({ count, wizard = false }: { count: number; wizard?: boolean }) {
  const icon = wizard ? spriteMap.ui?.wizardHeart : spriteMap.ui?.heart;
  return (
    <div style={{ display: 'inline-flex', alignItems: 'center', gap: '3px' }} title={`${count} Max HP`}>
      {Array.from({ length: count }).map((_, idx) => (
        <Sprite
          key={idx}
          src={icon}
          alt="HP"
          size={15}
          fallbackText="♥"
        />
      ))}
    </div>
  );
}

export function AnimalsPage() {
  const [streak, setStreak] = useState<number>(14);
  const [upgradeFilter, setUpgradeFilter] = useState<UpgradeFilter>('all');
  const [upgradeQuery, setUpgradeQuery] = useState<string>('');

  const unlockedUpgrades = Math.min(Math.floor((streak + 1) / 5), 10);
  const drainUnlocked = unlockedUpgrades >= 1;
  const pSpeciesSlot = unlockedUpgrades / 10;
  const pBothOnSpecies =
    unlockedUpgrades >= 2 ? (unlockedUpgrades * (unlockedUpgrades - 1)) / 90 : 0;

  const filteredUpgrades = useMemo(() => {
    const q = upgradeQuery.trim().toLowerCase();
    return cincoData.animalUpgrades.filter((upg) => {
      const cat = upg.category.toLowerCase();
      const isOffLos = [1, 3, 8].includes(upg.id);
      if (upgradeFilter === 'wand' && !cat.includes('wand')) return false;
      if (upgradeFilter === 'trait' && !cat.includes('trait')) return false;
      if (upgradeFilter === 'offLos' && !isOffLos) return false;
      if (!q) return true;
      return `${upg.id} ${upg.textEn} ${upg.textPt} ${upg.category} ${upg.ruleV110} ${upg.threatLevel}`
        .toLowerCase()
        .includes(q);
    });
  }, [upgradeFilter, upgradeQuery]);

  return (
    <div className="page-frame wide">
      <div className="page-content">
        <header className="page-header">
          <div className="page-eyebrow">Leaves · Complete Encyclopedia · Actors &amp; 50-Game Streak</div>
          <h1>Animals, Wizard, Scarecrow &amp; 20 Streak Upgrades</h1>
          <p className="page-subtitle">
            Complete v1.10 actor roster with exact BFS AI rules, spawn frequencies, official audio auditions, an interactive 50-Game Streak Unlock Calculator, and all 20 Streak Animal Upgrades (<code>0..=19</code>).
          </p>
        </header>

        {/* Wizard & Scarecrow Special Actors */}
        <section style={{ marginBottom: '2rem' }}>
          <h2 style={{ marginTop: 0 }}>Player &amp; Friendly Decoy Actors</h2>
          <div
            style={{
              display: 'grid',
              gridTemplateColumns: 'repeat(auto-fit, minmax(300px, 1fr))',
              gap: '0.9rem',
            }}
          >
            <div className="card">
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '0.55rem' }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: '0.7rem' }}>
                  <Sprite src={spriteMap.wizard} alt="Wizard" size={44} fallbackText="W" />
                  <div>
                    <div style={{ fontWeight: 800, fontSize: '1.02rem' }}>Wizard (O Bruxo)</div>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', marginTop: '0.15rem' }}>
                      <HealthPips count={5} wizard />
                      <span className="mono muted" style={{ fontSize: '0.75rem' }}>kind = -1 · 5 HP</span>
                    </div>
                  </div>
                </div>
                <SoundButton soundKey="heal" label="Heal SFX" />
              </div>
              <p style={{ margin: 0, fontSize: '0.86rem', color: 'var(--text-secondary)' }}>
                Acts first each turn (Move, Melee Bump, Cast Wand, or Use front Artifact). Carries <code>StrongRightArm</code> and Wizard <code>Toxic</code> (10-action period; cured by any heal) across Zone exits.
              </p>
            </div>

            <div className="card">
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '0.55rem' }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: '0.7rem' }}>
                  <Sprite src={spriteMap.scarecrow} alt="Scarecrow" size={44} fallbackText="SC" />
                  <div>
                    <div style={{ fontWeight: 800, fontSize: '1.02rem' }}>Scarecrow (Espantalho)</div>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', marginTop: '0.15rem' }}>
                      <HealthPips count={5} />
                      <span className="mono muted" style={{ fontSize: '0.75rem' }}>Artifact #5 · 5 HP</span>
                    </div>
                  </div>
                </div>
                <SoundButton soundKey="artifact:5" label="Place SFX" />
              </div>
              <p style={{ margin: 0, fontSize: '0.86rem', color: 'var(--text-secondary)' }}>
                Friendly decoy that strictly out-prioritizes the Wizard for hostile melee AND hostile Streak Wands. Hit by all-animal effects (<code>Attack</code>, <code>Explosion</code>, <code>Earthquake</code>), spared by Foes-Only effects, and 100% excluded from <code>Mushrooms</code>.
              </p>
            </div>
          </div>
        </section>

        {/* All 5 Animals */}
        <section style={{ marginBottom: '2.25rem' }}>
          <h2>The 5 Animal Species (0..=4)</h2>
          <div
            style={{
              display: 'grid',
              gridTemplateColumns: 'repeat(auto-fit, minmax(310px, 1fr))',
              gap: '0.9rem',
            }}
          >
            {cincoData.animals.map((animal) => {
              const spawns = DEFAULT_SPAWNS_PER_GAME[animal.id] ?? 0;
              return (
                <div key={animal.id} id={`animal-${animal.id}`} className="card">
                  <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '0.6rem', marginBottom: '0.6rem' }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '0.7rem' }}>
                      <Sprite
                        src={getAnimalSprite(animal.id)}
                        alt={animal.nameEn}
                        size={44}
                        fallbackText={animal.nameEn.slice(0, 2)}
                      />
                      <div>
                        <div style={{ fontWeight: 800, fontSize: '1.02rem' }}>
                          <span className="mono" style={{ color: 'var(--accent)', marginRight: '0.3rem' }}>
                            #{animal.id}
                          </span>
                          {animal.nameEn}
                        </div>
                        <div style={{ fontSize: '0.78rem', color: 'var(--text-secondary)' }}>
                          {animal.namePt}
                        </div>
                      </div>
                    </div>

                    <div style={{ display: 'flex', gap: '0.35rem' }}>
                      <SoundButton soundKey={`animal:${animal.id}`} label="Hit" />
                      <SoundButton soundKey={`animalDie:${animal.id}`} label="Die" />
                    </div>
                  </div>

                  <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: '0.5rem', marginBottom: '0.65rem' }}>
                    <HealthPips count={animal.maxHp} />
                    <span className="badge">{animal.maxHp} HP</span>
                    <span className="badge badge-info">{spawns.toFixed(1)} spawns / Game</span>
                    {animal.id === 4 ? (
                      <span className="badge badge-accent">Drops Treasure (&lt; 10 cap)</span>
                    ) : null}
                  </div>

                  <p style={{ margin: '0 0 0.55rem', fontSize: '0.86rem', color: 'var(--text-secondary)', lineHeight: 1.55 }}>
                    {animal.behaviorV110}
                  </p>
                  <div style={{ fontSize: '0.76rem', color: 'var(--text-muted)', fontStyle: 'italic' }}>
                    “{animal.textPt}” — {animal.textEn}
                  </div>
                </div>
              );
            })}
          </div>
        </section>

        {/* Interactive Streak Unlock Calculator */}
        <section className="widget-box" style={{ marginBottom: '2.25rem' }}>
          <div className="widget-head">
            <div>
              <div className="widget-title">
                <Calculator size={17} color="var(--accent)" />
                <span>Interactive 50-Game Streak Unlock Calculator</span>
              </div>
              <div className="widget-sub">
                Exact v1.10 formula: active Animal upgrades = min(floor((streak + 1) / 5), 10). Slide across Streak 0..50 to inspect unlock thresholds.
              </div>
            </div>
            <span className="badge badge-accent">
              Streak Wins: {streak} (Game #{streak + 1})
            </span>
          </div>

          <div className="widget-body">
            <div style={{ display: 'flex', alignItems: 'center', gap: '1rem', marginBottom: '1rem' }}>
              <input
                type="range"
                min={0}
                max={50}
                value={streak}
                onChange={(e) => setStreak(Number(e.target.value))}
                style={{ flex: 1, accentColor: 'var(--accent)' }}
                aria-label="Current Streak win count"
              />
              <span className="mono" style={{ width: '92px', textAlign: 'right', fontWeight: 700 }}>
                {streak} / 50 wins
              </span>
            </div>

            <div
              style={{
                display: 'grid',
                gridTemplateColumns: 'repeat(auto-fit, minmax(165px, 1fr))',
                gap: '0.7rem',
              }}
            >
              <div className="stat-tile">
                <div className="stat-value">{unlockedUpgrades} / 10</div>
                <div className="stat-label">Active Animal Upgrades</div>
              </div>
              <div className="stat-tile">
                <div className="stat-value" style={{ color: drainUnlocked ? 'var(--good)' : 'var(--text-muted)' }}>
                  {drainUnlocked ? 'UNLOCKED' : 'LOCKED (0%)'}
                </div>
                <div className="stat-label">Effect #25 Drain Pool</div>
              </div>
              <div className="stat-tile">
                <div className="stat-value">{(pSpeciesSlot * 100).toFixed(0)}%</div>
                <div className="stat-label">P(Species Wand Active)</div>
              </div>
              <div className="stat-tile">
                <div className="stat-value">{(pBothOnSpecies * 100).toFixed(1)}%</div>
                <div className="stat-label">P(Both Wand + Trait)</div>
              </div>
            </div>

            <div style={{ marginTop: '0.85rem', fontSize: '0.8rem', color: 'var(--text-secondary)', display: 'flex', alignItems: 'center', gap: '0.45rem' }}>
              <Shield size={14} color="var(--accent)" />
              <span>
                Any specific dangerous upgrade (e.g. <code>WandSleep</code>, <code>FirstStrikeDouble</code>, <code>PhaseWalls</code>) appears on ≥1 species in a Streak with probability <strong>1 − (9/10)⁵ = 40.95%</strong>. Shrimp &amp; Lizard spawn <strong>3.75×</strong> as often as Rooster!
              </span>
            </div>
          </div>
        </section>

        {/* All 20 Streak Animal Upgrades */}
        <section>
          <h2>All 20 Streak Animal Upgrades (0..=19)</h2>

          <div className="toolbar">
            <input
              type="text"
              className="search-input"
              placeholder="Search Streak upgrades by name, ID, or mechanic..."
              value={upgradeQuery}
              onChange={(e) => setUpgradeQuery(e.target.value)}
            />
            <div className="segmented">
              {(
                [
                  ['all', 'All (20)'],
                  ['wand', 'Wands (0..9)'],
                  ['trait', 'Traits (10..19)'],
                  ['offLos', 'Off-LOS Wands (3)'],
                ] as [UpgradeFilter, string][]
              ).map(([val, label]) => (
                <button
                  key={val}
                  type="button"
                  className={`seg-btn ${upgradeFilter === val ? 'active' : ''}`}
                  onClick={() => setUpgradeFilter(val)}
                >
                  {label}
                </button>
              ))}
            </div>
          </div>

          <div className="table-wrap">
            <table className="data-table">
              <thead>
                <tr>
                  <th style={{ width: '56px' }}>ID</th>
                  <th style={{ width: '96px' }}>Type</th>
                  <th style={{ width: '250px' }}>Upgrade (EN / PT)</th>
                  <th>Exact v1.10 Rule</th>
                </tr>
              </thead>
              <tbody>
                {filteredUpgrades.map((upg) => {
                  const isWand = upg.category.toLowerCase().includes('wand');
                  const isOffLos = [1, 3, 8].includes(upg.id);
                  const threatCls =
                    upg.threatLevel === 'Extreme' || upg.threatLevel === 'High'
                      ? 'badge-danger'
                      : upg.threatLevel === 'Medium'
                        ? 'badge-warn'
                        : 'badge';
                  return (
                    <tr key={upg.id} id={`streak-${upg.id}`}>
                      <td className="mono" style={{ fontWeight: 700, color: 'var(--accent)' }}>
                        #{upg.id}
                      </td>
                      <td>
                        <div style={{ display: 'flex', flexDirection: 'column', gap: '0.25rem', alignItems: 'flex-start' }}>
                          <span className={`badge ${isWand ? 'badge-purple' : 'badge-info'}`}>
                            {isWand ? 'Wand' : 'Trait'}
                          </span>
                          <span className={`badge ${threatCls}`}>{upg.threatLevel}</span>
                          {isOffLos ? (
                            <span className="badge badge-danger">Off-LOS</span>
                          ) : null}
                        </div>
                      </td>
                      <td>
                        <div style={{ display: 'flex', alignItems: 'center', gap: '0.55rem' }}>
                          <Sprite
                            src={getAnimalUpgradeSprite(upg.id)}
                            alt={upg.textEn}
                            size={26}
                            fallbackText={String(upg.id)}
                          />
                          <div>
                            <div style={{ fontWeight: 600 }}>{upg.textEn}</div>
                            <div style={{ fontSize: '0.75rem', color: 'var(--text-secondary)' }}>
                              {upg.textPt}
                            </div>
                          </div>
                        </div>
                      </td>
                      <td style={{ fontSize: '0.86rem' }}>{upg.ruleV110}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          {filteredUpgrades.length === 0 ? (
            <div className="card" style={{ textAlign: 'center', padding: '1.5rem' }}>
              <Swords size={20} color="var(--text-muted)" />
              <p style={{ marginTop: '0.4rem', marginBottom: 0 }}>
                No Streak upgrades matched your filters.
              </p>
            </div>
          ) : null}
        </section>

        <PagerNav currentPath="/animals" />
      </div>
    </div>
  );
}
