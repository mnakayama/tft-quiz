export type TermKind = 'champion' | 'item' | 'trait';

export interface Champion {
  name: string;
  cost: number;
  traits: string[];
  role: string;
  range: number | null;
  ability: { name: string; description: string };
  icon: string;
}

export interface Trait {
  name: string;
  tiers: number[];
  description: string;
  icon: string;
}

export interface Item {
  name: string;
  kind: 'component' | 'completed' | 'emblem';
  recipe: string[];
  stats: string[];
  description: string;
  icon: string;
  trait?: string;
}

export interface GameData {
  set: string;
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
