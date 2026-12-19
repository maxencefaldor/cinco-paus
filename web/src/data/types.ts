export type EffectCategory =
  | 'Direct Damage'
  | 'Conditional Killers'
  | 'Area Damage'
  | 'Status'
  | 'Displacers'
  | 'Economy'
  | 'Beam Modifier'
  | 'Terrain'
  | 'Utility';

export type EffectTargetScope =
  | 'All Animals (Foes, Friends & Scarecrow)'
  | 'Animals Only (skips Scarecrow)'
  | 'Animals & Floor Items (skips Scarecrow)'
  | 'Animals, Scarecrow & Floor Items'
  | 'Foes Only (inimigos)'
  | 'Wizard'
  | 'Beam Geometry'
  | 'Terrain & Doors'
  | 'Items & Economy'
  | 'Wands & Charges';

export interface EffectEntry {
  readonly id: number;
  readonly namePt: string;
  readonly nameEn: string;
  readonly textPt: string;
  readonly textEn: string;
  readonly category: EffectCategory;
  readonly targetScope: EffectTargetScope;
  /** Simple, crystal-clear 1–2 sentence plain-English explanation for the Overview page. No raw code identifiers. */
  readonly summary: string;
  /** Dedicated detail page: calm, thorough plain-English explanation (2–3 short paragraphs). */
  readonly explanation: readonly string[];
  /** Dedicated detail page: exact mechanical rules, trigger & reveal condition, and clean pseudocode. */
  readonly pseudocode: string;
  /** Dedicated detail page: when this Effect reveals itself on a Wand. */
  readonly revealCondition: string;
  /** Dedicated detail page: slot availability, copy caps, HardBan/SoftBan and sampling notes in plain prose. */
  readonly samplingNotes: string;
  /** Dedicated detail page: weird interactions, subtle edge cases, and exceptions. */
  readonly quirks: readonly string[];
  /** Dedicated detail page: practical advice for playing with or around this Effect. */
  readonly strategy: readonly string[];
  /** Verified live Oracle trace IDs or unit-test references (tucked cleanly at the bottom of the detail page). */
  readonly traceIds: readonly string[];
}

export interface ArtifactUpgradeEntry {
  readonly id: number;
  readonly artifactId: number;
  readonly namePt: string;
  readonly nameEn: string;
  readonly textPt: string;
  readonly textEn: string;
  /** Clear, plain-English 1–2 sentence description of what this upgrade adds. */
  readonly summary: string;
  /** Optional subtle edge case or interaction note (in plain English). */
  readonly note?: string;
}

export interface ArtifactEntry {
  readonly id: number;
  readonly slug: string;
  readonly namePt: string;
  readonly nameEn: string;
  readonly textPt: string;
  readonly textEn: string;
  readonly activation: 'Target Tile' | 'Target Wand' | 'Target Artifact Slot' | 'Directional Cast' | 'Passive Trigger';
  /** Simple, crystal-clear 1–2 sentence plain-English explanation for the Overview page. */
  readonly summary: string;
  /** Dedicated detail page: plain-English explanation of how it works in a real run. */
  readonly explanation: readonly string[];
  /** Dedicated detail page: exact mechanical logic and pseudocode. */
  readonly pseudocode: string;
  /** All 8 official upgrades for this Artifact (IDs `id*8 .. id*8+7`). */
  readonly upgrades: readonly ArtifactUpgradeEntry[];
  /** Dedicated detail page: edge cases and interactions. */
  readonly quirks: readonly string[];
  /** Dedicated detail page: strategic evaluation and best upgrades. */
  readonly strategy: readonly string[];
  readonly traceIds: readonly string[];
}

export type AnimalRole = 'Player' | 'Ally Construct' | 'Animal Species';

export interface AnimalEntry {
  readonly slug: string;
  readonly animalId: number | null; // 0..4 for Animal species, null for Wizard / Scarecrow
  readonly spriteKey: string; // 'wizard' | 'scarecrow' | '0'..'4'
  readonly soundKey?: string;
  readonly namePt: string;
  readonly nameEn: string;
  readonly role: AnimalRole;
  readonly maxHealth: number;
  readonly textPt: string;
  readonly textEn: string;
  /** Simple, crystal-clear 1–2 sentence plain-English overview (ZERO code jargon or compressed ratios). */
  readonly summary: string;
  /** Dedicated detail page: unhurried plain-English explanation of behavior and role. */
  readonly explanation: readonly string[];
  /** Dedicated detail page: exact turn order, pathfinding, and combat logic in clean pseudocode + prose. */
  readonly behaviorPseudocode: string;
  /** Dedicated detail page: spawn table and probabilities explained calmly in full sentences. */
  readonly spawnProfile: {
    readonly prose: readonly string[];
    readonly byZone?: readonly { readonly zone: string; readonly count: string }[];
  };
  /** Dedicated detail page: subtle quirks and interactions (e.g. Sleep, Friendly conversion, Thorns). */
  readonly quirks: readonly string[];
  /** Dedicated detail page: concrete combat and positioning advice. */
  readonly strategy: readonly string[];
  readonly traceIds: readonly string[];
}

