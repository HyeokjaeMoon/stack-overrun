/* 컬렉션(내가 한 번이라도 산 블록)을 브라우저에 저장하고 읽는다. 컬렉션 화면과 시뮬레이션 블록 창고가 같이 쓴다.
 * 저장이 막혀 있어도 게임은 계속된다. */
import { BY_ID } from '../blocks/table.js';

export const COLLECTION_KEY = 'stack-overrun.collection.v1';

export function readCollection() {
  try {
    const a = JSON.parse(localStorage.getItem(COLLECTION_KEY) || '[]');
    return new Set(Array.isArray(a) ? a.filter((id) => BY_ID[id]) : []);
  } catch { return new Set(); }
}

export function writeCollection(set) {
  try { localStorage.setItem(COLLECTION_KEY, JSON.stringify([...set])); } catch { /* 저장이 막혀도 게임은 계속 */ }
}
