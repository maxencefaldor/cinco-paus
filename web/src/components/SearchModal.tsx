import { useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Search, X } from 'lucide-react';
import { CHAPTERS } from '../data/chapters';
import { EFFECTS } from '../data/effects';
import { ARTIFACTS } from '../data/artifacts';
import { CREATURES, STREAK_UPGRADES } from '../data/creatures';
import { ITEMS, MODALS } from '../data/items';
import { MYTHS, WEIRD_SITUATIONS } from '../data/fieldGuide';
import { PLAYBOOK_TACTICS } from '../data/playbook';
import { THEOREMS } from '../data/theorems';
import { RichText } from './RichText';
import {
  Sprite,
  getAnimalUpgradeSprite,
  getArtifactSprite,
  getCreatureSprite,
  getEffectSprite,
  getItemSprite,
} from './Sprite';

interface SearchRecord {
  readonly key: string;
  readonly group: string;
  readonly title: string;
  readonly subtitle: string;
  readonly href: string;
  readonly sprite?: string;
  readonly searchBlob: string;
}

interface SearchModalProps {
  readonly open: boolean;
  readonly onClose: () => void;
}

export function SearchModal({ open, onClose }: SearchModalProps) {
  const navigate = useNavigate();
  const inputRef = useRef<HTMLInputElement | null>(null);
  const [query, setQuery] = useState('');
  const [activeIndex, setActiveIndex] = useState(0);

  const corpus = useMemo<readonly SearchRecord[]>(() => {
    const records: SearchRecord[] = [];

    for (const ch of CHAPTERS) {
      records.push({
        key: `ch-${ch.slug}`,
        group: 'Guide Chapters',
        title: `${String(ch.order).padStart(2, '0')}. ${ch.title}`,
        subtitle: ch.subtitle,
        href: `/guide/${ch.slug}`,
        searchBlob: `${ch.title} ${ch.subtitle} ${ch.summary} ${ch.sections.map((s) => s.heading).join(' ')}`.toLowerCase(),
      });
    }

    for (const eff of EFFECTS) {
      records.push({
        key: `eff-${eff.id}`,
        group: 'Wand Effects',
        title: `#${eff.id} ${eff.nameEn} (${eff.namePt})`,
        subtitle: eff.summary,
        href: `/effects/${eff.id}`,
        sprite: getEffectSprite(eff.id),
        searchBlob: `${eff.id} ${eff.nameEn} ${eff.namePt} ${eff.category} ${eff.textPt} ${eff.textEn} ${eff.summary}`.toLowerCase(),
      });
    }

    for (const art of ARTIFACTS) {
      records.push({
        key: `art-${art.id}`,
        group: 'Artifacts',
        title: `${art.nameEn} (${art.namePt})`,
        subtitle: art.summary,
        href: `/artifacts/${art.slug}`,
        sprite: getArtifactSprite(art.id),
        searchBlob: `${art.id} ${art.nameEn} ${art.namePt} ${art.activation} ${art.textPt} ${art.textEn} ${art.summary}`.toLowerCase(),
      });

      for (const upg of art.upgrades) {
        records.push({
          key: `art-upg-${upg.id}`,
          group: 'Artifact Upgrades',
          title: `${art.nameEn}: ${upg.nameEn} (${upg.namePt})`,
          subtitle: upg.summary,
          href: `/artifacts/${art.slug}#upgrade-${upg.id}`,
          sprite: getArtifactSprite(art.id),
          searchBlob: `${upg.id} ${art.nameEn} ${art.namePt} ${upg.nameEn} ${upg.namePt} ${upg.textPt} ${upg.textEn} ${upg.summary}`.toLowerCase(),
        });
      }
    }

    for (const c of CREATURES) {
      records.push({
        key: `cr-${c.slug}`,
        group: 'Animals & Actors',
        title: `${c.nameEn} (${c.namePt})`,
        subtitle: c.summary,
        href: `/animals/${c.slug}`,
        sprite: getCreatureSprite(c.spriteKey),
        searchBlob: `${c.nameEn} ${c.namePt} ${c.role} ${c.textPt} ${c.textEn} ${c.summary}`.toLowerCase(),
      });
    }

    for (const u of STREAK_UPGRADES) {
      records.push({
        key: `su-${u.id}`,
        group: 'Streak Animal Upgrades',
        title: `#${u.id} ${u.nameEn} (${u.namePt})`,
        subtitle: `${u.kind} · ${u.threat} threat — ${u.summary}`,
        href: `/animals/upgrades/${u.id}`,
        sprite: getAnimalUpgradeSprite(u.id),
        searchBlob: `${u.id} ${u.nameEn} ${u.namePt} ${u.kind} ${u.threat} ${u.textPt} ${u.textEn} ${u.summary}`.toLowerCase(),
      });
    }

    for (const item of ITEMS) {
      records.push({
        key: `item-${item.slug}`,
        group: 'Items & Modals',
        title: `${item.nameEn} (${item.namePt})`,
        subtitle: item.summary,
        href: `/items/${item.slug}`,
        sprite: getItemSprite(item.id),
        searchBlob: `${item.nameEn} ${item.namePt} ${item.scoreValue} ${item.isTreasure ? 'treasure' : 'key'} ${item.summary}`.toLowerCase(),
      });
    }

    for (const modal of MODALS) {
      records.push({
        key: `modal-${modal.id}`,
        group: 'Items & Modals',
        title: `${modal.title} (${modal.titlePt})`,
        subtitle: modal.summary,
        href: `/items#modal-${modal.id}`,
        searchBlob: `${modal.title} ${modal.titlePt} ${modal.trigger} ${modal.summary}`.toLowerCase(),
      });
    }

    for (const tactic of PLAYBOOK_TACTICS) {
      records.push({
        key: `pb-${tactic.slug}`,
        group: 'Expert Playbook',
        title: tactic.title,
        subtitle: `${tactic.phase} · ${tactic.headlineStat} — ${tactic.rule}`,
        href: `/playbook/${tactic.slug}`,
        searchBlob: `${tactic.phase} ${tactic.title} ${tactic.headlineStat} ${tactic.rule} ${tactic.whyItWorks.join(' ')}`.toLowerCase(),
      });
    }

    for (const thm of THEOREMS) {
      records.push({
        key: `thm-${thm.slug}`,
        group: 'Formal Theorems',
        title: `Theorem ${thm.number}: ${thm.title}`,
        subtitle: `${thm.keyResult} — ${thm.headline}`,
        href: `/theorems/${thm.slug}`,
        searchBlob: `${thm.number} ${thm.title} ${thm.subtitle} ${thm.keyResult} ${thm.headline} ${thm.sections.map((s) => s.heading).join(' ')}`.toLowerCase(),
      });
    }

    for (const myth of MYTHS) {
      records.push({
        key: `myth-${myth.slug}`,
        group: 'Common Misconceptions',
        title: myth.title,
        subtitle: myth.hook,
        href: `/field-guide/myths/${myth.slug}`,
        searchBlob: `${myth.topic} ${myth.title} ${myth.hook} ${myth.commonBelief} ${myth.actualRule}`.toLowerCase(),
      });
    }

    for (const weird of WEIRD_SITUATIONS) {
      records.push({
        key: `weird-${weird.slug}`,
        group: 'Weird Situations',
        title: weird.title,
        subtitle: weird.hook,
        href: `/field-guide/weird/${weird.slug}`,
        searchBlob: `${weird.category} ${weird.title} ${weird.hook} ${weird.actual}`.toLowerCase(),
      });
    }

    return records;
  }, []);

  const results = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) {
      return corpus.slice(0, 12);
    }
    const terms = q.split(/\s+/).filter(Boolean);
    const scored: { record: SearchRecord; score: number }[] = [];

    for (const rec of corpus) {
      if (!terms.every((t) => rec.searchBlob.includes(t))) continue;
      const lowerTitle = rec.title.toLowerCase();
      let score = 1;
      if (lowerTitle.startsWith(q)) score = 4;
      else if (lowerTitle.includes(q)) score = 3;
      else if (terms.every((t) => lowerTitle.includes(t))) score = 2;
      scored.push({ record: rec, score });
    }

    scored.sort((a, b) => b.score - a.score);
    return scored.slice(0, 30).map((s) => s.record);
  }, [corpus, query]);

  useEffect(() => {
    if (open) {
      setQuery('');
      setActiveIndex(0);
      window.setTimeout(() => inputRef.current?.focus(), 10);
    }
  }, [open]);

  useEffect(() => {
    setActiveIndex(0);
  }, [query]);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        onClose();
      } else if (e.key === 'ArrowDown') {
        e.preventDefault();
        setActiveIndex((idx) => (results.length > 0 ? (idx + 1) % results.length : 0));
      } else if (e.key === 'ArrowUp') {
        e.preventDefault();
        setActiveIndex((idx) =>
          results.length > 0 ? (idx - 1 + results.length) % results.length : 0,
        );
      } else if (e.key === 'Enter' && results[activeIndex]) {
        e.preventDefault();
        const target = results[activeIndex];
        onClose();
        navigate(target.href);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, results, activeIndex, onClose, navigate]);

  if (!open) return null;

  const grouped: { group: string; items: { record: SearchRecord; flatIdx: number }[] }[] = [];
  results.forEach((record, flatIdx) => {
    const existing = grouped.find((g) => g.group === record.group);
    if (existing) {
      existing.items.push({ record, flatIdx });
    } else {
      grouped.push({ group: record.group, items: [{ record, flatIdx }] });
    }
  });

  return (
    <div
      className="modal-backdrop"
      role="dialog"
      aria-modal="true"
      aria-label="Search Cinco Paus Wiki"
      onClick={onClose}
    >
      <div className="search-dialog" onClick={(e) => e.stopPropagation()}>
        <div className="search-input-row">
          <Search size={18} color="var(--accent)" aria-hidden="true" />
          <input
            ref={inputRef}
            type="search"
            className="search-input"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search Tactics, Theorems, Effects, Artifacts, Animals, Myths, Portuguese terms..."
            aria-label="Search encyclopedia"
          />
          <button
            type="button"
            className="icon-btn"
            onClick={onClose}
            aria-label="Close search"
            style={{ height: 28, padding: '0 0.45rem' }}
          >
            <X size={14} aria-hidden="true" />
          </button>
        </div>

        <div className="search-results">
          {results.length === 0 ? (
            <div className="search-empty">
              No entries match “{query}”. Try an English or Portuguese name, Effect number, or rule.
            </div>
          ) : (
            grouped.map((section) => (
              <div key={section.group}>
                <div className="search-group-label">{section.group}</div>
                {section.items.map(({ record, flatIdx }) => (
                  <button
                    key={record.key}
                    type="button"
                    className={`search-item ${flatIdx === activeIndex ? 'selected' : ''}`}
                    style={{ width: '100%', textAlign: 'left', background: 'transparent', cursor: 'pointer' }}
                    onMouseEnter={() => setActiveIndex(flatIdx)}
                    onClick={() => {
                      onClose();
                      navigate(record.href);
                    }}
                  >
                    {record.sprite ? (
                      <Sprite src={record.sprite} alt="" size={24} framed="sm" />
                    ) : null}
                    <div className="search-item-body">
                      <div className="search-item-title">
                        <RichText text={record.title} />
                      </div>
                      <div className="search-item-sub">
                        <RichText text={record.subtitle} />
                      </div>
                    </div>
                  </button>
                ))}
              </div>
            ))
          )}
        </div>

        <div className="search-footer">
          <span>↑↓ Navigate · ↵ Open · Esc Close</span>
          <span>{corpus.length} indexed entries</span>
        </div>
      </div>
    </div>
  );
}
