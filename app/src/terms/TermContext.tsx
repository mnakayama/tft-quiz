import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import type { ReactNode } from 'react';
import type { TermKind } from '../types';
import { TermCard } from './TermCard';

export interface TermRef {
  kind: TermKind;
  slug: string;
}

interface OpenState {
  term: TermRef;
  anchor: DOMRect | null;
  /** hover: マウスを離すと閉じる。pinned: 閉じるまで表示し続ける */
  mode: 'hover' | 'pinned';
}

interface TermContextValue {
  canHover: boolean;
  hoverOpen: (term: TermRef, anchor: HTMLElement) => void;
  hoverClose: () => void;
  pinOpen: (term: TermRef, anchor: HTMLElement | null) => void;
}

const TermContext = createContext<TermContextValue | null>(null);

const HOVER_QUERY = '(hover: hover) and (pointer: fine)';
const CARD_WIDTH = 340;
const GAP = 8;

export function TermProvider({ children }: { children: ReactNode }) {
  const [canHover, setCanHover] = useState(() => window.matchMedia(HOVER_QUERY).matches);
  const [open, setOpen] = useState<OpenState | null>(null);
  const closeTimer = useRef<number | null>(null);

  useEffect(() => {
    const query = window.matchMedia(HOVER_QUERY);
    const update = () => setCanHover(query.matches);
    query.addEventListener('change', update);
    return () => query.removeEventListener('change', update);
  }, []);

  const cancelClose = useCallback(() => {
    if (closeTimer.current !== null) {
      window.clearTimeout(closeTimer.current);
      closeTimer.current = null;
    }
  }, []);

  const close = useCallback(() => {
    cancelClose();
    setOpen(null);
  }, [cancelClose]);

  const hoverOpen = useCallback(
    (term: TermRef, anchor: HTMLElement) => {
      cancelClose();
      setOpen((current) =>
        current?.mode === 'pinned' ? current : { term, anchor: anchor.getBoundingClientRect(), mode: 'hover' },
      );
    },
    [cancelClose],
  );

  const hoverClose = useCallback(() => {
    cancelClose();
    closeTimer.current = window.setTimeout(() => {
      setOpen((current) => (current?.mode === 'hover' ? null : current));
    }, 150);
  }, [cancelClose]);

  const pinOpen = useCallback(
    (term: TermRef, anchor: HTMLElement | null) => {
      cancelClose();
      setOpen({ term, anchor: anchor ? anchor.getBoundingClientRect() : null, mode: 'pinned' });
    },
    [cancelClose],
  );

  // Esc キーで閉じる。スクロールしたら位置がずれるので閉じる（PC のみ）
  useEffect(() => {
    if (!open) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') close();
    };
    const onScroll = () => {
      if (canHover) close();
    };
    window.addEventListener('keydown', onKey);
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => {
      window.removeEventListener('keydown', onKey);
      window.removeEventListener('scroll', onScroll);
    };
  }, [open, close, canHover]);

  const value = useMemo(
    () => ({ canHover, hoverOpen, hoverClose, pinOpen }),
    [canHover, hoverOpen, hoverClose, pinOpen],
  );

  return (
    <TermContext.Provider value={value}>
      {children}
      {open && canHover && open.anchor && (
        <>
          {open.mode === 'pinned' && <div className="term-backdrop term-backdrop--clear" onClick={close} />}
          <div
            className="term-popover"
            style={popoverPosition(open.anchor)}
            onMouseEnter={cancelClose}
            onMouseLeave={open.mode === 'hover' ? hoverClose : undefined}
            role="dialog"
          >
            <TermCard term={open.term} onClose={close} />
          </div>
        </>
      )}
      {open && (!canHover || !open.anchor) && (
        <>
          <div className="term-backdrop" onClick={close} />
          <div className="term-sheet" role="dialog" aria-modal="true">
            <TermCard term={open.term} onClose={close} />
          </div>
        </>
      )}
    </TermContext.Provider>
  );
}

function popoverPosition(anchor: DOMRect): React.CSSProperties {
  const width = Math.min(CARD_WIDTH, window.innerWidth - GAP * 2);
  const left = Math.min(Math.max(GAP, anchor.left), window.innerWidth - width - GAP);
  const spaceBelow = window.innerHeight - anchor.bottom;
  if (spaceBelow >= 260 || spaceBelow >= anchor.top) {
    return { left, top: anchor.bottom + GAP, width, maxHeight: spaceBelow - GAP * 2 };
  }
  return { left, bottom: window.innerHeight - anchor.top + GAP, width, maxHeight: anchor.top - GAP * 2 };
}

export function useTerms(): TermContextValue {
  const value = useContext(TermContext);
  if (!value) throw new Error('TermProvider の内側で使ってください');
  return value;
}
