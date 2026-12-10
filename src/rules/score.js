/* 점수: 잡은 버그마다 종류별 점수(정예 5배)에 콤보 배수를 곱하고, 살아남은 1초마다 10점을 더한다.
 * 콤보 = 2초 안에 이어서 잡은 수. 1마리당 +1%, 100마리에서 2배. 시간은 판 시간(상점에서는 멈춘다).
 * 최고 기록 5개는 브라우저에 저장한다(저장이 막혀 있어도 게임은 계속). */
export const POINTS = {
  ant: 10, fly: 10, flea: 10, mitelet: 5, mite: 20, beetle: 25, wasp: 30, bomber: 30, mantis: 40, roller: 40,
  centipede: 200, queen: 5000,
};
export const SEGMENT_POINTS = 10;
export const ELITE_MULT = 5;
export const SECOND_POINTS = 10;
export const COMBO_WINDOW = 2;
const COMBO_MAX = 100;

export function createScore() {
  const s = {
    kill: 0,       // 처치로 얻은 점수
    combo: 0,
    best: 0,       // 이번 판의 가장 긴 콤보
    last: -Infinity,
    multiplier: () => 1 + Math.min(s.combo, COMBO_MAX) / 100,
    onKill(kind, elite, t) {
      s.combo = t - s.last <= COMBO_WINDOW ? s.combo + 1 : 1;
      s.last = t;
      s.best = Math.max(s.best, s.combo);
      s.kill += Math.round((POINTS[kind] || 10) * (elite ? ELITE_MULT : 1) * s.multiplier());
    },
    onSegment() { s.kill += SEGMENT_POINTS; },
    tick(t) { if (s.combo && t - s.last > COMBO_WINDOW) s.combo = 0; },
    total: (t) => s.kill + Math.floor(t) * SECOND_POINTS,
  };
  return s;
}

export const SCORES_KEY = 'stack-overrun.scores.v1';
const KEEP = 5;

export function readRecords() {
  try {
    const a = JSON.parse(localStorage.getItem(SCORES_KEY) || '[]');
    return Array.isArray(a) ? a.filter((r) => r && Number.isFinite(r.score)).slice(0, KEEP) : [];
  } catch { return []; }
}

/* 기록을 넣고 { list, rank(0부터, 5위 밖이면 -1) } 를 돌려준다 */
export function addRecord(record) {
  const list = [...readRecords(), record].sort((a, b) => b.score - a.score).slice(0, KEEP);
  try { localStorage.setItem(SCORES_KEY, JSON.stringify(list)); } catch { /* 저장이 막혀도 게임은 계속 */ }
  return { list, rank: list.indexOf(record) };
}
