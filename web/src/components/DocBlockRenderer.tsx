import { useState } from 'react';
import {
  AlertTriangle,
  BookOpen,
  Check,
  Copy,
  Lightbulb,
  Sigma,
  Sparkles,
} from 'lucide-react';
import type { ContentBlock } from '../types/content';
import { MathDisplay, RichText } from './RichText';
import { WandDeductionExplorer } from './widgets/WandDeductionExplorer';
import { BlindFireMatrix } from './widgets/BlindFireMatrix';
import { ChestCardCounter } from './widgets/ChestCardCounter';
import { ZoneAtlasExplorer } from './widgets/ZoneAtlasExplorer';
import { ScoutingChart } from './widgets/ScoutingChart';

function CopyCodeButton({ code }: { code: string }) {
  const [copied, setCopied] = useState(false);

  const handleCopy = () => {
    void navigator.clipboard?.writeText(code).then(() => {
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1600);
    });
  };

  return (
    <button type="button" className="btn btn-sm" onClick={handleCopy}>
      {copied ? <Check size={12} /> : <Copy size={12} />}
      <span>{copied ? 'Copied' : 'Copy'}</span>
    </button>
  );
}

function CalloutIcon({ variant }: { variant: 'theorem' | 'tip' | 'warning' | 'anecdote' | 'proof' }) {
  switch (variant) {
    case 'theorem':
      return <Sigma size={16} color="var(--accent)" />;
    case 'proof':
      return <BookOpen size={16} color="var(--purple)" />;
    case 'tip':
      return <Lightbulb size={16} color="var(--good)" />;
    case 'warning':
      return <AlertTriangle size={16} color="var(--danger)" />;
    case 'anecdote':
      return <Sparkles size={16} color="var(--info)" />;
  }
}

export function DocBlockRenderer({ block }: { block: ContentBlock }) {
  switch (block.type) {
    case 'paragraph':
      return (
        <p>
          <RichText text={block.text} />
        </p>
      );

    case 'callout':
      return (
        <div className={`callout callout-${block.variant}`}>
          <div className="callout-head">
            <CalloutIcon variant={block.variant} />
            <span>{block.title}</span>
          </div>
          <div className="callout-body">
            <p>
              <RichText text={block.body} />
            </p>
            {block.traceIds && block.traceIds.length > 0 ? (
              <div className="trace-row">
                {block.traceIds.map((trace) => (
                  <span key={trace} className="trace-chip" title="Verified live oracle trace ID">
                    oracle: {trace}
                  </span>
                ))}
              </div>
            ) : null}
          </div>
        </div>
      );

    case 'code':
      return (
        <div className="code-block">
          <div className="code-block-header">
            <span>{block.title ?? block.language ?? 'pseudocode'}</span>
            <CopyCodeButton code={block.code} />
          </div>
          <pre>
            <code>{block.code}</code>
          </pre>
        </div>
      );

    case 'math':
      return (
        <div className="math-block">
          {block.label ? <div className="math-label">{block.label}</div> : null}
          <MathDisplay latex={block.latex} />
          {block.caption ? (
            <div className="math-caption">
              <RichText text={block.caption} />
            </div>
          ) : null}
        </div>
      );

    case 'table':
      return (
        <div className="table-wrap">
          <table className="data-table">
            <thead>
              <tr>
                {block.headers.map((h, i) => (
                  <th key={`${h}-${i}`}>
                    <RichText text={h} />
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {block.rows.map((row, rIdx) => (
                <tr key={rIdx}>
                  {row.map((cell, cIdx) => (
                    <td key={cIdx}>
                      <RichText text={cell} />
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
          {block.caption ? (
            <div className="table-caption">
              <RichText text={block.caption} />
            </div>
          ) : null}
        </div>
      );

    case 'list': {
      const ListTag = block.ordered ? 'ol' : 'ul';
      return (
        <ListTag className="doc-list">
          {block.items.map((item, idx) => (
            <li key={idx}>
              <RichText text={item} />
            </li>
          ))}
        </ListTag>
      );
    }

    case 'widget':
      switch (block.widget) {
        case 'wand-deduction':
          return <WandDeductionExplorer />;
        case 'blind-fire':
          return <BlindFireMatrix />;
        case 'chest-counter':
          return <ChestCardCounter />;
        case 'zone-atlas':
          return <ZoneAtlasExplorer />;
        case 'scouting-chart':
          return <ScoutingChart />;
      }
  }
}
