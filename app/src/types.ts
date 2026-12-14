export type TermKind = 'champion' | 'item' | 'trait';

export interface Champion {
  name: string;
  cost: number;
  traits: string[];
  /** 役割（例: 魔力キャスター） */
  role: string;
  range: number | null;
  ability: { name: string; description: string };
  icon: string;
}

export interface Trait {
  name: string;
  /** チャンピオン1体だけが持つ特性 */
  unique: boolean;
  /** 効果が発動する人数 */
  tiers: number[];
  description: string;
  /** 発動する人数ごとの効果 */
  levels: string[];
  icon: string;
}

export interface Item {
  name: string;
  kind: 'component' | 'completed' | 'emblem';
  recipe: string[];
  stats: string[];
  description: string;
  /** 今のパッチで効果が大きく変わったため、説明を表示しないアイテム */
  changedInPatch: boolean;
  icon: string;
}

export interface GameData {
  set: string;
  patch: string;
  source: string;
  champions: Record<string, Champion>;
  traits: Record<string, Trait>;
  items: Record<string, Item>;
}

export type Category =
  | 'item_recipe'
  | 'champion_cost'
  | 'champion_trait'
  | 'economy'
  | 'leveling'
  | 'positioning'
  | 'item_usage';

export interface Choice {
  id: string;
  text: string;
}

export interface Situation {
  stage?: string;
  level?: number;
  gold?: number;
  hp?: number;
  note?: string;
}

export interface Explanation {
  conclusion: string;
  /** 知識問題：実戦での使いどころ */
  usage?: string;
  /** 判断問題：判断基準 */
  principle?: string;
  /** 誤答の選択肢 ID → 説明 */
  wrongChoices?: Record<string, string>;
}

export interface Question {
  id: string;
  level: 1 | 2 | 3;
  category: Category;
  type: 'knowledge' | 'judgment';
  situation?: Situation;
  question: string;
  choices: Choice[];
  answer: string;
  explanation: Explanation;
}