export interface StreakUpgradeEntry {
  readonly id: number;
  readonly kind: 'Wand' | 'Trait';
  readonly threat: 'High' | 'Medium' | 'Low';
  readonly namePt: string;
  readonly nameEn: string;
  readonly textPt: string;
  readonly textEn: string;
  /** Simple, crystal-clear 1–2 sentence plain-English overview stating the MAIN GAME EFFECT FIRST. */
  readonly summary: string;
  /** Dedicated detail page: plain-English walkthrough of how it plays out on the board. */
  readonly explanation: readonly string[];
  /** Dedicated detail page: exact trigger conditions, priority, and pseudocode. */
  readonly pseudocode: string;
  /** Dedicated detail page: edge cases, interactions with Friends/Scarecrow/Protect/Sleep, and open checks. */
  readonly quirks: readonly string[];
  /** Dedicated detail page: how to recognize and counter it during a Streak. */
  readonly counterplay: readonly string[];
  readonly traceIds: readonly string[];
}

export interface ItemEntry {
  readonly id: number;
  readonly slug: string;
  readonly namePt: string;
  readonly nameEn: string;
  readonly scoreValue: string;
  readonly isTreasure: boolean;
  /** Crisp plain-English overview. */
  readonly summary: string;
  /** Full plain-English explanation. */
  readonly explanation: readonly string[];
  readonly pseudocode: string;
  readonly quirks: readonly string[];
  readonly strategy: readonly string[];
  readonly traceIds: readonly string[];
}

export interface ModalGuideEntry {
  readonly id: string;
  readonly title: string;
  readonly titlePt: string;
  readonly trigger: string;
  readonly summary: string;
  readonly explanation: readonly string[];
  readonly choices: readonly { readonly label: string; readonly detail: string }[];
  readonly quirks: readonly string[];
}

export interface MythEntry {
  readonly id: string;
  readonly slug: string;
  readonly topic: string;
  readonly title: string;
  /** One-sentence teaser for the clean index list. */
  readonly hook: string;
  /** What guides or players commonly assume. */
  readonly commonBelief: string;
  /** What actually happens in Cinco Paus v1.10 (plain English). */
  readonly actualRule: string;
  /** Background & full explanation moving from general intuition to exact mechanics. */
  readonly background: readonly string[];
  /** Why the engine behaves this way (exact rule / pseudocode snippet if helpful). */
  readonly underTheHood: string;
  /** Practical takeaway for your runs. */
  readonly howToUseIt: string;
  readonly traceIds: readonly string[];
}

export interface WeirdSituationEntry {
  readonly id: string;
  readonly slug: string;
  readonly category: 'Beams' | 'Combat' | 'Artifacts' | 'Economy' | 'Zones';
  readonly title: string;
  /** One-sentence hook for the clean index list. */
  readonly hook: string;
  /** "Imagine this board..." — sets the scene clearly from scratch. */
  readonly setup: readonly string[];
  /** What a reasonable player would expect to happen. */
  readonly expected: string;
  /** What actually happens in v1.10. */
  readonly actual: string;
  /** Calm explanation of why the engine produces this result. */
  readonly whyItHappens: readonly string[];
  /** Optional short pseudocode illustration. */
  readonly pseudocode?: string;
  /** Practical lesson or exploit for expert play. */
  readonly takeaway: string;
  readonly traceIds: readonly string[];
}

