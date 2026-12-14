import { Fragment, type ReactNode } from 'react';
import katex from 'katex';

/**
 * Renders inline math ($...$), code (`...`), bold (**...**), and italic (*...*)
 * with safe nesting (e.g., **$H_0 = 140.070$** or **`1,927 / 1,927`**).
 */
function renderInlineMath(latex: string, key: string): ReactNode {
  try {
    const html = katex.renderToString(latex, {
      throwOnError: false,
      displayMode: false,
      strict: 'ignore',
    });
    return <span key={key} dangerouslySetInnerHTML={{ __html: html }} />;
  } catch {
    return <code key={key}>{latex}</code>;
  }
}

function parseInline(text: string, prefix: string): ReactNode[] {
  const nodes: ReactNode[] = [];
  let i = 0;
  let buf = '';
  let tok = 0;

  const flush = () => {
    if (buf.length > 0) {
      nodes.push(<Fragment key={`${prefix}-t-${tok++}`}>{buf}</Fragment>);
      buf = '';
    }
  };

  while (i < text.length) {
    const ch = text[i];

    // Inline code: `...`
    if (ch === '`') {
      const end = text.indexOf('`', i + 1);
      if (end !== -1) {
        flush();
        nodes.push(<code key={`${prefix}-c-${tok++}`}>{text.slice(i + 1, end)}</code>);
        i = end + 1;
        continue;
      }
    }

    // Inline KaTeX math: $...$ (avoid $$ and escaped \$)
    if (ch === '$' && text[i - 1] !== '\\' && text[i + 1] !== '$') {
      let end = i + 1;
      while (end < text.length) {
        if (text[end] === '$' && text[end - 1] !== '\\') break;
        end += 1;
      }
      if (end < text.length && end > i + 1) {
        flush();
        nodes.push(renderInlineMath(text.slice(i + 1, end), `${prefix}-m-${tok++}`));
        i = end + 1;
        continue;
      }
    }

    // Bold: **...**
    if (ch === '*' && text[i + 1] === '*') {
      const end = text.indexOf('**', i + 2);
      if (end !== -1 && end > i + 2) {
        flush();
        const inner = text.slice(i + 2, end);
        nodes.push(
          <strong key={`${prefix}-b-${tok++}`}>{parseInline(inner, `${prefix}-b${tok}`)}</strong>,
        );
        i = end + 2;
        continue;
      }
    }

    // Italic: *...*
    if (ch === '*' && text[i + 1] !== '*' && text[i + 1] !== ' ') {
      const end = text.indexOf('*', i + 1);
      if (end !== -1 && end > i + 1 && text[end - 1] !== ' ') {
        flush();
        const inner = text.slice(i + 1, end);
        nodes.push(
          <em key={`${prefix}-i-${tok++}`}>{parseInline(inner, `${prefix}-i${tok}`)}</em>,
        );
        i = end + 1;
        continue;
      }
    }

    buf += ch;
    i += 1;
  }

  flush();
  return nodes;
}

export function RichText({ text }: { text: string }) {
  return <>{parseInline(text, 'rt')}</>;
}

export function MathDisplay({ latex }: { latex: string }) {
  const html = katex.renderToString(latex, {
    throwOnError: false,
    displayMode: true,
    strict: 'ignore',
  });
  return <div dangerouslySetInnerHTML={{ __html: html }} />;
}
