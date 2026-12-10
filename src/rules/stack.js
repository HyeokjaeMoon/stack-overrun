/* 스택 구성 규칙(그리기 없음). 화면·상점·실행기가 같은 규칙을 쓴다.
 * 한 줄 = 시작 블록에서 선으로 이어진 나무. 최대 3줄, 줄마다 6칸(시작 포함), 메모리 12.
 * 줄은 { ids, up } 로 적는다. ids 는 실행 순서, up[i] 는 i 번 블록에 선을 보낸 블록의 번호.
 * up 이 없으면 위에서 아래로 한 줄로 이은 것(up[i] = i - 1)이다.
 * 바꾸기와 조건은 "선을 따라 다음에 만나는 동작"에 붙는다. 갈라지기 전에 있으면 갈라진 모든 쪽에 붙는다.
 * 줄 전체형 바꾸기(최적화 컴파일러, 무한 재귀)는 위치와 상관없다. */
import { BY_ID, RARITY } from '../blocks/table.js';
import { combosOf } from './combos.js';

export const MAX_LINES = 4;
export const SLOTS = 6;
export const MEMORY = 12;
/* '메모리 크기' 스탯만큼 한도가 늘어난다 */
let memoryBonus = 0;
export const setMemoryBonus = (n) => { memoryBonus = n; };
export const memoryLimit = () => MEMORY + memoryBonus;

export const memoryOf = (ids) => ids.reduce((n, id) => n + RARITY[BY_ID[id].rar].mem, 0);

/* ids 줄의 index 자리에 id 를 끼울 수 있는가. 반환: '' 이면 가능, 아니면 이유 */
export function insertError(ids, id, index = ids.length) {
  const b = BY_ID[id];
  if (!b) return 'unknown';
  if (!ids.length) return b.cat === 'start' ? '' : 'need-start';
  if (b.cat === 'start') return 'start-on-top';
  if (index < 1) return 'start-on-top';
  if (ids.length >= SLOTS) return 'slots';
  if (memoryOf(ids) + RARITY[b.rar].mem > memoryLimit()) return 'memory';
  return '';
}

/* 판 전체에서 '1개만' 블록이 이미 있는가(스택 + 보관함) */
export function uniqueTaken(lines, storage, id) {
  if (!BY_ID[id]?.unique) return false;
  return lines.some((l) => l.includes(id)) || storage.includes(id);
}

export const chainUp = (ids) => ids.map((_, i) => i - 1);
export const toLine = (l) => (Array.isArray(l) ? { ids: l.slice(), up: chainUp(l) } : { ids: l.ids.slice(), up: l.up ? l.up.slice() : chainUp(l.ids) });

/* 줄 하나를 실행 순서표로 바꾼다. */
export function compileLine(ids, up = chainUp(ids)) {
  const start = BY_ID[ids[0]];
  const units = [];
  const lineMods = [];
  const used = new Set();
  ids.forEach((id, slot) => {
    const b = BY_ID[id];
    if (b.cat === 'mod' && b.on === 'line') { lineMods.push(b); used.add(slot); }
    if (b.cat !== 'action') return;
    // 선을 거슬러 올라가며 앞 동작(또는 시작)을 만날 때까지의 바꾸기·조건을 모은다
    const mods = [], conds = [];
    for (let p = up[slot]; p > 0 && BY_ID[ids[p]].cat !== 'action'; p = up[p]) {
      const m = BY_ID[ids[p]];
      if (m.cat === 'cond') { conds.unshift(m); used.add(p); }
      else if (m.on !== 'line' && (m.on === 'any' || m.on.includes(b.type))) { mods.unshift(m); used.add(p); }
    }
    units.push({ act: b, slot, mods, conds });
  });
  const unused = [];   // 붙을 동작이 없거나 맞지 않아 아무 일도 하지 않는 블록
  const unusedAt = []; // 그 블록들의 번호
  ids.forEach((id, i) => {
    const cat = BY_ID[id].cat;
    if ((cat === 'mod' || cat === 'cond') && !used.has(i)) { unused.push(id); unusedAt.push(i); }
  });
  const blocks = ids.map((id) => BY_ID[id]);
  const normals = blocks.filter((b) => b.rar === 'N').length;
  const kinds = new Set(blocks.map((b) => b.rar)).size;
  // 블록 무게: 넣을수록 주기가 길어진다(시작 블록 제외)
  let weight = blocks.slice(1).reduce((s, b) => s + RARITY[b.rar].weight, 0) * (start.weight_mult || 1);
  weight += blocks.reduce((s, b) => s + (b.line_cycle || 0), 0);
  let cycleMult = 1;
  for (const u of units) {
    for (const c of u.conds) if (c.test === 'balance' && kinds >= c.need_kinds) cycleMult = c.cycle_mult;
  }
  return { combos: combosOf(units), ids, up, unused, unusedAt, start, units, lineMods, normals, kinds, weight: Math.max(0, weight), cycleMult };
}

const TYPE_NAME = { proj: '탄', chain: '번개', beam: '빔', beamzone: '빔', area: '범위', zone: '장판', slow: '감속', summon: '소환' };

/* ids 줄의 slot 번째 블록이 작동하지 않는 이유(화면 문장) */
export function whyUnused(ids, slot, up = chainUp(ids)) {
  const b = BY_ID[ids[slot]];
  // 선을 따라 아래로 가며 처음 만나는 동작
  const under = [slot];
  let next = null;
  for (let i = slot + 1; i < ids.length && !next; i++) {
    if (!under.includes(up[i])) continue;
    under.push(i);
    if (BY_ID[ids[i]].cat === 'action') next = BY_ID[ids[i]];
  }
  if (!next) return `${b.name}: 오른쪽에 동작 블록을 이어야 작동합니다`;
  const kinds = [...new Set((Array.isArray(b.on) ? b.on : []).map((t) => TYPE_NAME[t] || t))].join('·');
  return `${b.name}: ${next.name}에는 붙지 않습니다 (${kinds} 동작에만)`;
}

/* 이 줄의 실행 간격(초). 사건형 시작 블록은 최소 간격이다. */
export function linePeriod(line, { hpRatio = 1, crowd = 0 } = {}) {
  const s = line.start;
  if (s.kind === 'timer') {
    let p = s.period;
    if (s.overclock && line.normals < s.need_normals) p = 1.2;
    if (s.low_period && hpRatio <= 0.5) p = s.low_period;
    if (s.crowd_period && crowd >= 100) p = s.crowd_period;
    return Math.max(0.1, (p + line.weight) * line.cycleMult);
  }
  return Math.max(1 / (s.cap || 1), 0.15 + line.weight);
}