export type ChapterBlock =
  | { readonly type: 'subheading'; readonly text: string }
  | { readonly type: 'paragraph'; readonly text: string }
  | { readonly type: 'bullets'; readonly items: readonly string[] }
  | { readonly type: 'ordered'; readonly items: readonly string[] }
  | {
      readonly type: 'callout';
      readonly tone: 'insight' | 'rule' | 'warning' | 'example';
      readonly title: string;
      readonly paragraphs: readonly string[];
    }
  | { readonly type: 'code'; readonly caption?: string; readonly lang?: string; readonly code: string }
  | { readonly type: 'math'; readonly caption?: string; readonly latex: string }
  | {
      readonly type: 'table';
      readonly caption?: string;
      readonly headers: readonly string[];
      readonly rows: readonly (readonly string[])[];
    }
  | {
      readonly type: 'board';
      readonly caption: string;
      readonly cells: readonly (readonly string[])[]; // 5x5 grid of floor tokens ('W', 'X', 'S', 'G', 'L', 'F', 'R', 'K', 'T', '.')
      readonly doors?: readonly {
        readonly kind: 'entrance' | 'exit' | 'secret';
        readonly side: 'west' | 'north' | 'east' | 'south';
        readonly slot: number;
      }[];
      readonly walls?: readonly (readonly [number, number, 'west' | 'north' | 'east' | 'south'])[];
      readonly locks?: readonly (readonly [number, number, 'west' | 'north' | 'east' | 'south'])[];
      readonly blood?: readonly (readonly [number, number])[];
      readonly blast?: readonly (readonly [number, number])[];
      readonly legend: readonly string[];
    }
  | {
      readonly type: 'widget';
      readonly widget:
        | 'parity-explorer'
        | 'zone-atlas'
        | 'deck-odds'
        | 'wand-deduction'
        | 'effect-sampling-matrix'
        | 'scouting-chart'
        | 'blind-fire-matrix';
    };

export type PlaybookPhase =
  | 'Scouting'
  | 'Combat'
  | 'Economy'
  | 'Artifacts'
  | 'Streaks';

export interface PlaybookTacticEntry {
  readonly id: string;
  readonly slug: string;
  readonly phase: PlaybookPhase;
  readonly title: string;
  /** Crisp 1–2 sentence core tactical rule shown on the scannable overview list and detail banner. */
  readonly rule: string;
  /** Short quantitative or mechanical badge (e.g. "13.49–14.40 bits", "62.49% vs. 0%"). */
  readonly headlineStat: string;
  /** Unhurried, crystal-clear plain-English explanation of the intuition & background (2–4 paragraphs). */
  readonly whyItWorks: readonly string[];
  /** Formal proof, exact numbers, tables, LaTeX, pseudocode, or 5×5 board diagrams. */
  readonly proofBlocks: readonly ChapterBlock[];
  /** Concrete decision checklist for applying this tactic during real runs. */
  readonly inPractice: readonly string[];
  readonly traceIds: readonly string[];
}

export interface TheoremEntry {
  readonly id: string;
  readonly number: number;
  readonly slug: string;
  readonly title: string;
  readonly subtitle: string;
  /** Plain-English 1–2 sentence takeaway for the clean overview list. */
  readonly headline: string;
  /** Compact quantitative pill for the overview row. */
  readonly keyResult: string;
  readonly readingMinutes: number;
  /** Structured editorial sections: intuition first, then formal math, tables, widgets, and application. */
  readonly sections: readonly ChapterSection[];
  readonly traceIds: readonly string[];
}

export interface ChapterSection {
  readonly id: string;
  readonly heading: string;
  readonly blocks: readonly ChapterBlock[];
}

export interface GuideChapter {
  readonly slug: string;
  readonly order: number;
  readonly eyebrow: string;
  readonly title: string;
  readonly subtitle: string;
  readonly readingMinutes: number;
  readonly summary: string;
  readonly sections: readonly ChapterSection[];
}

export interface CodeDocPage {
  readonly slug: string;
  readonly sidebarLabel: string;
  readonly title: string;
  readonly description: string;
  readonly sectionGroup: 'getting-started' | 'codebase-api';
  readonly specBar?: readonly {
    readonly label: string;
    readonly value: string;
    readonly mono?: boolean;
  }[];
  readonly intro: readonly string[];
  readonly sections: readonly ChapterSection[];
}

export interface SpriteMap {
  readonly title: Record<string, string>;
  readonly wizard: string;
  readonly scarecrow: string;
  readonly animals: Record<string, string>;
  readonly items: Record<string, string>;
  readonly effects: Record<string, string>;
  readonly artifacts: Record<string, string>;
  readonly artifactIcons: Record<string, string>;
  readonly artifactUpgrades: Record<string, string>;
  readonly animalUpgrades: Record<string, string>;
  readonly ui: Record<string, string>;
  readonly sounds: {
    readonly animals: Record<string, string>;
    readonly animalsDie: Record<string, string>;
    readonly artifacts: Record<string, string>;
    readonly zones: readonly string[];
    readonly [key: string]: unknown;
  };
  readonly zones: readonly {
    readonly id: number;
    readonly namePt: string;
    readonly nameEn: string;
    readonly floor: string;
    readonly wall: string;
    readonly wallCorner: string;
    readonly wallThick: string;
    readonly floorColor: string;
    readonly accent: string;
    readonly surface: string;
    readonly border: string;
  }[];
}
