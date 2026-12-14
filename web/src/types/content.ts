export interface CalloutBlock {
  type: 'callout';
  variant: 'theorem' | 'tip' | 'warning' | 'anecdote' | 'proof';
  title: string;
  body: string; // supports inline `code`, **bold**, *italic*, and $math$
  traceIds?: string[];
}

export interface CodeBlock {
  type: 'code';
  title?: string;
  language?: string;
  code: string;
}

export interface MathBlock {
  type: 'math';
  label?: string;
  latex: string;
  caption?: string;
}

export interface TableBlock {
  type: 'table';
  headers: string[];
  rows: string[][];
  caption?: string;
}

export interface ListBlock {
  type: 'list';
  ordered?: boolean;
  items: string[];
}

export interface WidgetBlock {
  type: 'widget';
  widget: 'wand-deduction' | 'blind-fire' | 'chest-counter' | 'zone-atlas' | 'scouting-chart';
}

export interface ParagraphBlock {
  type: 'paragraph';
  text: string;
}

export type ContentBlock =
  | ParagraphBlock
  | CalloutBlock
  | CodeBlock
  | MathBlock
  | TableBlock
  | ListBlock
  | WidgetBlock;

export interface DocSection {
  id: string;
  heading: string;
  blocks: ContentBlock[];
}

export interface DocChapter {
  slug: string;
  group: 'root' | 'mechanics' | 'theorems' | 'playbook';
  order: number;
  title: string;
  subtitle: string;
  summary: string;
  sections: DocSection[];
}

export interface WeirdSituation {
  id: string;
  title: string;
  category:
    | 'Beam & Cast'
    | 'AI & Combat'
    | 'Artifacts & Upgrades'
    | 'Economy & Caps'
    | 'Procedural & RNG';
  setup: string;
  outcome: string;
  engineReason: string;
  tacticalTakeaway: string;
  traceIds: string[];
}

export interface ExpertTip {
  id: string;
  phase:
    | 'Opening & Scouting'
    | 'Combat & Parity'
    | 'Economy & Caps'
    | 'Artifacts & Synergies'
    | '50-Game Streak';
  title: string;
  rule: string;
  rationale: string;
  status: 'Proven v1.10' | 'Refined by Theorems';
}
