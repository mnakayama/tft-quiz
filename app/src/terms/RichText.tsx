import { Fragment } from 'react';
import type { TermKind } from '../types';
import { Term } from './Term';

const TOKEN = /\{\{(champion|item|trait):([a-z0-9_]+)\}\}/g;

interface Props {
  text: string;
  /** false のとき、用語の説明を開けないようにする（答えが分かってしまう問題のため） */
  interactive?: boolean;
}

/** `{{item:infinity_edge}}` のような書き方を、説明を開ける用語に変換して表示する */
export function RichText({ text, interactive = true }: Props) {
  const lines = text.split('\n');
  return (
    <>
      {lines.map((line, lineIndex) => (
        <Fragment key={lineIndex}>
          {lineIndex > 0 && <br />}
          {renderLine(line, interactive)}
        </Fragment>
      ))}
    </>
  );
}

function renderLine(line: string, interactive: boolean) {
  const parts: React.ReactNode[] = [];
  let last = 0;
  for (const match of line.matchAll(TOKEN)) {
    const index = match.index ?? 0;
    if (index > last) parts.push(line.slice(last, index));
    parts.push(
      <Term key={index} kind={match[1] as TermKind} slug={match[2]} interactive={interactive} />,
    );
    last = index + match[0].length;
  }
  if (last < line.length) parts.push(line.slice(last));
  return parts;
}
