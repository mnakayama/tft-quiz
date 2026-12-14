import { useState } from 'react';
import type { Question } from '../types';
import { RichText } from '../terms/RichText';

interface Props {
  questions: Question[];
  onFinish: () => void;
}

export function Quiz({ questions, onFinish }: Props) {
  const [index, setIndex] = useState(0);
  const [selected, setSelected] = useState<string | null>(null);
  const question = questions[index];
  const answered = selected !== null;
  const isLast = index === questions.length - 1;
  // 知識問題は、説明を見ると答えが分かってしまうため、回答するまで説明を開けない
  const termsOpen = answered || question.type === 'judgment';

  const next = () => {
    if (isLast) {
      onFinish();
      return;
    }
    setIndex(index + 1);
    setSelected(null);
    window.scrollTo({ top: 0 });
  };

  return (
    <div className="quiz">
      <div className="quiz__progress">
        <span>
          {index + 1}問目 / 全{questions.length}問
        </span>
        <button type="button" className="link-button" onClick={onFinish}>
          やめる
        </button>
      </div>

      {question.situation && <SituationBox situation={question.situation} />}

      <h2 className="quiz__question">
        <RichText text={question.question} interactive={termsOpen} />
      </h2>

      {!answered && question.type === 'knowledge' && (
        <p className="quiz__hint">回答すると、アイテムやチャンピオンの名前を押して説明を見られます。</p>
      )}

      <ol className="choices">
        {question.choices.map((choice) => {
          const isAnswer = choice.id === question.answer;
          const isSelected = choice.id === selected;
          const state = !answered ? '' : isAnswer ? 'choice--correct' : isSelected ? 'choice--wrong' : 'choice--dim';
          return (
            <li key={choice.id}>
              <div
                className={`choice ${state}`}
                role="button"
                tabIndex={answered ? -1 : 0}
                aria-disabled={answered}
                onClick={() => !answered && setSelected(choice.id)}
                onKeyDown={(event) => {
                  if (!answered && (event.key === 'Enter' || event.key === ' ')) {
                    event.preventDefault();
                    setSelected(choice.id);
                  }
                }}
              >
                <span className="choice__mark">
                  {answered && isAnswer ? '正解' : answered && isSelected ? '選択' : choice.id.toUpperCase()}
                </span>
                <span className="choice__text">
                  <RichText text={choice.text} interactive={termsOpen} />
                </span>
              </div>
            </li>
          );
        })}
      </ol>

      {answered && <ExplanationView question={question} selected={selected} />}

      {answered && (
        <button type="button" className="primary-button" onClick={next}>
          {isLast ? '終わる' : '次の問題へ'}
        </button>
      )}
    </div>
  );
}

function SituationBox({ situation }: { situation: NonNullable<Question['situation']> }) {
  const items: [string, string][] = [];
  if (situation.stage) items.push(['ステージ', situation.stage]);
  if (situation.level !== undefined) items.push(['レベル', String(situation.level)]);
  if (situation.gold !== undefined) items.push(['所持ゴールド', String(situation.gold)]);
  if (situation.hp !== undefined) items.push(['HP（プレイヤーの体力）', String(situation.hp)]);
  return (
    <section className="situation" aria-label="状況">
      <h3 className="situation__title">状況</h3>
      {items.length > 0 && (
        <dl className="situation__list">
          {items.map(([label, value]) => (
            <div key={label} className="situation__item">
              <dt>{label}</dt>
              <dd>{value}</dd>
            </div>
          ))}
        </dl>
      )}
      {situation.note && (
        <p className="situation__note">
          <RichText text={situation.note} />
        </p>
      )}
    </section>
  );
}

function ExplanationView({ question, selected }: { question: Question; selected: string }) {
  const correct = selected === question.answer;
  const { explanation } = question;
  const answerChoice = question.choices.find((c) => c.id === question.answer);
  const wrongEntries = question.choices.filter((c) => c.id !== question.answer && explanation.wrongChoices?.[c.id]);
  // 選んだ誤答の説明を一番上に表示する
  wrongEntries.sort((a, b) => Number(b.id === selected) - Number(a.id === selected));

  return (
    <section className={`explanation ${correct ? 'explanation--correct' : 'explanation--wrong'}`}>
      <p className="explanation__result">{correct ? '正解です' : '不正解です'}</p>
      {!correct && answerChoice && (
        <p className="explanation__answer">
          正解は「<RichText text={answerChoice.text} />」です。
        </p>
      )}

      <h3 className="explanation__heading">解説</h3>
      <p>
        <RichText text={explanation.conclusion} />
      </p>

      {explanation.principle && (
        <>
          <h3 className="explanation__heading">考え方</h3>
          <p>
            <RichText text={explanation.principle} />
          </p>
        </>
      )}

      {explanation.usage && (
        <>
          <h3 className="explanation__heading">実戦での使いどころ</h3>
          <p>
            <RichText text={explanation.usage} />
          </p>
        </>
      )}

      {wrongEntries.length > 0 && (
        <>
          <h3 className="explanation__heading">
            {question.type === 'knowledge' ? 'ほかの選択肢の正体' : 'ほかの選択肢が正解ではない理由'}
          </h3>
          <ul className="explanation__wrongs">
            {wrongEntries.map((choice) => (
              <li key={choice.id} className={choice.id === selected ? 'explanation__wrong--selected' : ''}>
                <span className="explanation__wrong-label">
                  {choice.id.toUpperCase()}
                  {choice.id === selected && '（あなたの回答）'}
                </span>
                <RichText text={explanation.wrongChoices![choice.id]} />
              </li>
            ))}
          </ul>
        </>
      )}
    </section>
  );
}
