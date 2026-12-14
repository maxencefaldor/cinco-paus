export type ZoneThemeId = '1' | '2' | '3' | '4' | '5' | 'secret';

export interface WikiMeta {
  gameVersion: string;
  parityCount: number;
  parityTotal: number;
  exhaustiveTests: number;
  mythsDebunked: number;
  traceCitations: number;
  totalTraces: number;
}

export type EffectTargeting = 'all_animals' | 'foes_only' | 'all_actors' | 'self_or_board';

export interface EffectEntry {
  id: number;
  namePt: string;
  nameEn: string;
  textPt: string;
  textEn: string;
  ruleV110: string;
  category: string;
  targeting: EffectTargeting | string;
  maxCopies: number;
  goldenUnlock: boolean;
  slotProbs: [number, number, number, number, number];
  wandRate: number;
  meanSlot: number | null;
  hardBansBelow: number[];
  hardBannedAboveBy: number[];
  softBansBelow: number[];
  softBannedAboveBy: number[];
}

export interface SamplingConstraints {
  hardbanEdges: [number, number][];
  softbanEdges: [number, number][];
  goldenUnlock: number[];
  treasureClique: number[];
  cap1Effects: number[];
  cap3Effects: number[];
  slot0Forbidden?: number[];
  slot4Forbidden?: number[];
}

export interface AnimalEntry {
  id: number;
  namePt: string;
  nameEn: string;
  maxHp: number;
  textPt: string;
  textEn: string;
  behaviorV110: string;
}

export interface AnimalUpgradeEntry {
  id: number;
  category: 'wand' | 'trait' | string;
  textPt: string;
  textEn: string;
  ruleV110: string;
  threatLevel: string;
}

export interface ArtifactUpgradeEntry {
  id: number;
  artifact: number;
  namePt: string;
  nameEn: string;
  textPt: string;
  textEn: string;
  ruleV110: string;
}

export interface ArtifactEntry {
  id: number;
  namePt: string;
  nameEn: string;
  textPt: string;
  textEn: string;
  baseRuleV110: string;
  targetType: string;
  upgrades: ArtifactUpgradeEntry[];
}

export interface ItemEntry {
  id: number;
  namePt: string;
  nameEn: string;
  textPt: string;
  textEn: string;
  score: number;
  ruleV110: string;
}

export interface ScoutingBenchmarkRow {
  id: string;
  pattern: string;
  r1Eig: number;
  r1PctOpt: number;
  r1DudIg: number;
  r1HpDelta: number;
  r2Eig: number;
  r2PctOpt: number;
  r2DudIg: number;
  r2HpDelta: number;
  turn1Bits: number;
  turn1DeltaHp: number;
  midZoneBits: number;
  midZoneDeltaHp: number;
  verdict: string;
}

export interface BlindFireRow {
  speciesId: number;
  species: string;
  hp: number;
  killRate: number;
  dmgRate: number;
  safeTurn: number;
  pureDud: number;
  backfire: number;
  explRate: number;
  dupRate: number;
  newShrRate: number;
  polyUpRate: number;
  t1HpLoss: number;
  totalEncHp: number;
  meleeCost: number;
  netHpSaved: number;
  verdict: string;
}

export interface BlindFireMatrixData {
  open: BlindFireRow[];
  wallBacked: BlindFireRow[];
}

export interface ZoneAtlasRow {
  id: string;
  zone: number | string;
  name: string;
  namePt: string;
  label: string;
  initThresholds: string;
  hThresh: number;
  vThresh: number;
  meanWalls: number;
  stdWalls: number;
  hWalls: number;
  vWalls: number;
  meanLocks: number;
  wizToKey: number;
  keyToTreasure: number;
  treasureToExit: number;
  wizToExitRush: number;
  meanTour: number;
  stdTour: number;
  p90Tour: number;
  frogMargin: number;
  pctOver24: number;
  pctOver18: number;
  pillarRate: number;
  pctPillar: number;
  pillarMean: number;
  hiddenPreRate: number;
  hiddenPreMean: number;
  meanNichesPre: number;
  hiddenPostRate: number;
  hiddenPostMean: number;
  meanNichesPost: number;
  thornsTiles: number;
  waveA: string;
  waveB: string;
  waveAAnimals: number[];
  waveBAnimals: number[];
  meanWaveHp: number;
  meanRoosters: number;
  note: string;
}

export interface ChestCardCountingRow {
  drawsSeen: number;
  chestsSeen: number;
  nonChestsSeen: number;
  pNextChest: number;
  evStage12: number;
  evStage3: number;
  signal: string;
}

export interface TheoremsData {
  scoutingBenchmarks: ScoutingBenchmarkRow[];
  blindFireMatrix: BlindFireMatrixData;
  zoneAtlas: ZoneAtlasRow[];
  chestCardCounting: ChestCardCountingRow[];
}

export interface MythEntry {
  id: number;
  topic: string;
  claim: string;
  v110Truth: string;
  traceIds: string[];
}

export interface CincoData {
  meta: WikiMeta;
  effects: EffectEntry[];
  sampling: SamplingConstraints;
  animals: AnimalEntry[];
  animalUpgrades: AnimalUpgradeEntry[];
  artifacts: ArtifactEntry[];
  items: ItemEntry[];
  prose?: Record<string, { pt: string; en: string } | string>;
  theoremsData: TheoremsData;
  myths: MythEntry[];
}

export interface ZoneSpriteInfo {
  id: number;
  namePt: string;
  nameEn: string;
  floor: string;
  wall: string;
  wallCorner: string;
  wallThick: string;
  floorColor: string;
  accent: string;
  surface: string;
  border: string;
}

export interface SoundMap {
  click?: string;
  cast?: string;
  treasure?: string;
  heal?: string;
  identify?: string;
  forget?: string;
  exit?: string;
  secret?: string;
  win?: string;
  lose?: string;
  animals?: Record<string, string>;
  animalsDie?: Record<string, string>;
  artifacts?: Record<string, string>;
  zones?: string[];
  [key: string]: string | string[] | Record<string, string> | undefined;
}

export interface SpriteMap {
  title?: string;
  title2?: string;
  wizard?: string;
  scarecrow?: string;
  animals: Record<string, string>;
  items: Record<string, string>;
  effects: Record<string, string>;
  artifacts: Record<string, string>;
  artifactIcons?: Record<string, string>;
  animalUpgrades?: Record<string, string>;
  wands: string[];
  rays: string[];
  ui: Record<string, string>;
  sounds: SoundMap;
  zones: ZoneSpriteInfo[];
}
