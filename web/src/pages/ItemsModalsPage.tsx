import { DoorOpen, Gem, KeyRound } from 'lucide-react';
import { cincoData, getItemSprite, spriteMap } from '../hooks/useWikiData';
import { PagerNav } from '../components/Layout';
import { SoundButton } from '../components/SoundButton';
import { Sprite } from '../components/Sprite';
import { ChestCardCounter } from '../components/widgets/ChestCardCounter';

export function ItemsModalsPage() {
  return (
    <div className="page-frame wide">
      <div className="page-content">
        <header className="page-header">
          <div className="page-eyebrow">Leaves · Economy, Secret Room &amp; Progression Modals</div>
          <h1>Items (0..=4), 5-Key Secret Room &amp; 5-Gem Modals</h1>
          <p className="page-subtitle">
            Every floor Item, the exact Treasure subset distinction, the deterministic 5-Zone locked deck baseline, the 5-Key Secret Room reward tree, and the exact 3-Stage 5-Gem modal progression.
          </p>
        </header>

        {/* All 5 Floor Items */}
        <section style={{ marginBottom: '2.25rem' }}>
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '0.75rem' }}>
            <h2 style={{ margin: 0, borderBottom: 'none', paddingBottom: 0 }}>All 5 Floor Items (0..=4)</h2>
            <SoundButton soundKey="treasure" label="Pickup SFX" />
          </div>

          <div
            style={{
              display: 'grid',
              gridTemplateColumns: 'repeat(auto-fit, minmax(230px, 1fr))',
              gap: '0.85rem',
            }}
          >
            {cincoData.items.map((item) => {
              const isTreasure = item.id > 0;
              const score = item.score;
              return (
                <div key={item.id} id={`item-${item.id}`} className="card">
                  <div style={{ display: 'flex', alignItems: 'center', gap: '0.65rem', marginBottom: '0.55rem' }}>
                    <Sprite
                      src={getItemSprite(item.id)}
                      alt={item.nameEn}
                      size={36}
                      fallbackText={String(item.id)}
                    />
                    <div>
                      <div style={{ fontWeight: 700, fontSize: '0.98rem' }}>
                        <span className="mono" style={{ color: 'var(--accent)', marginRight: '0.3rem' }}>
                          #{item.id}
                        </span>
                        {item.nameEn}
                      </div>
                      <div style={{ fontSize: '0.76rem', color: 'var(--text-secondary)' }}>
                        {item.namePt}
                      </div>
                    </div>
                  </div>

                  <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.35rem', marginBottom: '0.55rem' }}>
                    <span className={`badge ${isTreasure ? 'badge-accent' : 'badge-purple'}`}>
                      {isTreasure ? 'Treasure (extra_deck)' : 'Non-Treasure Key'}
                    </span>
                    <span className="badge badge-good">+{score} pt{score > 1 ? 's' : ''}</span>
                    {item.id === 1 ? (
                      <span className="badge badge-info">Stage 3: 2.00 pts</span>
                    ) : null}
                  </div>

                  <p style={{ margin: 0, fontSize: '0.84rem', color: 'var(--text-secondary)', lineHeight: 1.5 }}>
                    {item.ruleV110}
                  </p>
                </div>
              );
            })}
          </div>

          <div className="callout callout-tip" style={{ marginTop: '1rem' }}>
            <div className="callout-head">
              <KeyRound size={15} color="var(--good)" />
              <span>Deterministic Locked Zone Deck Baseline (14–15 Guaranteed Points / Game)</span>
            </div>
            <div className="callout-body">
              <p>
                Every 5-Zone Game deals its 5 locked room Treasures without replacement from{' '}
                <code>[Gem, Potion, Book, Book, Chest]</code> (exactly <strong>9 pts</strong>) plus 5 room{' '}
                <code>Key</code>s (<strong>5 pts</strong>) = <strong>14 guaranteed base pts/Game</strong> (or{' '}
                <strong>15 pts</strong> at Stage 3 counting the 1 locked Gem’s +1 amortized Chest point).
              </p>
            </div>
          </div>
        </section>

        {/* 5-Key Secret Room */}
        <section style={{ marginBottom: '2.25rem' }}>
          <h2>5-Key Secret Room (Sala Secreta)</h2>
          <div className="card">
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: '0.75rem', marginBottom: '0.9rem' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.65rem' }}>
                <Sprite src={spriteMap.ui?.secretDoor} alt="Secret Door" size={34} fallbackText="SR" />
                <div>
                  <strong style={{ fontSize: '1.02rem' }}>Unlock Condition: Store 5 Keys (5 / 5)</strong>
                  <div style={{ fontSize: '0.82rem', color: 'var(--text-secondary)' }}>
                    Spawns a purple <code>SecretDoor</code> on the outer wall; entering resets the Zone 10-Treasure cap to 0 and spawns a dense 10.52-wall room with 2.5 fleeing Ghosts, 1 Frog, and 1 Rooster.
                  </div>
                </div>
              </div>
              <SoundButton soundKey="secret" label="Secret SFX" />
            </div>

            <div
              style={{
                display: 'grid',
                gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))',
                gap: '0.75rem',
              }}
            >
              <div style={{ padding: '0.8rem 0.9rem', borderRadius: 'var(--radius-sm)', background: 'var(--bg-inset)', border: '1px solid var(--border-subtle)' }}>
                <div className="badge badge-info" style={{ marginBottom: '0.45rem' }}>
                  0 Artifacts Owned
                </div>
                <p style={{ margin: 0, fontSize: '0.84rem', color: 'var(--text-secondary)' }}>
                  Presents a choice between <strong>2 new unowned Artifacts</strong> (no upgrade option yet). Selected Artifact enters your active tray.
                </p>
              </div>

              <div style={{ padding: '0.8rem 0.9rem', borderRadius: 'var(--radius-sm)', background: 'var(--bg-inset)', border: '1px solid var(--border-subtle)' }}>
                <div className="badge badge-warn" style={{ marginBottom: '0.45rem' }}>
                  1 Artifact Owned
                </div>
                <p style={{ margin: 0, fontSize: '0.84rem', color: 'var(--text-secondary)' }}>
                  Offers a direct choice between <strong>upgrading your owned Artifact</strong> (if &lt; 4 upgrades) or claiming a <strong>new Artifact</strong>.
                </p>
              </div>

              <div style={{ padding: '0.8rem 0.9rem', borderRadius: 'var(--radius-sm)', background: 'var(--bg-inset)', border: '1px solid var(--border-subtle)' }}>
                <div className="badge badge-accent" style={{ marginBottom: '0.45rem' }}>
                  2+ Artifacts Owned
                </div>
                <p style={{ margin: 0, fontSize: '0.84rem', color: 'var(--text-secondary)' }}>
                  Offers upgrades across your unmaxed owned Artifacts (up to 4 upgrades per Artifact) or new Artifacts if below the 5-Artifact cap; once 5/5 maxed (20/20 upgrades), converts into high-value bonus rewards.
                </p>
              </div>
            </div>
          </div>
        </section>

        {/* Exact 3-Stage 5-Gem Progression Modal */}
        <section style={{ marginBottom: '2.25rem' }}>
          <h2>Exact 3-Stage 5-Gem Progression Modals</h2>
          <div
            style={{
              display: 'grid',
              gridTemplateColumns: 'repeat(auto-fit, minmax(250px, 1fr))',
              gap: '0.85rem',
            }}
          >
            <div className="card">
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.45rem', marginBottom: '0.5rem' }}>
                <Gem size={16} color="var(--info)" />
                <strong>Stage 1 · Fewer than 5 Artifacts</strong>
              </div>
              <p style={{ fontSize: '0.85rem', color: 'var(--text-secondary)', marginBottom: '0.55rem' }}>
                Spending 5 Gems opens a <strong>2-Artifact offer</strong>. Your chosen Artifact inserts uniformly into <code>active[1..=len]</code>—<strong>never evicting</strong> your front <code>active[0]</code> Artifact!
              </p>
              <span className="trace-chip">oracle: c3a_5gem_2owned_insert_active</span>
            </div>

            <div className="card">
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.45rem', marginBottom: '0.5rem' }}>
                <Gem size={16} color="var(--purple)" />
                <strong>Stage 2 · 5 Artifacts, Unmaxed (&lt; 20 Upgrades)</strong>
              </div>
              <p style={{ fontSize: '0.85rem', color: 'var(--text-secondary)', marginBottom: '0.55rem' }}>
                Spending 5 Gems automatically switches to an <strong>Artifact Upgrade modal</strong>, offering upgrades for your owned Artifacts that have fewer than 4 upgrades installed.
              </p>
              <span className="trace-chip">oracle: c3b_5gem_5owned_unmaxed_upgrade</span>
            </div>

            <div className="card" style={{ borderColor: 'var(--accent-border)' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.45rem', marginBottom: '0.5rem' }}>
                <DoorOpen size={16} color="var(--accent)" />
                <strong>Stage 3 · 5 Maxed Artifacts (20 / 20)</strong>
              </div>
              <p style={{ fontSize: '0.85rem', color: 'var(--text-secondary)', marginBottom: '0.55rem' }}>
                Opens <em>Escolha tesouro</em> (<code>[25, -1, -1, 0]</code>): Option 0 = Potion, Option 1 = Book, Option 2 = <strong>O Cofre (+5 Score!)</strong> — NOT 2 Gems! Sets the exact asymptotic Gem floor at <strong>2.00 pts/Gem</strong>.
              </p>
              <span className="trace-chip">oracle: c3c_5gem_5maxed_opt2</span>
            </div>
          </div>
        </section>

        {/* Interactive Chest Card Counter */}
        <section>
          <h2>Interactive extra_deck Card Counter &amp; 10-Cap Tracker</h2>
          <ChestCardCounter />
        </section>

        <PagerNav currentPath="/items" />
      </div>
    </div>
  );
}
