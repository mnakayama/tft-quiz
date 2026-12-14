import { useEffect, useState } from 'react';
import { game, termIcon, termName } from '../data/game';
import type { TermKind } from '../types';
import type { TermRef } from './TermContext';
import itemNotes from '../data/item-notes.json';

const notes = itemNotes as Record<string, { usage: string }>;

interface Props {
  term: TermRef;
  onClose: () => void;
}

/** 用語の説明カード。カードの中の用語を押すと、同じカードの中で説明を切り替える */
export function TermCard({ term, onClose }: Props) {
  const [history, setHistory] = useState<TermRef[]>([term]);
  useEffect(() => setHistory([term]), [term]);
  const current = history[history.length - 1];
  const go = (next: TermRef) => setHistory((h) => [...h, next]);
  const back = () => setHistory((h) => (h.length > 1 ? h.slice(0, -1) : h));

  return (
    <div className="term-card">
      <div className="term-card__header">
        {history.length > 1 && (
          <button type="button" className="term-card__nav" onClick={back}>
            ← 戻る
          </button>
        )}
        <button type="button" className="term-card__nav term-card__close" onClick={onClose}>
          閉じる
        </button>
      </div>
      <CardBody term={current} go={go} />
    </div>
  );
}

function Chip({ kind, slug, go }: { kind: TermKind; slug: string; go: (t: TermRef) => void }) {
  const icon = termIcon(kind, slug);
  const cost = kind === 'champion' ? game.champions[slug]?.cost : undefined;
  return (
    <button type="button" className={`term term--${kind} term--chip`} onClick={() => go({ kind, slug })}>
      {icon && <img className={`term__icon term__icon--${kind} ${cost ? `cost-${cost}` : ''}`} src={icon} alt="" />}
      <span className="term__name">{termName(kind, slug)}</span>
    </button>
  );
}

function Title({ kind, slug, sub }: { kind: TermKind; slug: string; sub: React.ReactNode }) {
  const icon = termIcon(kind, slug);
  const cost = kind === 'champion' ? game.champions[slug]?.cost : undefined;
  return (
    <div className="term-card__title">
      {icon && <img className={`term-card__icon term__icon--${kind} ${cost ? `cost-${cost}` : ''}`} src={icon} alt="" />}
      <div>
        <div className="term-card__name">{termName(kind, slug)}</div>
        <div className="term-card__sub">{sub}</div>
      </div>
    </div>
  );
}

function Description({ text }: { text: string }) {
  if (!text) return null;
  const hasUnknown = text.includes('（数値）');
  return (
    <>
      <p className="term-card__text">
        {text.split('（数値）').map((part, index) => (
          <span key={index}>
            {index > 0 && <span className="term-card__unknown">（数値）</span>}
            {part}
          </span>
        ))}
      </p>
      {hasUnknown && <p className="term-card__note">「（数値）」の部分は、ゲーム内の説明で確認してください。</p>}
    </>
  );
}

