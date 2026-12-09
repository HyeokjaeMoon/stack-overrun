/* 스택 구성 규칙(그리기 없음). 화면·상점·실행기가 같은 규칙을 쓴다.
 * 한 줄 = [시작 블록, 블록, ...]. 최대 3줄, 줄마다 6칸(시작 포함), 메모리 12.
 * 바꾸기와 조건은 "바로 아래에 오는 동작"에 붙는다. 줄 전체형 바꾸기(최적화 컴파일러, 무한 재귀)는 위치와 상관없다. */
import { BY_ID, RARITY } from '../blocks/table.js';

export const MAX_LINES = 3;
export const SLOTS = 6;
export const MEMORY = 12;

export const memoryOf = (ids) => ids.reduce((n, id) => n + RARITY[BY_ID[id].rar].mem, 0);

/* ids 줄의 index 자리에 id 를 끼울 수 있는가. 반환: '' 이면 가능, 아니면 이유 */
export function insertError(ids, id, index = ids.length) {
  const b = BY_ID[id];
  if (!b) return 'unknown';
  if (!ids.length) return b.cat === 'start' ? '' : 'need-start';
  if (b.cat === 'start') return 'start-on-top';
  if (index < 1) return 'start-on-top';
  if (ids.length >= SLOTS) return 'slots';
  if (memoryOf(ids) + RARITY[b.rar].mem > MEMORY) return 'memory';
  return '';
}

/* 판 전체에서 '1개만' 블록이 이미 있는가(스택 + 보관함) */
export function uniqueTaken(lines, storage, id) {
  if (!BY_ID[id]?.unique) return false;
  return lines.some((l) => l.includes(id)) || storage.includes(id);
}

/* 줄 하나를 실행 순서표로 바꾼다. */
export function compileLine(ids) {
  const start = BY_ID[ids[0]];
  const units = [];
  const lineMods = [];
  let mods = [], conds = [];
  const unused = [];   // 붙을 동작이 없거나 맞지 않아 아무 일도 하지 않는 블록
  const unusedAt = []; // 그 블록들이 있는 칸 번호
  for (let slot = 1; slot < ids.length; slot++) {
    const b = BY_ID[ids[slot]];
    if (b.cat === 'cond') conds.push({ b, slot });
    else if (b.cat === 'mod') {
      if (b.on === 'line') lineMods.push(b);
      else mods.push({ b, slot });
    } else if (b.cat === 'action') {
      const applies = (m) => m.b.on === 'any' || m.b.on.includes(b.type);
      for (const m of mods.filter((x) => !applies(x))) { unused.push(m.b.id); unusedAt.push(m.slot); }
      units.push({ act: b, slot, mods: mods.filter(applies).map((m) => m.b), conds: conds.map((c) => c.b) });
      mods = []; conds = [];
    }
  }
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
  for (const m of [...mods, ...conds]) { unused.push(m.b.id); unusedAt.push(m.slot); }
  return { ids, unused, unusedAt, start, units, lineMods, normals, kinds, weight: Math.max(0, weight), cycleMult };
}

const TYPE_NAME = { proj: '탄', chain: '번개', beam: '빔', beamzone: '빔', area: '범위', zone: '장판', slow: '감속', summon: '소환' };

/* ids 줄의 slot 번째 블록이 작동하지 않는 이유(화면 문장) */
export function whyUnused(ids, slot) {
  const b = BY_ID[ids[slot]];
  const next = ids.slice(slot + 1).map((id) => BY_ID[id]).find((x) => x.cat === 'action');
  if (!next) return `${b.name}: 아래에 동작 블록이 있어야 작동합니다`;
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
