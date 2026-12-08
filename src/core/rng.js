/* 시드 고정 난수. Math.random()은 쓰지 않는다.
 * 같은 시드면 같은 세계가 나와야 라운드끼리 스크린샷을 비교할 수 있다. */

export function mulberry32(seed) {
  let a = seed >>> 0;
  return function rand() {
    a = (a + 0x6D2B79F5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/* 이름으로 갈라지는 하위 난수열. 한 시스템이 난수를 더 쓰거나 덜 써도
 * 다른 시스템의 결과가 바뀌지 않게 한다. */
export function makeRng(seed) {
  const hash = (s) => {
    let h = 2166136261 >>> 0;
    for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); }
    return h >>> 0;
  };
  const root = mulberry32(seed);
  const api = {
    next: root,
    range: (lo, hi) => lo + (hi - lo) * root(),
    fork: (name) => makeRng((seed ^ hash(name)) >>> 0),
  };
  return api;
}
