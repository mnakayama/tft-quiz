import type { GameData, TermKind } from '../types';
import rawGame from './game.json';

export const game = rawGame as unknown as GameData;

/** CommunityDragon の画像パスを、手元に保存した画像の URL に変換する */
export function iconUrl(path: string): string {
  return `${import.meta.env.BASE_URL}icons/${path.toLowerCase().replace(/\.tex$/, '.png')}`;
}

export function termName(kind: TermKind, slug: string): string {
  const table = kind === 'champion' ? game.champions : kind === 'item' ? game.items : game.traits;
  return table[slug]?.name ?? slug;
}

export function termIcon(kind: TermKind, slug: string): string | null {
  const table = kind === 'champion' ? game.champions : kind === 'item' ? game.items : game.traits;
  const icon = table[slug]?.icon;
  return icon ? iconUrl(icon) : null;
}