function CardBody({ term, go }: { term: TermRef; go: (t: TermRef) => void }) {
  if (term.kind === 'champion') {
    const champion = game.champions[term.slug];
    if (!champion) return <p>説明が見つかりません。</p>;
    return (
      <>
        <Title
          kind="champion"
          slug={term.slug}
          sub={
            <span className="term-card__badges">
              <span className={`cost-badge cost-${champion.cost}`}>{champion.cost}コスト</span>
              {champion.role && <span className="plain-badge">{champion.role}</span>}
              {champion.range !== null && <span className="plain-badge">射程{champion.range}マス</span>}
            </span>
          }
        />
        {champion.traits.length > 0 && (
          <>
            <h4 className="term-card__heading">特性</h4>
            <div className="term-card__chips">
              {champion.traits.map((t) => (
                <Chip key={t} kind="trait" slug={t} go={go} />
              ))}
            </div>
          </>
        )}
        {champion.ability.name && (
          <>
            <h4 className="term-card__heading">スキル：{champion.ability.name}</h4>
            <Description text={champion.ability.description} />
            <p className="term-card__note">数値は「★1/★2/★3」の順に並んでいます。</p>
          </>
        )}
      </>
    );
  }

  if (term.kind === 'item') {
    const item = game.items[term.slug];
    if (!item) return <p>説明が見つかりません。</p>;
    const usedIn =
      item.kind === 'component'
        ? Object.entries(game.items).filter(([, other]) => other.recipe.includes(term.slug))
        : [];
    const kindLabel =
      item.kind === 'component' ? '素材アイテム' : item.kind === 'emblem' ? '紋章（特性を得るアイテム）' : '完成アイテム';
    const usage = notes[term.slug]?.usage;
    return (
      <>
        <Title kind="item" slug={term.slug} sub={kindLabel} />
        {item.recipe.length === 2 && (
          <>
            <h4 className="term-card__heading">合成レシピ</h4>
            <div className="term-card__recipe">
              <Chip kind="item" slug={item.recipe[0]} go={go} />
              <span className="term-card__plus">＋</span>
              <Chip kind="item" slug={item.recipe[1]} go={go} />
            </div>
          </>
        )}
        {usage && (
          <>
            <h4 className="term-card__heading">誰に持たせるか</h4>
            <p className="term-card__text">{usage}</p>
          </>
        )}
        {item.stats.length > 0 && (
          <>
            <h4 className="term-card__heading">能力値</h4>
            <ul className="term-card__stats">
              {item.stats.map((s) => (
                <li key={s}>{s}</li>
              ))}
            </ul>
          </>
        )}
        {item.description && (
          <>
            <h4 className="term-card__heading">効果</h4>
            <Description text={item.description} />
          </>
        )}
        {item.changedInPatch && (
          <p className="term-card__note">
            パッチ19.1で効果が大きく変わったアイテムです。数値と効果は、ゲーム内の説明で確認してください。
          </p>
        )}
        {!item.changedInPatch && item.kind !== 'component' && item.stats.length > 0 && (
          <p className="term-card__note">
            能力値と効果は、全セット共通のアイテムデータから表示しています。今のパッチでは数値が違うことがあります。
          </p>
        )}
        {usedIn.length > 0 && (
          <>
            <h4 className="term-card__heading">この素材から作れるアイテム</h4>
            <table className="term-card__usedin">
              <thead>
                <tr>
                  <th>組み合わせる素材</th>
                  <th>できるアイテム</th>
                </tr>
              </thead>
              <tbody>
                {usedIn.map(([slug, other]) => {
                  const partner = other.recipe[0] === term.slug ? other.recipe[1] : other.recipe[0];
                  return (
                    <tr key={slug}>
                      <td>
                        <Chip kind="item" slug={partner} go={go} />
                      </td>
                      <td>
                        <Chip kind="item" slug={slug} go={go} />
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </>
        )}
      </>
    );
  }

  const trait = game.traits[term.slug];
  if (!trait) return <p>説明が見つかりません。</p>;
  const members = Object.entries(game.champions)
    .filter(([, c]) => c.traits.includes(term.slug))
    .sort(([, a], [, b]) => a.cost - b.cost);
  const sub = trait.unique
    ? '特性（1体だけが持つ特性）'
    : trait.tiers.length > 0
      ? `特性・発動する人数 ${trait.tiers.join(' / ')}`
      : '特性';
  return (
    <>
      <Title kind="trait" slug={term.slug} sub={sub} />
      <Description text={trait.description} />
      {trait.levels.length > 0 && (
        <ul className="term-card__levels">
          {trait.levels.map((level) => (
            <li key={level}>{level}</li>
          ))}
        </ul>
      )}
      {members.length > 0 && (
        <>
          <h4 className="term-card__heading">この特性を持つチャンピオン</h4>
          <div className="term-card__chips">
            {members.map(([slug]) => (
              <Chip key={slug} kind="champion" slug={slug} go={go} />
            ))}
          </div>
        </>
      )}
    </>
  );
}
