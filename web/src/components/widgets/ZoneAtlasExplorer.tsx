import { useState } from 'react';
import { AlertTriangle, Map, Palette } from 'lucide-react';
import { cincoData, getAnimalById, getAnimalSprite, getZoneFloorTile } from '../../hooks/useWikiData';
import { useZoneTheme } from '../../hooks/useZoneTheme';
import type { ZoneAtlasRow, ZoneThemeId } from '../../types/wiki';
import { Sprite } from '../Sprite';

function WaveStrip({ animalIds }: { animalIds: number[] }) {
  return (
    <div style={{ display: 'inline-flex', alignItems: 'center', gap: '4px' }}>
      {animalIds.map((id, idx) => {
        const animal = getAnimalById(id);
        const name = animal?.nameEn ?? `Animal ${id}`;
        return (
          <Sprite
            key={`${id}-${idx}`}
            src={getAnimalSprite(id)}
            alt={name}
            size={22}
            fallbackText={name.slice(0, 1)}
            title={name}
          />
        );
      })}
    </div>
  );
}

function toZoneThemeId(row: ZoneAtlasRow): ZoneThemeId {
  if (row.zone === 'secret' || row.zone === 6 || row.id === 'secret') return 'secret';
  const s = String(row.zone);
  if (s === '1' || s === '2' || s === '3' || s === '4' || s === '5') return s;
  return '1';
}

