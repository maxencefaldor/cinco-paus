import { Fragment, useMemo } from 'react';
import katex from 'katex';

interface InlineToken {
  readonly kind: 'text' | 'bold' | 'italic' | 'code' | 'math';
  readonly value: string;
}

/**
 * Parses clean inline editorial markup:
 * - `$...$` inline KaTeX math (skips escaped `\$`)
 * - `` `...` `` inline code
 * - `**...**` bold
 * - `*...*` italic
 */
function tokenizeInline(input: string): InlineToken[] {
  const tokens: InlineToken[] = [];
  let i = 0;
  let buffer = '';

  const flush = () => {
    if (buffer.length > 0) {
      tokens.push({ kind: 'text', value: buffer });
      buffer = '';
    }
  };

  while (i < input.length) {
    // Escaped literal dollar `\$`
    if (input[i] === '\\' && input[i + 1] === '$') {
      buffer += '$';
      i += 2;
      continue;
    }

    // Inline code: `...`
    if (input[i] === '`') {
      const end = input.indexOf('`', i + 1);
      if (end !== -1) {
        flush();
        tokens.push({ kind: 'code', value: input.slice(i + 1, end) });
        i = end + 1;
        continue;
      }
    }

    // Inline math: $...$ (non-empty, not starting with whitespace)
    if (input[i] === '$' && input[i + 1] !== '$' && input[i + 1] !== ' ') {
      let end = i + 1;
      while (end < input.length) {
        if (input[end] === '\\') {
          end += 2;
          continue;
        }
        if (input[end] === '$') break;
        end += 1;
      }
      if (end < input.length && end > i + 1 && input[end - 1] !== ' ') {
        flush();
        tokens.push({ kind: 'math', value: input.slice(i + 1, end) });
        i = end + 1;
        continue;
      }
    }

    // Bold: **...**
    if (input[i] === '*' && input[i + 1] === '*') {
      const end = input.indexOf('**', i + 2);
      if (end !== -1 && end > i + 2) {
        flush();
        tokens.push({ kind: 'bold', value: input.slice(i + 2, end) });
        i = end + 2;
        continue;
      }
    }

    // Italic: *...*
    if (input[i] === '*' && input[i + 1] !== ' ') {
      const end = input.indexOf('*', i + 1);
      if (end !== -1 && end > i + 1 && input[end - 1] !== ' ') {
        flush();
        tokens.push({ kind: 'italic', value: input.slice(i + 1, end) });
        i = end + 1;
        continue;
      }
    }

    buffer += input[i];
    i += 1;
  }

  flush();
  return tokens;
}

function renderKatex(latex: string, displayMode: boolean): string {
  return katex.renderToString(latex, {
    displayMode,
    throwOnError: false,
    strict: 'ignore',
  });
}

export function RichText({ text }: { readonly text: string }) {
  const tokens = useMemo(() => tokenizeInline(text), [text]);

  return (
    <>
      {tokens.map((tok, idx) => {
        if (tok.kind === 'text') {
          return <Fragment key={idx}>{tok.value}</Fragment>;
        }
        if (tok.kind === 'code') {
          return <code key={idx}>{tok.value}</code>;
        }
        if (tok.kind === 'bold') {
          return (
            <strong key={idx}>
              <RichText text={tok.value} />
            </strong>
          );
        }
        if (tok.kind === 'italic') {
          return (
            <em key={idx}>
              <RichText text={tok.value} />
            </em>
          );
        }
        return (
          <span
            key={idx}
            dangerouslySetInnerHTML={{ __html: renderKatex(tok.value, false) }}
          />
        );
      })}
    </>
  );
}

interface BlockMathProps {
  readonly latex: string;
  readonly caption?: string;
}

export function BlockMath({ latex, caption }: BlockMathProps) {
  const html = useMemo(() => renderKatex(latex, true), [latex]);

  return (
    <figure className="math-figure">
      <div dangerouslySetInnerHTML={{ __html: html }} />
      {caption && (
        <figcaption className="math-caption">
          <RichText text={caption} />
        </figcaption>
      )}
    </figure>
  );
}
