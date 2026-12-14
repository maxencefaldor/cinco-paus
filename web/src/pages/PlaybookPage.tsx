import { useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { CheckCircle2, Crown, Lightbulb, ShieldAlert, Sparkles, XCircle } from 'lucide-react';
import { EXPERT_TIPS, WEIRD_SITUATIONS } from '../content';
import { cincoData } from '../hooks/useWikiData';
import type { ExpertTip, WeirdSituation } from '../types/content';
import { PagerNav } from '../components/Layout';
import { RichText } from '../components/RichText';

type PlaybookTab = 'tips' | 'myths' | 'weird';

const TIP_PHASES: ExpertTip['phase'][] = [
  'Opening & Scouting',
  'Combat & Parity',
  'Economy & Caps',
  'Artifacts & Synergies',
  '50-Game Streak',
];

const WEIRD_CATEGORIES: WeirdSituation['category'][] = [
  'Beam & Cast',
  'AI & Combat',
  'Artifacts & Upgrades',
  'Economy & Caps',
  'Procedural & RNG',
];

export function PlaybookPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const tabParam = searchParams.get('tab');
  const activeTab: PlaybookTab =
    tabParam === 'myths' || tabParam === 'weird' ? tabParam : 'tips';

  const [query, setQuery] = useState('');
  const [tipPhase, setTipPhase] = useState<string>('all');
  const [weirdCategory, setWeirdCategory] = useState<string>('all');

  const setTab = (tab: PlaybookTab) => {
    setSearchParams({ tab });
    setQuery('');
  };

  const filteredTips = useMemo(() => {
    const q = query.trim().toLowerCase();
    return EXPERT_TIPS.filter((tip) => {
      if (tipPhase !== 'all' && tip.phase !== tipPhase) return false;
      if (!q) return true;
      return `${tip.title} ${tip.phase} ${tip.rule} ${tip.rationale} ${tip.status}`
        .toLowerCase()
        .includes(q);
    });
  }, [query, tipPhase]);

  const filteredMyths = useMemo(() => {
    const q = query.trim().toLowerCase();
    return cincoData.myths.filter((m) => {
      if (!q) return true;
      return `${m.id} ${m.topic} ${m.claim} ${m.v110Truth} ${(m.traceIds ?? []).join(' ')}`
        .toLowerCase()
        .includes(q);
    });
  }, [query]);

  const filteredWeird = useMemo(() => {
    const q = query.trim().toLowerCase();
    return WEIRD_SITUATIONS.filter((w) => {
      if (weirdCategory !== 'all' && w.category !== weirdCategory) return false;
      if (!q) return true;
      return `${w.title} ${w.category} ${w.setup} ${w.outcome} ${w.engineReason} ${w.tacticalTakeaway} ${w.traceIds.join(' ')}`
        .toLowerCase()
        .includes(q);
    });
  }, [query, weirdCategory]);

  return (
    <div className="page-frame wide">
      <div className="page-content">
        <header className="page-header">
          <div className="page-eyebrow">Mastery · Expert Playbook &amp; Oracle Corrections</div>
          <h1>Expert Playbook, 25 Debunked Myths &amp; Weird Situations</h1>
          <p className="page-subtitle">
            Distilled v1.10 mastery rules by game phase, side-by-side corrections to widespread community guide errors backed by live trace IDs, and our field guide to surprising engine corner cases.
          </p>
        </header>

        {/* Top Tab Bar */}
        <div className="toolbar" style={{ marginBottom: '1.1rem' }}>
          <div className="segmented" role="tablist" aria-label="Playbook sections">
            <button
              type="button"
              role="tab"
              aria-selected={activeTab === 'tips'}
              className={`seg-btn ${activeTab === 'tips' ? 'active' : ''}`}
              onClick={() => setTab('tips')}
            >
              Expert Tips ({EXPERT_TIPS.length})
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={activeTab === 'myths'}
              className={`seg-btn ${activeTab === 'myths' ? 'active' : ''}`}
              onClick={() => setTab('myths')}
            >
              25 Debunked Myths ({cincoData.myths.length})
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={activeTab === 'weird'}
              className={`seg-btn ${activeTab === 'weird' ? 'active' : ''}`}
              onClick={() => setTab('weird')}
            >
              Weird Situations ({WEIRD_SITUATIONS.length})
            </button>
          </div>

          <input
            type="text"
            className="search-input"
            placeholder={
              activeTab === 'tips'
                ? 'Filter expert tips...'
                : activeTab === 'myths'
                  ? 'Search 25 myths or trace IDs (e.g. Savings, TrashRod, Golden)...'
                  : 'Search weird situations & anecdotes...'
            }
            value={query}
            onChange={(e) => setQuery(e.target.value)}
          />
        </div>

        {/* TAB 1: Expert Tips */}
        {activeTab === 'tips' ? (
          <section>
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.4rem', marginBottom: '1.1rem' }}>
              <button
                type="button"
                className={`btn btn-sm ${tipPhase === 'all' ? 'btn-accent' : ''}`}
                onClick={() => setTipPhase('all')}
              >
                All Phases ({EXPERT_TIPS.length})
              </button>
              {TIP_PHASES.map((phase) => (
                <button
                  key={phase}
                  type="button"
                  className={`btn btn-sm ${tipPhase === phase ? 'btn-accent' : ''}`}
                  onClick={() => setTipPhase(phase)}
                >
                  {phase}
                </button>
              ))}
            </div>

            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(340px, 1fr))', gap: '0.9rem' }}>
              {filteredTips.map((tip) => (
                <article key={tip.id} id={tip.id} className="card">
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '0.5rem', marginBottom: '0.5rem' }}>
                    <span className="badge badge-info">{tip.phase}</span>
                    <span
                      className={`badge ${
                        tip.status === 'Refined by Theorems' ? 'badge-purple' : 'badge-good'
                      }`}
                    >
                      {tip.status}
                    </span>
                  </div>
                  <h3 style={{ marginTop: 0, marginBottom: '0.45rem', display: 'flex', alignItems: 'center', gap: '0.4rem' }}>
                    <Lightbulb size={16} color="var(--accent)" style={{ flexShrink: 0 }} />
                    <span>{tip.title}</span>
                  </h3>
                  <p style={{ fontWeight: 600, fontSize: '0.9rem', marginBottom: '0.5rem' }}>
                    <RichText text={tip.rule} />
                  </p>
                  <p style={{ margin: 0, fontSize: '0.84rem', color: 'var(--text-secondary)' }}>
                    <RichText text={tip.rationale} />
                  </p>
                </article>
              ))}
            </div>
          </section>
        ) : null}

        {/* TAB 2: 25 Debunked Myths */}
        {activeTab === 'myths' ? (
          <section>
            <div style={{ display: 'flex', flexDirection: 'column', gap: '0.85rem' }}>
              {filteredMyths.map((myth) => (
                <article key={myth.id} id={`myth-${myth.id}`} className="myth-card">
                  <div
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      gap: '0.5rem',
                      padding: '0.55rem 1rem',
                      background: 'var(--bg-elevated)',
                      borderBottom: '1px solid var(--border-subtle)',
                    }}
                  >
                    <div style={{ display: 'flex', alignItems: 'center', gap: '0.55rem' }}>
                      <span className="mono" style={{ fontWeight: 700, fontSize: '0.82rem', color: 'var(--accent)' }}>
                        Myth #{String(myth.id).padStart(2, '0')}
                      </span>
                      <span className="badge badge-info">{myth.topic}</span>
                    </div>
                    <span className="badge badge-good">Verified v1.10 Oracle Truth</span>
                  </div>

                  <div className="myth-grid">
                    <div className="myth-col myth-col-claim">
                      <div style={{ display: 'flex', alignItems: 'center', gap: '0.4rem', fontSize: '0.75rem', fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.06em', color: 'var(--danger)', marginBottom: '0.4rem' }}>
                        <XCircle size={14} />
                        <span>Common Guide / Community Claim</span>
                      </div>
                      <p style={{ margin: 0, fontSize: '0.88rem' }}>
                        <RichText text={myth.claim} />
                      </p>
                    </div>

                    <div className="myth-col myth-col-truth">
                      <div style={{ display: 'flex', alignItems: 'center', gap: '0.4rem', fontSize: '0.75rem', fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.06em', color: 'var(--good)', marginBottom: '0.4rem' }}>
                        <CheckCircle2 size={14} />
                        <span>Oracle-Proven v1.10 Truth</span>
                      </div>
                      <p style={{ margin: 0, fontSize: '0.88rem' }}>
                        <RichText text={myth.v110Truth} />
                      </p>
                      {myth.traceIds && myth.traceIds.length > 0 ? (
                        <div className="trace-row">
                          {myth.traceIds.map((tid) => (
                            <span key={tid} className="trace-chip">
                              {tid}
                            </span>
                          ))}
                        </div>
                      ) : null}
                    </div>
                  </div>
                </article>
              ))}
            </div>
          </section>
        ) : null}

        {/* TAB 3: Field Guide to Weird Situations */}
        {activeTab === 'weird' ? (
          <section>
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.4rem', marginBottom: '1.1rem' }}>
              <button
                type="button"
                className={`btn btn-sm ${weirdCategory === 'all' ? 'btn-accent' : ''}`}
                onClick={() => setWeirdCategory('all')}
              >
                All Categories ({WEIRD_SITUATIONS.length})
              </button>
              {WEIRD_CATEGORIES.map((cat) => (
                <button
                  key={cat}
                  type="button"
                  className={`btn btn-sm ${weirdCategory === cat ? 'btn-accent' : ''}`}
                  onClick={() => setWeirdCategory(cat)}
                >
                  {cat}
                </button>
              ))}
            </div>

            <div style={{ display: 'flex', flexDirection: 'column', gap: '0.95rem' }}>
              {filteredWeird.map((ws) => (
                <article key={ws.id} id={ws.id} className="card">
                  <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: '0.5rem', marginBottom: '0.55rem' }}>
                    <h3 style={{ margin: 0, display: 'flex', alignItems: 'center', gap: '0.45rem' }}>
                      <Sparkles size={16} color="var(--accent)" />
                      <span>{ws.title}</span>
                    </h3>
                    <span className="badge badge-purple">{ws.category}</span>
                  </div>

                  <div
                    style={{
                      display: 'grid',
                      gridTemplateColumns: 'repeat(auto-fit, minmax(240px, 1fr))',
                      gap: '0.75rem',
                      marginBottom: '0.65rem',
                    }}
                  >
                    <div style={{ padding: '0.7rem 0.85rem', borderRadius: 'var(--radius-sm)', background: 'var(--bg-inset)' }}>
                      <div style={{ fontSize: '0.72rem', fontWeight: 700, textTransform: 'uppercase', color: 'var(--text-muted)', marginBottom: '0.25rem' }}>
                        Board Setup
                      </div>
                      <div style={{ fontSize: '0.85rem' }}>
                        <RichText text={ws.setup} />
                      </div>
                    </div>

                    <div style={{ padding: '0.7rem 0.85rem', borderRadius: 'var(--radius-sm)', background: 'var(--bg-inset)' }}>
                      <div style={{ fontSize: '0.72rem', fontWeight: 700, textTransform: 'uppercase', color: 'var(--accent)', marginBottom: '0.25rem' }}>
                        Actual v1.10 Outcome
                      </div>
                      <div style={{ fontSize: '0.85rem' }}>
                        <RichText text={ws.outcome} />
                      </div>
                    </div>
                  </div>

                  <p style={{ fontSize: '0.85rem', color: 'var(--text-secondary)', marginBottom: '0.5rem' }}>
                    <strong style={{ color: 'var(--text-primary)' }}>Engine Reason: </strong>
                    <RichText text={ws.engineReason} />
                  </p>
                  <p style={{ fontSize: '0.85rem', color: 'var(--good)', marginBottom: ws.traceIds.length > 0 ? '0.55rem' : 0 }}>
                    <strong>Tactical Takeaway: </strong>
                    <RichText text={ws.tacticalTakeaway} />
                  </p>

                  {ws.traceIds.length > 0 ? (
                    <div className="trace-row">
                      {ws.traceIds.map((tid) => (
                        <span key={tid} className="trace-chip">
                          oracle: {tid}
                        </span>
                      ))}
                    </div>
                  ) : null}
                </article>
              ))}
            </div>
          </section>
        ) : null}

        {(activeTab === 'tips' && filteredTips.length === 0) ||
        (activeTab === 'myths' && filteredMyths.length === 0) ||
        (activeTab === 'weird' && filteredWeird.length === 0) ? (
          <div className="card" style={{ textAlign: 'center', padding: '2rem', marginTop: '1rem' }}>
            {activeTab === 'myths' ? (
              <ShieldAlert size={22} color="var(--text-muted)" />
            ) : (
              <Crown size={22} color="var(--text-muted)" />
            )}
            <p style={{ marginTop: '0.5rem', marginBottom: 0 }}>
              No entries matched your filter.
            </p>
          </div>
        ) : null}

        <PagerNav currentPath="/playbook" />
      </div>
    </div>
  );
}
