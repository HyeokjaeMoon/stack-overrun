/* 블록 연계 특수 능력. 시작 블록에서 이어진 한 줄(갈래 포함)의 '동작' 구성이 조건을 만족하면 그 줄에 능력이 생긴다.
 * 실행기(능력 발동)와 화면(이름·조건 표시)이 같이 쓴다. */
const n = (units, ...types) => units.filter((u) => types.includes(u.act.type)).length;

export const COMBOS = [
  { id: 'x1', name: '탄막', need: '탄 동작 3개', desc: '3번 실행마다 16방향 일제 사격', test: (u) => n(u, 'proj') >= 3,
    every: 3, act: { id: 'x1', rar: 'E', type: 'proj', fx: 'bullet', col: 'yellow', dmg: 16, n: 1, pierce: 2 }, tune: (a) => { a.count = 16; a.pierce = 2; } },
  { id: 'x2', name: '과부하 회로', need: '번개 동작 2개', desc: '4번 실행마다 번개가 적 12마리를 잇는다', test: (u) => n(u, 'chain', 'storm') >= 2,
    every: 4, act: { id: 'x2', rar: 'E', type: 'chain', fx: 'chain', col: 'sky', dmg: 20, n: 12 } },
  { id: 'x3', name: '충격 해일', need: '범위 동작 3개', desc: '4번 실행마다 화면을 덮는 충격파', test: (u) => n(u, 'area') >= 3,
    every: 4, act: { id: 'x3', rar: 'E', type: 'area', fx: 'wave', col: 'red', dmg: 40, r: 120 } },
  { id: 'x4', name: '오염 지대', need: '장판·감속 동작 2개', desc: '이 줄의 장판·감속·회전체 범위 +40%, 피해 +80%', test: (u) => n(u, 'zone', 'slow') >= 2,
    boost: (a, act) => { if (act.type === 'zone' || act.type === 'slow') { a.area *= 1.4; a.scale *= 1.8; } } },
  { id: 'x5', name: '병기창', need: '소환 동작 2개', desc: '이 줄의 포탑·드론 최대 수 +1, 피해 +80%', test: (u) => n(u, 'summon') >= 2,
    boost: (a, act) => { if (act.type === 'summon') { a.maxAdd += 1; a.scale *= 1.8; } } },
  { id: 'x6', name: '특이점', need: '블랙홀 + 범위 동작', desc: '블랙홀이 사라질 때 크게 폭발한다', test: (u) => u.some((x) => x.act.id === 'a28') && n(u, 'area') >= 1,
    boost: (a, act) => { if (act.id === 'a28') a.nova = true; } },
];
export const combosOf = (units) => COMBOS.filter((c) => c.test(units));
