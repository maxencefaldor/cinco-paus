import { AlertTriangle, BookOpen, Compass, Sparkles } from 'lucide-react';
import type { ChapterBlock } from '../data/types';
import { BlockMath, RichText } from './RichText';
import { OFFICIAL_ASSETS, Sprite, getCreatureSprite, getItemSprite, getUiSprite } from './Sprite';
import {
  BlindFireMatrix,
  DeckOdds,
  ParityExplorer,
  ScoutingChart,
  WandDeduction,
  ZoneAtlas,
} from './Widgets';

function renderBoardToken(token: string) {
  const trimmed = token.trim();
  if (trimmed === '' || trimmed === '.') {
    return <span aria-hidden="true">·</span>;
  }

  const upper = trimmed.toUpperCase();
  if (upper === 'W') return <Sprite src={OFFICIAL_ASSETS.wizard} alt="Wizard" size={28} />;
  if (upper === 'S') return <Sprite src={getCreatureSprite('0')} alt="Shrimp" size={28} />;
  if (upper === 'G') return <Sprite src={getCreatureSprite('1')} alt="Ghost" size={28} />;
  if (upper === 'L') return <Sprite src={getCreatureSprite('2')} alt="Lizard" size={28} />;
  if (upper === 'F') return <Sprite src={getCreatureSprite('3')} alt="Frog" size={28} />;
  if (upper === 'R') return <Sprite src={getCreatureSprite('4')} alt="Rooster" size={28} />;
  if (upper === 'K') return <Sprite src={getItemSprite(0)} alt="Key" size={24} />;
  if (upper === 'T' || upper === '$') return <Sprite src={getItemSprite(4)} alt="Treasure" size={24} />;
  if (upper === 'E') return <Sprite src={getUiSprite('exitDoor')} alt="Exit Door" size={24} />;

  if (trimmed === '→' || trimmed === '←' || trimmed === '↑' || trimmed === '↓' || trimmed === '┐' || trimmed === '★') {
    return <span style={{ color: 'var(--accent)', fontSize: '1.05rem' }}>{trimmed}</span>;
  }
  if (trimmed === '×') {
    return <span style={{ color: 'var(--tone-warning)', fontSize: '1rem' }}>{trimmed}</span>;
  }
  if (trimmed === '0' || trimmed === '1') {
    return <span style={{ color: 'var(--ink-muted)', fontWeight: 500 }}>{trimmed}</span>;
  }

  return <span>{trimmed}</span>;
}

const CALLOUT_META = {
  insight: { icon: Sparkles, label: 'Insight' },
  rule: { icon: BookOpen, label: 'Exact Rule' },
  warning: { icon: AlertTriangle, label: 'Watch Out' },
  example: { icon: Compass, label: 'Example' },
} as const;

export function BlockRenderer({ blocks }: { readonly blocks: readonly ChapterBlock[] }) {
  return (
    <div className="prose-flow">
      {blocks.map((block, index) => {
        switch (block.type) {
          case 'paragraph':
            return (
              <p key={index} className="prose-p">
                <RichText text={block.text} />
              </p>
            );

          case 'bullets':
            return (
              <ul key={index} className="prose-list">
                {block.items.map((item, i) => (
                  <li key={i}>
                    <RichText text={item} />
                  </li>
                ))}
              </ul>
            );

          case 'ordered':
            return (
              <ol key={index} className="prose-list">
                {block.items.map((item, i) => (
                  <li key={i}>
                    <RichText text={item} />
                  </li>
                ))}
              </ol>
            );

          case 'callout': {
            const meta = CALLOUT_META[block.tone];
            const Icon = meta.icon;
            return (
              <aside key={index} className={`callout callout-${block.tone}`}>
                <div className="callout-header">
                  <Icon size={15} aria-hidden="true" />
                  <span>{block.title || meta.label}</span>
                </div>
                <div className="callout-body">
                  {block.paragraphs.map((p, i) => (
                    <p key={i}>
                      <RichText text={p} />
                    </p>
                  ))}
                </div>
              </aside>
            );
          }

          case 'code':
            return (
              <figure key={index} className="code-figure">
                {block.caption && (
                  <figcaption className="code-caption">
                    <RichText text={block.caption} />
                  </figcaption>
                )}
                <pre>
                  <code>{block.code}</code>
                </pre>
              </figure>
            );

          case 'math':
            return <BlockMath key={index} latex={block.latex} caption={block.caption} />;

          case 'table':
            return (
              <figure key={index} className="table-figure">
                <div className="table-scroll">
                  <table className="editorial-table">
                    <thead>
                      <tr>
                        {block.headers.map((header, i) => (
                          <th key={i}>
                            <RichText text={header} />
                          </th>
                        ))}
                      </tr>
                    </thead>
                    <tbody>
                      {block.rows.map((row, ri) => (
                        <tr key={ri}>
                          {row.map((cell, ci) => (
                            <td key={ci}>
                              <RichText text={cell} />
                            </td>
                          ))}
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
                {block.caption && (
                  <figcaption className="table-caption">
                    <RichText text={block.caption} />
                  </figcaption>
                )}
              </figure>
            );

          case 'board':
            return (
              <figure key={index} className="board-figure">
                <div className="board-grid-static" role="img" aria-label={block.caption}>
                  {block.cells.map((row, y) =>
                    row.map((cell, x) => {
                      const trimmed = cell.trim();
                      const isEmpty = trimmed === '' || trimmed === '.';
                      const shade = (x + y) % 2 === 0 ? 'light' : 'dark';
                      return (
                        <div
                          key={`${x}-${y}`}
                          className={`board-cell-static ${shade} ${isEmpty ? 'empty' : ''}`}
                        >
                          {renderBoardToken(cell)}
                        </div>
                      );
                    }),
                  )}
                </div>
                {block.legend.length > 0 && (
                  <div className="board-legend">
                    {block.legend.map((entry, i) => (
                      <span key={i}>
                        <RichText text={entry} />
                      </span>
                    ))}
                  </div>
                )}
                <figcaption className="board-caption">
                  <RichText text={block.caption} />
                </figcaption>
              </figure>
            );

          case 'widget':
            if (block.widget === 'parity-explorer') return <ParityExplorer key={index} />;
            if (block.widget === 'zone-atlas') return <ZoneAtlas key={index} />;
            if (block.widget === 'wand-deduction') return <WandDeduction key={index} />;
            if (block.widget === 'scouting-chart') return <ScoutingChart key={index} />;
            if (block.widget === 'blind-fire-matrix') return <BlindFireMatrix key={index} />;
            return <DeckOdds key={index} />;
        }
      })}
    </div>
  );
}
