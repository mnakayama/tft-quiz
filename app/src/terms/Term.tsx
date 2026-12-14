import { useRef } from 'react';
import type { TermKind } from '../types';
import { game, termIcon, termName } from '../data/game';
import { useTerms } from './TermContext';

interface Props {
  kind: TermKind;
  slug: string;
  /** false のときは名前とアイコンだけを表示し、説明は開かない */
  interactive: boolean;
}

export function Term({ kind, slug, interactive }: Props) {
  const ref = useRef<HTMLSpanElement>(null);
  const { canHover, hoverOpen, hoverClose, pinOpen } = useTerms();
  const name = termName(kind, slug);
  const icon = termIcon(kind, slug);
  // コストの色は答えのヒントになるので、説明を開ける状態のときだけ付ける
  const cost = kind === 'champion' ? game.champions[slug]?.cost : undefined;
  const costClass = interactive && cost ? `cost-${cost}` : '';
  const content = (
    <>
      {icon && (
        <img
          className={`term__icon term__icon--${kind} ${costClass}`}
          src={icon}
          alt=""
          loading="lazy"
        />
      )}
      <span className="term__name">{name}</span>
    </>
  );

  if (!interactive) {
    return (
      <span className={`term term--${kind} term--static`} ref={ref}>
        {content}
      </span>
    );
  }

  return (
    <span
      className={`term term--${kind}`}
      ref={ref}
      role="button"
      tabIndex={0}
      aria-label={`${name}の説明を見る`}
      onMouseEnter={canHover ? () => ref.current && hoverOpen({ kind, slug }, ref.current) : undefined}
      onMouseLeave={canHover ? hoverClose : undefined}
      onClick={(event) => {
        event.stopPropagation();
        pinOpen({ kind, slug }, ref.current);
      }}
      onKeyDown={(event) => {
        if (event.key === 'Enter' || event.key === ' ') {
          event.preventDefault();
          event.stopPropagation();
          pinOpen({ kind, slug }, ref.current);
        }
      }}
    >
      {content}
    </span>
  );
}
