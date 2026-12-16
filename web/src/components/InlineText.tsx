import { Fragment } from 'react';
import { withBase } from '../lib/base';
import { resolveSpriteToken } from './Sprite';

interface Token {
  readonly kind: 'text' | 'bold' | 'italic' | 'code' | 'sprite';
  readonly value: string;
}

function tokenize(input: string): Token[] {
  const tokens: Token[] = [];
  let i = 0;
  let buf = '';

  const flush = () => {
    if (buf) {
      tokens.push({ kind: 'text', value: buf });
      buf = '';
    }
  };

  while (i < input.length) {
    if (input[i] === '[' && input[i + 1] === '[') {
      const end = input.indexOf(']]', i + 2);
      if (end !== -1) {
        flush();
        tokens.push({ kind: 'sprite', value: input.slice(i + 2, end) });
        i = end + 2;
        continue;
      }
    }

    if (input[i] === '`') {
      const end = input.indexOf('`', i + 1);
      if (end !== -1) {
        flush();
        tokens.push({ kind: 'code', value: input.slice(i + 1, end) });
        i = end + 1;
        continue;
      }
    }

    if (input[i] === '*' && input[i + 1] === '*') {
      const end = input.indexOf('**', i + 2);
      if (end !== -1 && end > i + 2) {
        flush();
        tokens.push({ kind: 'bold', value: input.slice(i + 2, end) });
        i = end + 2;
        continue;
      }
    }

    if (input[i] === '*' && input[i + 1] !== ' ') {
      const end = input.indexOf('*', i + 1);
      if (end !== -1 && end > i + 1 && input[end - 1] !== ' ') {
        flush();
        tokens.push({ kind: 'italic', value: input.slice(i + 1, end) });
        i = end + 1;
        continue;
      }
    }

    buf += input[i];
    i += 1;
  }

  flush();
  return tokens;
}

/**
 * Lightweight inline formatter for React catalog tables & captions:
 * renders inline sprites `[[...]]`, `code`, **bold**, and *italic*.
 */
export function InlineText({ text }: { readonly text: string }) {
  const tokens = tokenize(text);

  return (
    <>
      {tokens.map((tok, idx) => {
        if (tok.kind === 'text') return <Fragment key={idx}>{tok.value}</Fragment>;
        if (tok.kind === 'code') return <code key={idx}>{tok.value}</code>;
        if (tok.kind === 'bold') {
          return (
            <strong key={idx}>
              <InlineText text={tok.value} />
            </strong>
          );
        }
        if (tok.kind === 'italic') {
          return (
            <em key={idx}>
              <InlineText text={tok.value} />
            </em>
          );
        }
        const resolved = resolveSpriteToken(tok.value);
        if (!resolved || !resolved.src) return null;
        return (
          <img
            key={idx}
            src={withBase(resolved.src)}
            alt={resolved.alt}
            width={18}
            height={18}
            className="inline-sprite pixel-art"
            loading="lazy"
            decoding="async"
          />
        );
      })}
    </>
  );
}
