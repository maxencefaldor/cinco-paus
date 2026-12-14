import { useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Search, X } from 'lucide-react';
import { cincoData, getAnimalSprite, getArtifactSprite, getEffectSprite, getItemSprite } from '../hooks/useWikiData';
import {
  EXPERT_TIPS,
  MECHANICS_CHAPTERS,
  ROOT_CHAPTER,
  THEOREMS_CHAPTER,
  WEIRD_SITUATIONS,
} from '../content';
import { Sprite } from './Sprite';

interface SearchEntry {
  key: string;
  kind:
    | 'Effect'
    | 'Artifact'
    | 'Upgrade'
    | 'Animal'
    | 'Streak'
    | 'Item'
    | 'Chapter'
    | 'Theorem'
    | 'Myth'
    | 'Tip'
    | 'Weird';
  title: string;
  subtitle: string;
  searchText: string;
  to: string;
  sprite?: string;
}

function stripMarkdown(s: string): string {
  return s
    .replace(/`([^`]+)`/g, '$1')
    .replace(/\*\*\*([^*]+)\*\*\*/g, '$1')
    .replace(/\*\*([^*]+)\*\*/g, '$1')
    .replace(/\*([^*]+)\*/g, '$1')
    .replace(/\$([^$]+)\$/g, '$1');
}

interface SearchModalProps {
  open: boolean;
  onClose: () => void;
}

export function SearchModal({ open, onClose }: SearchModalProps) {
  const navigate = useNavigate();
  const inputRef = useRef<HTMLInputElement | null>(null);
  const [query, setQuery] = useState('');
  const [selectedIdx, setSelectedIdx] = useState(0);

  const index = useMemo<SearchEntry[]>(() => {
    const entries: SearchEntry[] = [];

    // 50 Effects
    for (const eff of cincoData.effects) {
      entries.push({
        key: `eff-${eff.id}`,
        kind: 'Effect',
        title: `#${String(eff.id).padStart(2, '0')} ${eff.nameEn} (${eff.namePt})`,
        subtitle: eff.ruleV110,
        searchText: `${eff.id} ${eff.nameEn} ${eff.namePt} ${eff.textPt} ${eff.textEn} ${eff.ruleV110} ${eff.category}`.toLowerCase(),
        to: `/effects?id=${eff.id}`,
        sprite: getEffectSprite(eff.id),
      });
    }

    // 10 Artifacts + 80 Upgrades
    for (const art of cincoData.artifacts) {
      entries.push({
        key: `art-${art.id}`,
        kind: 'Artifact',
        title: `#${art.id} ${art.nameEn} (${art.namePt})`,
        subtitle: art.baseRuleV110,
        searchText: `${art.id} ${art.nameEn} ${art.namePt} ${art.textPt} ${art.textEn} ${art.baseRuleV110}`.toLowerCase(),
        to: `/artifacts?id=${art.id}`,
        sprite: getArtifactSprite(art.id),
      });
      for (const upg of art.upgrades ?? []) {
        entries.push({
          key: `upg-${upg.id}`,
          kind: 'Upgrade',
          title: `+${upg.id} ${upg.nameEn} (${upg.namePt}) · ${art.nameEn}`,
          subtitle: upg.ruleV110,
          searchText: `${upg.id} +${upg.id} ${upg.nameEn} ${upg.namePt} ${upg.textPt} ${upg.textEn} ${upg.ruleV110} ${art.nameEn} ${art.namePt}`.toLowerCase(),
          to: `/artifacts?id=${art.id}&upgrade=${upg.id}`,
          sprite: getArtifactSprite(art.id),
        });
      }
    }

    // 5 Animals
    for (const animal of cincoData.animals) {
      entries.push({
        key: `animal-${animal.id}`,
        kind: 'Animal',
        title: `${animal.nameEn} (${animal.namePt}) — ${animal.maxHp} HP`,
        subtitle: animal.behaviorV110,
        searchText: `${animal.id} ${animal.nameEn} ${animal.namePt} ${animal.textPt} ${animal.textEn} ${animal.behaviorV110}`.toLowerCase(),
        to: `/animals#animal-${animal.id}`,
        sprite: getAnimalSprite(animal.id),
      });
    }

    // 20 Streak Animal Upgrades
    for (const su of cincoData.animalUpgrades) {
      entries.push({
        key: `streak-${su.id}`,
        kind: 'Streak',
        title: `Streak #${su.id} ${su.textEn} (${su.textPt})`,
        subtitle: su.ruleV110,
        searchText: `${su.id} ${su.category} ${su.textEn} ${su.textPt} ${su.ruleV110} ${su.threatLevel}`.toLowerCase(),
        to: `/animals#streak-${su.id}`,
      });
    }

    // 5 Items
    for (const item of cincoData.items) {
      entries.push({
        key: `item-${item.id}`,
        kind: 'Item',
        title: `${item.nameEn} (${item.namePt})`,
        subtitle: item.ruleV110,
        searchText: `${item.id} ${item.nameEn} ${item.namePt} ${item.ruleV110}`.toLowerCase(),
        to: `/items#item-${item.id}`,
        sprite: getItemSprite(item.id),
      });
    }

    // Root + 7 Mechanics Chapters
    for (const sec of ROOT_CHAPTER.sections) {
      entries.push({
        key: `root-${sec.id}`,
        kind: 'Chapter',
        title: `${ROOT_CHAPTER.title} — ${sec.heading}`,
        subtitle: ROOT_CHAPTER.subtitle,
        searchText: `${ROOT_CHAPTER.title} ${sec.heading} ${ROOT_CHAPTER.summary}`.toLowerCase(),
        to: `/#${sec.id}`,
      });
    }

    for (const ch of MECHANICS_CHAPTERS) {
      entries.push({
        key: `ch-${ch.slug}`,
        kind: 'Chapter',
        title: ch.title,
        subtitle: ch.subtitle,
        searchText: `${ch.title} ${ch.subtitle} ${ch.summary} ${ch.sections.map((s) => s.heading).join(' ')}`.toLowerCase(),
        to: `/mechanics/${ch.slug}`,
      });
      for (const sec of ch.sections) {
        entries.push({
          key: `ch-${ch.slug}-${sec.id}`,
          kind: 'Chapter',
          title: `${ch.title} › ${sec.heading}`,
          subtitle: ch.subtitle,
          searchText: `${ch.title} ${sec.heading} ${ch.summary}`.toLowerCase(),
          to: `/mechanics/${ch.slug}#${sec.id}`,
        });
      }
    }

    // Theorems sections
    for (const sec of THEOREMS_CHAPTER.sections) {
      entries.push({
        key: `thm-${sec.id}`,
        kind: 'Theorem',
        title: sec.heading,
        subtitle: THEOREMS_CHAPTER.title,
        searchText: `${THEOREMS_CHAPTER.title} ${sec.heading} ${THEOREMS_CHAPTER.summary}`.toLowerCase(),
        to: `/theorems#${sec.id}`,
      });
    }

    // 25 Myths
    for (const myth of cincoData.myths) {
      entries.push({
        key: `myth-${myth.id}`,
        kind: 'Myth',
        title: `Myth #${myth.id}: ${stripMarkdown(myth.claim)}`,
        subtitle: stripMarkdown(myth.v110Truth),
        searchText: `myth ${myth.id} ${myth.topic} ${myth.claim} ${myth.v110Truth} ${(myth.traceIds ?? []).join(' ')}`.toLowerCase(),
        to: `/playbook?tab=myths#myth-${myth.id}`,
      });
    }

    // Expert Tips
    for (const tip of EXPERT_TIPS) {
      entries.push({
        key: `tip-${tip.id}`,
        kind: 'Tip',
        title: `${tip.title} [${tip.phase}]`,
        subtitle: stripMarkdown(tip.rule),
        searchText: `${tip.title} ${tip.phase} ${tip.rule} ${tip.rationale}`.toLowerCase(),
        to: `/playbook?tab=tips#${tip.id}`,
      });
    }

    // Weird Situations
    for (const ws of WEIRD_SITUATIONS) {
      entries.push({
        key: `weird-${ws.id}`,
        kind: 'Weird',
        title: `${ws.title} [${ws.category}]`,
        subtitle: stripMarkdown(ws.outcome),
        searchText: `${ws.title} ${ws.category} ${ws.setup} ${ws.outcome} ${ws.engineReason} ${ws.tacticalTakeaway}`.toLowerCase(),
        to: `/playbook?tab=weird#${ws.id}`,
      });
    }

    return entries;
  }, []);

  const results = useMemo(() => {
    const tokens = query
      .trim()
      .toLowerCase()
      .split(/\s+/)
      .filter(Boolean);
    if (tokens.length === 0) {
      return index.slice(0, 14);
    }
    const scored: { entry: SearchEntry; score: number }[] = [];
    for (const entry of index) {
      let matched = true;
      let score = 0;
      const titleLow = entry.title.toLowerCase();
      for (const tok of tokens) {
        if (!entry.searchText.includes(tok)) {
          matched = false;
          break;
        }
        if (titleLow.includes(tok)) score += 6;
        if (titleLow.startsWith(tok)) score += 4;
        score += 1;
      }
      if (matched) scored.push({ entry, score });
    }
    scored.sort((a, b) => b.score - a.score);
    return scored.slice(0, 30).map((s) => s.entry);
  }, [index, query]);

  useEffect(() => {
    setSelectedIdx(0);
  }, [query, open]);

  useEffect(() => {
    if (open) {
      window.setTimeout(() => inputRef.current?.focus(), 20);
    } else {
      setQuery('');
    }
  }, [open]);

  if (!open) return null;

  const choose = (entry: SearchEntry) => {
    onClose();
    navigate(entry.to);
  };

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Escape') {
      e.preventDefault();
      onClose();
    } else if (e.key === 'ArrowDown') {
      e.preventDefault();
      setSelectedIdx((prev) => Math.min(prev + 1, Math.max(0, results.length - 1)));
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setSelectedIdx((prev) => Math.max(prev - 1, 0));
    } else if (e.key === 'Enter' && results[selectedIdx]) {
      e.preventDefault();
      choose(results[selectedIdx]);
    }
  };

  return (
    <div
      className="modal-backdrop"
      role="dialog"
      aria-modal="true"
      aria-label="Global Wiki Search"
      onClick={onClose}
    >
      <div className="modal-panel" onClick={(e) => e.stopPropagation()} onKeyDown={handleKeyDown}>
        <div className="modal-search-bar">
          <Search size={18} color="var(--accent)" />
          <input
            ref={inputRef}
            type="text"
            className="modal-search-input"
            placeholder="Search 50 effects (PT/EN), 80 upgrades, 20 streak traits, theorems, myths..."
            value={query}
            onChange={(e) => setQuery(e.target.value)}
          />
          <button type="button" className="icon-btn" onClick={onClose} aria-label="Close search">
            <X size={16} />
          </button>
        </div>

        <div className="modal-results">
          {results.length === 0 ? (
            <div style={{ padding: '2rem 1rem', textAlign: 'center', color: 'var(--text-secondary)' }}>
              No matches for <code>{query}</code>. Try a Portuguese name (e.g. <code>Poupança</code>), an ID (<code>+77</code>, <code>39</code>), or a theorem keyword.
            </div>
          ) : (
            results.map((item, idx) => (
              <button
                key={item.key}
                type="button"
                className={`search-result-item ${idx === selectedIdx ? 'active' : ''}`}
                onMouseEnter={() => setSelectedIdx(idx)}
                onClick={() => choose(item)}
              >
                <div style={{ display: 'flex', alignItems: 'center', gap: '0.65rem', minWidth: 0 }}>
                  {item.sprite ? (
                    <Sprite src={item.sprite} alt={item.title} size={24} />
                  ) : null}
                  <div style={{ minWidth: 0 }}>
                    <div
                      style={{
                        fontWeight: 600,
                        fontSize: '0.88rem',
                        color: 'var(--text-primary)',
                        whiteSpace: 'nowrap',
                        overflow: 'hidden',
                        textOverflow: 'ellipsis',
                      }}
                    >
                      {item.title}
                    </div>
                    <div
                      style={{
                        fontSize: '0.77rem',
                        color: 'var(--text-secondary)',
                        whiteSpace: 'nowrap',
                        overflow: 'hidden',
                        textOverflow: 'ellipsis',
                        maxWidth: '470px',
                      }}
                    >
                      {item.subtitle}
                    </div>
                  </div>
                </div>
                <span className="badge">{item.kind}</span>
              </button>
            ))
          )}
        </div>

        <div
          style={{
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            padding: '0.55rem 0.9rem',
            borderTop: '1px solid var(--border-subtle)',
            fontSize: '0.73rem',
            color: 'var(--text-muted)',
            background: 'var(--bg-inset)',
          }}
        >
          <span>{index.length} indexed entries across v1.10 encyclopedia</span>
          <span>↑↓ navigate · ↵ jump · esc close</span>
        </div>
      </div>
    </div>
  );
}
