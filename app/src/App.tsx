import { useMemo, useState } from 'react';
import { TermProvider } from './terms/TermContext';
import { Quiz } from './quiz/Quiz';
import { generateQuestions } from './questions/generate';
import { game } from './data/game';
import handWritten from './data/questions.json';
import type { Category, Question } from './types';

const QUESTIONS_PER_ROUND = 10;

const CATEGORIES: { id: Category | 'all'; label: string; description: string }[] = [
  { id: 'all', label: 'すべての問題', description: 'すべての分野から出題します' },
  { id: 'item_recipe', label: 'アイテムの合成', description: '素材アイテムを組み合わせると何ができるか' },
  { id: 'champion_cost', label: 'チャンピオンのコスト', description: 'チャンピオンが何コストか' },
  { id: 'champion_trait', label: 'チャンピオンの特性', description: 'チャンピオンがどの特性を持っているか' },
  { id: 'economy', label: 'ゴールドの管理', description: '利子の仕組みと、ゴールドの使い方' },
  { id: 'leveling', label: 'レベル上げとショップの更新', description: 'いつレベルを上げ、いつショップを更新するか' },
  { id: 'positioning', label: '配置', description: 'チャンピオンをどこに置くか' },
  { id: 'item_usage', label: 'アイテムの使い方', description: 'アイテムを誰に、いつ持たせるか' },
];

function shuffle<T>(values: T[]): T[] {
  const result = [...values];
  for (let i = result.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [result[i], result[j]] = [result[j], result[i]];
  }
  return result;
}

export default function App() {
  const [round, setRound] = useState<Question[] | null>(null);
  const allQuestions = useMemo(
    () => [...(handWritten as unknown as Question[]), ...generateQuestions(game)].filter((q) => q.level === 1),
    [],
  );

  const start = (category: Category | 'all') => {
    // 新しく出題するたびに選択肢の順番を変えるため、問題を作り直す
    const pool = [...(handWritten as unknown as Question[]), ...generateQuestions(game)].filter(
      (q) => q.level === 1 && (category === 'all' || q.category === category),
    );
    setRound(shuffle(pool).slice(0, QUESTIONS_PER_ROUND));
    window.scrollTo({ top: 0 });
  };

  return (
    <TermProvider>
      <header className="app-header">
        <div className="app-header__inner">
          <h1 className="app-title" onClick={() => setRound(null)}>
            <span className="app-title__mark" aria-hidden="true">
              TFT
            </span>
            学習クイズ
          </h1>
          <span className="patch-badge">
            セット{game.set}・パッチ{game.patch}
          </span>
        </div>
      </header>
      <main className="app-main">
        {round ? (
          <Quiz key={round.map((q) => q.id).join()} questions={round} onFinish={() => setRound(null)} />
        ) : (
          <div className="start">
            <h2 className="start__title">基本を身につけるクイズ</h2>
            <p className="start__lead">
              Iron から Gold のプレイヤー向けに、試合で役立つ基本を学べる問題を出題します。1回につき{QUESTIONS_PER_ROUND}問です。
            </p>
            <p className="start__lead">
              問題や解説に出てくるチャンピオン・アイテム・特性の名前は、押すと説明を見られます。パソコンでは、マウスを重ねるだけでも表示されます。
            </p>
            <h2 className="start__heading">出題する分野を選んでください</h2>
            <ul className="category-list">
              {CATEGORIES.map((category) => {
                const count = allQuestions.filter((q) => category.id === 'all' || q.category === category.id).length;
                if (count === 0) return null;
                return (
                  <li key={category.id}>
                    <button
                      type="button"
                      className={`category ${category.id === 'all' ? 'category--primary' : ''}`}
                      onClick={() => start(category.id)}
                    >
                      <span className="category__label">{category.label}</span>
                      <span className="category__description">{category.description}</span>
                      <span className="category__count">{count}問</span>
                    </button>
                  </li>
                );
              })}
            </ul>
          </div>
        )}
      </main>
      <footer className="app-footer">
        <p>
          ゲームデータは、Riot Games が公開している Data Dragon と CommunityDragon のデータを使っています。チャンピオンの特性は{' '}
          <a href="https://wiki.leagueoflegends.com/en-us/" rel="noopener">
            League of Legends Wiki
          </a>
          （
          <a href="https://creativecommons.org/licenses/by-sa/3.0/" rel="noopener">
            CC BY-SA 3.0
          </a>
          ）のデータを使っています。日本語のスキル説明と特性の説明は、MetaTFT が公開しているデータに含まれるゲーム内のテキストです。
        </p>
        <p>
          TFT 学習クイズは Riot Games
          の承認を受けたものではなく、Riot Games、および Riot Games
          の公式な制作や管理に関わる人々の見解や意見を反映したものではありません。Riot Games
          および関連するすべての財産は、Riot Games, Inc. の商標または登録商標です。
        </p>
      </footer>
    </TermProvider>
  );
}
