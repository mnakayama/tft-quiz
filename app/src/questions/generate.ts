// ゲームデータから知識問題（合成レシピ、コスト、特性）を自動で作る。
// 問題文は .claude/skills/japanese-writing/SKILL.md の決まりに従う。

import type { Choice, GameData, Question } from '../types';
import itemNotes from '../data/item-notes.json';

const notes = itemNotes as Record<string, { usage: string }>;
const CHOICE_IDS = ['a', 'b', 'c', 'd'];

function shuffle<T>(values: T[], random: () => number): T[] {
  const result = [...values];
  for (let i = result.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [result[i], result[j]] = [result[j], result[i]];
  }
  return result;
}

function pickDistinct<T>(pool: T[], count: number, random: () => number): T[] {
  return shuffle(pool, random).slice(0, count);
}

function toChoices(values: string[], random: () => number): { choices: Choice[]; ids: string[] } {
  const shuffled = shuffle(values, random);
  return {
    choices: shuffled.map((text, index) => ({ id: CHOICE_IDS[index], text })),
    ids: shuffled,
  };
}

/** 「素材A＋素材Bを合成すると何になりますか？」 */
function recipeQuestions(data: GameData, random: () => number): Question[] {
  const craftable = Object.entries(data.items).filter(([, item]) => item.kind !== 'component');
  return craftable.map(([slug, item]) => {
    const [first, second] = item.recipe;
    // 誤答は、同じ素材を1つ使うアイテムから選ぶ（紛らわしいものを選ぶ）
    const similar = craftable
      .filter(([other, otherItem]) => other !== slug && otherItem.recipe.some((c) => c === first || c === second))
      .map(([other]) => other);
    // 紛らわしいアイテムが3つに足りないときは、ほかの完成アイテムで補う
    const others = craftable.map(([other]) => other).filter((other) => other !== slug && !similar.includes(other));
    const wrongs = [...pickDistinct(similar, 3, random), ...pickDistinct(others, 3, random)].slice(0, 3);
    const { choices, ids } = toChoices([slug, ...wrongs].map((s) => `{{item:${s}}}`), random);
    const answer = CHOICE_IDS[ids.indexOf(`{{item:${slug}}}`)];

    const wrongChoices: Record<string, string> = {};
    ids.forEach((text, index) => {
      const otherSlug = text.slice('{{item:'.length, -2);
      if (otherSlug === slug) return;
      const [a, b] = data.items[otherSlug].recipe;
      wrongChoices[CHOICE_IDS[index]] = `{{item:${otherSlug}}}は、{{item:${a}}}と{{item:${b}}}で作ります。`;
    });

    const usage = notes[slug]?.usage;

    return {
      id: `recipe-${slug}`,
      level: 1,
      category: 'item_recipe',
      type: 'knowledge',
      question:
        first === second
          ? `{{item:${first}}}を2つ合成すると、どのアイテムになりますか？`
          : `{{item:${first}}}と{{item:${second}}}を合成すると、どのアイテムになりますか？`,
      choices,
      answer,
      explanation: {
        conclusion:
          first === second
            ? `{{item:${first}}}を2つ合成すると、{{item:${slug}}}になります。`
            : `{{item:${first}}}と{{item:${second}}}を合成すると、{{item:${slug}}}になります。`,
        usage,
        wrongChoices,
      },
    } satisfies Question;
  });
}

/** 「チャンピオンXのコストはいくつですか？」 */
function costQuestions(data: GameData): Question[] {
  const costs = [...new Set(Object.values(data.champions).map((c) => c.cost))].sort((a, b) => a - b);
  const ids = 'abcdefgh'.split('');
  return Object.entries(data.champions).map(([slug, champion]) => {
    const sameCost = Object.entries(data.champions)
      .filter(([other, c]) => other !== slug && c.cost === champion.cost)
      .slice(0, 4)
      .map(([other]) => `{{champion:${other}}}`);
    return {
      id: `cost-${slug}`,
      level: 1,
      category: 'champion_cost',
      type: 'knowledge',
      question: `{{champion:${slug}}}のコストはいくつですか？`,
      choices: costs.map((cost, index) => ({ id: ids[index], text: `${cost}コスト` })),
      answer: ids[costs.indexOf(champion.cost)],
      explanation: {
        conclusion: `{{champion:${slug}}}は${champion.cost}コストのチャンピオンです。`,
        usage:
          sameCost.length > 0
            ? `同じ${champion.cost}コストのチャンピオンには、${sameCost.join('、')}などがいます。`
            : undefined,
      },
    } satisfies Question;
  });
}

/** 「チャンピオンXが持つ特性はどれですか？」 */
function traitQuestions(data: GameData, random: () => number): Question[] {
  const entries = Object.entries(data.champions);
  const traitText = (traits: string[]) => traits.map((t) => `{{trait:${t}}}`).join('と');
  const key = (traits: string[]) => [...traits].sort().join(',');

  return entries
    .filter(([, champion]) => champion.traits.length >= 2)
    .map(([slug, champion]) => {
      // 誤答は、特性を1つ共有する別のチャンピオンの特性の組み合わせから選ぶ
      const candidates = entries.filter(
        ([other, c]) =>
          other !== slug &&
          c.traits.length >= 2 &&
          key(c.traits) !== key(champion.traits) &&
          c.traits.some((t) => champion.traits.includes(t)),
      );
      const fallback = entries.filter(
        ([other, c]) => other !== slug && c.traits.length >= 2 && key(c.traits) !== key(champion.traits),
      );
      const seen = new Set<string>([key(champion.traits)]);
      const wrongs: [string, string[]][] = [];
      for (const [other, c] of [...shuffle(candidates, random), ...shuffle(fallback, random)]) {
        if (wrongs.length === 3) break;
        if (seen.has(key(c.traits))) continue;
        seen.add(key(c.traits));
        wrongs.push([other, c.traits]);
      }

      const options: [string, string[]][] = [[slug, champion.traits], ...wrongs];
      const shuffled = shuffle(options, random);
      const choices = shuffled.map(([, traits], index) => ({ id: CHOICE_IDS[index], text: traitText(traits) }));
      const answer = CHOICE_IDS[shuffled.findIndex(([s]) => s === slug)];
      const wrongChoices: Record<string, string> = {};
      shuffled.forEach(([other], index) => {
        if (other !== slug) {
          wrongChoices[CHOICE_IDS[index]] = `この組み合わせは{{champion:${other}}}の特性です。`;
        }
      });

      return {
        id: `trait-${slug}`,
        level: 1,
        category: 'champion_trait',
        type: 'knowledge',
        question: `{{champion:${slug}}}が持っている特性の組み合わせはどれですか？`,
        choices,
        answer,
        explanation: {
          conclusion: `{{champion:${slug}}}は、${traitText(champion.traits)}の特性を持っています。`,
          wrongChoices,
        },
      } satisfies Question;
    });
}

export function generateQuestions(data: GameData, random: () => number = Math.random): Question[] {
  return [...recipeQuestions(data, random), ...costQuestions(data), ...traitQuestions(data, random)];
}