export function ZoneAtlasExplorer() {
  const zones = cincoData.theoremsData.zoneAtlas;
  const [selectedIdx, setSelectedIdx] = useState<number>(3); // Default to Zone 4 Collapse Paradox
  const { setZone } = useZoneTheme();

  const current = zones[selectedIdx] ?? zones[0];
  if (!current) return null;

  const themeId = toZoneThemeId(current);
  const hiddenDropPct =
    current.meanNichesPre > 0
      ? ((current.meanNichesPost - current.meanNichesPre) / current.meanNichesPre) * 100
      : 0;

  return (
    <div className="widget-box">
      <div className="widget-head">
        <div>
          <div className="widget-title">
            <Map size={17} color="var(--accent)" />
            <span>Procedural Zone 1–5 &amp; Secret Room Atlas (N = 60,000 Zones)</span>
          </div>
          <div className="widget-sub">
            Compare wall topology, 24-action Frog tour deadlines, economy geometry (ThePillar / HiddenTreasure), and exact 50/50 combat waves.
          </div>
        </div>

        <button
          type="button"
          className="btn btn-sm btn-accent"
          onClick={() => setZone(themeId)}
          title="Apply this Zone's authentic color palette to the wiki"
        >
          <Palette size={13} />
          <span>Preview {current.label} Theme</span>
        </button>
      </div>

      <div className="widget-body">
        {/* Zone Selector Strip */}
        <div
          style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fit, minmax(125px, 1fr))',
            gap: '0.55rem',
            marginBottom: '1.1rem',
          }}
        >
          {zones.map((z, idx) => {
            const zTheme = toZoneThemeId(z);
            const tile = getZoneFloorTile(zTheme);
            const active = idx === selectedIdx;
            return (
              <button
                key={z.zone}
                type="button"
                onClick={() => setSelectedIdx(idx)}
                style={{
                  padding: '0.65rem 0.75rem',
                  borderRadius: 'var(--radius-sm)',
                  border: `1px solid ${active ? 'var(--accent)' : 'var(--border-subtle)'}`,
                  background: active ? 'var(--accent-soft)' : 'var(--bg-inset)',
                  textAlign: 'left',
                }}
              >
                <div style={{ display: 'flex', alignItems: 'center', gap: '0.45rem', marginBottom: '0.25rem' }}>
                  <Sprite src={tile} alt={z.label} size={20} fallbackText={zTheme.toUpperCase()} />
                  <strong style={{ fontSize: '0.84rem', color: active ? 'var(--accent)' : 'var(--text-primary)' }}>
                    {z.label}
                  </strong>
                </div>
                <div className="mono" style={{ fontSize: '0.73rem', color: 'var(--text-secondary)' }}>
                  T* = {z.meanTour.toFixed(2)} · {z.pctOver24.toFixed(1)}% &gt;24
                </div>
              </button>
            );
          })}
        </div>

        {/* Selected Zone Detail Dashboard */}
        <div
          style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))',
            gap: '0.85rem',
          }}
        >
          {/* Topology & Walls */}
          <div className="card" style={{ background: 'var(--bg-inset)' }}>
            <div style={{ fontSize: '0.73rem', textTransform: 'uppercase', letterSpacing: '0.07em', color: 'var(--text-muted)', marginBottom: '0.5rem' }}>
              Wall &amp; Lock Geometry
            </div>
            <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.85rem', marginBottom: '0.35rem' }}>
              <span>Init (H, V) thresholds</span>
              <code className="mono">
                ({current.hThresh.toFixed(3)}, {current.vThresh.toFixed(3)})
              </code>
            </div>
            <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.85rem', marginBottom: '0.35rem' }}>
              <span>Mean inner walls</span>
              <strong className="mono">{current.meanWalls.toFixed(2)}</strong>
            </div>
            <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.85rem', marginBottom: '0.35rem' }}>
              <span>Mean purple Locks</span>
              <strong className="mono" style={{ color: current.meanLocks > 3 ? 'var(--purple)' : undefined }}>
                {current.meanLocks.toFixed(2)}
              </strong>
            </div>
            <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.85rem' }}>
              <span>Tours &gt; 18 actions</span>
              <span className="mono">{current.pctOver18.toFixed(1)}%</span>
            </div>
          </div>

          {/* 24-Action Frog Deadline */}
          <div className="card" style={{ background: 'var(--bg-inset)' }}>
            <div style={{ fontSize: '0.73rem', textTransform: 'uppercase', letterSpacing: '0.07em', color: 'var(--text-muted)', marginBottom: '0.5rem' }}>
              Optimal Loot Tour vs. Frog Clock (24)
            </div>
            <div style={{ display: 'flex', alignItems: 'baseline', justifyContent: 'space-between', marginBottom: '0.35rem' }}>
              <span className="mono" style={{ fontSize: '1.3rem', fontWeight: 800, color: 'var(--accent)' }}>
                {current.meanTour.toFixed(2)} acts
              </span>
              <span className={`badge ${current.pctOver24 >= 9 ? 'badge-danger' : current.pctOver24 >= 5 ? 'badge-warn' : 'badge-good'}`}>
                {current.pctOver24.toFixed(2)}% &gt; 24
              </span>
            </div>
            <div className="progress-track" style={{ marginBottom: '0.5rem' }}>
              <div
                className="progress-fill"
                style={{
                  width: `${Math.min(100, (current.meanTour / 24) * 100)}%`,
                  background: current.pctOver24 >= 9 ? 'var(--danger)' : 'var(--accent)',
                }}
              />
            </div>
            <div style={{ fontSize: '0.8rem', color: 'var(--text-secondary)' }}>
              Mean safety margin: <strong className="mono">+{current.frogMargin.toFixed(2)}</strong> actions before first reinforcement Frog.
            </div>
          </div>

          {/* Economy Geometry */}
          <div className="card" style={{ background: 'var(--bg-inset)' }}>
            <div style={{ fontSize: '0.73rem', textTransform: 'uppercase', letterSpacing: '0.07em', color: 'var(--text-muted)', marginBottom: '0.5rem' }}>
              Economy &amp; Effect Geometry
            </div>
            <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.84rem', marginBottom: '0.35rem' }}>
              <span>ThePillar (38) ≥ 1</span>
              <strong className="mono" style={{ color: current.pctPillar >= 80 ? 'var(--good)' : undefined }}>
                {current.pctPillar.toFixed(1)}%
              </strong>
            </div>
            <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.84rem', marginBottom: '0.35rem' }}>
              <span>3-Wall Niches (Pre-Key)</span>
              <strong className="mono">{current.meanNichesPre.toFixed(2)}</strong>
            </div>
            <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.84rem', marginBottom: '0.35rem' }}>
              <span>3-Wall Niches (Post-Key)</span>
              <strong className="mono">
                {current.meanNichesPost.toFixed(2)}
                {Math.abs(hiddenDropPct) > 20 ? (
                  <span style={{ color: 'var(--purple)', marginLeft: '0.3rem' }}>
                    ({hiddenDropPct.toFixed(0)}%)
                  </span>
                ) : null}
              </strong>
            </div>
            <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.84rem' }}>
              <span>Thorns (0-wall tiles)</span>
              <span className="mono">{current.thornsTiles.toFixed(2)}</span>
            </div>
          </div>

          {/* Combat Spawn Waves */}
          <div className="card" style={{ background: 'var(--bg-inset)' }}>
            <div style={{ fontSize: '0.73rem', textTransform: 'uppercase', letterSpacing: '0.07em', color: 'var(--text-muted)', marginBottom: '0.5rem' }}>
              50% / 50% Spawn Waves
            </div>
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '0.45rem' }}>
              <span className="mono" style={{ fontSize: '0.78rem', color: 'var(--text-secondary)' }}>
                Wave A ({current.waveA})
              </span>
              <WaveStrip animalIds={current.waveAAnimals} />
            </div>
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '0.45rem' }}>
              <span className="mono" style={{ fontSize: '0.78rem', color: 'var(--text-secondary)' }}>
                Wave B ({current.waveB})
              </span>
              <WaveStrip animalIds={current.waveBAnimals} />
            </div>
            <div style={{ fontSize: '0.8rem', color: 'var(--text-secondary)' }}>
              Mean wave HP: <strong className="mono">{current.meanWaveHp.toFixed(1)}</strong> · Roosters:{' '}
              <strong className="mono">{current.meanRoosters.toFixed(2)}</strong>
            </div>
          </div>
        </div>

        {/* Zone Tactical Note */}
        <div
          className={`callout ${
            themeId === '4' ? 'callout-theorem' : themeId === '2' || themeId === 'secret' ? 'callout-warning' : 'callout-tip'
          }`}
          style={{ marginBottom: 0, marginTop: '1rem' }}
        >
          <div className="callout-head">
            <AlertTriangle size={15} color={themeId === '2' || themeId === 'secret' ? 'var(--danger)' : 'var(--accent)'} />
            <span>
              {themeId === '4'
                ? 'The Zone 4 Collapse Paradox'
                : `${current.label} Tactical Summary`}
            </span>
          </div>
          <div className="callout-body">
            <p>{current.note}</p>
          </div>
        </div>
      </div>
    </div>
  );
}
