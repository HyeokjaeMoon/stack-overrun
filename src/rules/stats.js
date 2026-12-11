/* 플레이어 스탯 11종(상점의 '스탯 강화'). run.stats = { id: 레벨 }. 화면과 헤드리스 시험이 같이 쓴다. */
export const STATS = [
  { id: 'xp',     name: '경험치 획득', max: 6, step: 0.12, desc: '데이터 조각을 12% 더 얻습니다', show: (n) => `+${n * 12}%` },
  { id: 'bits',   name: '비트 수금',   max: 6, step: 0.12, desc: '비트를 12% 더 얻습니다', show: (n) => `+${n * 12}%` },
  { id: 'dmg',    name: '데미지',      max: 6, step: 0.12, desc: '모든 공격의 피해가 12% 늘어납니다', show: (n) => `+${n * 12}%` },
  { id: 'speed',  name: '이동 속도',   max: 6, step: 0.07, desc: '이동 속도가 7% 빨라집니다', show: (n) => `+${n * 7}%` },
  { id: 'hp',     name: '최대 체력',   max: 6, step: 20,   desc: '최대 체력이 20 늘고 20 회복합니다', show: (n) => `+${n * 20}` },
  { id: 'regen',  name: '회복량',      max: 6, step: 0.3,  desc: '초당 체력 0.3 재생, 회복 블록 효과 +20%', show: (n) => `초당 ${(n * 0.3).toFixed(1)}` },
  { id: 'memory', name: '메모리 크기', max: 6, step: 1,    desc: '모든 줄의 메모리 한도가 1 늘어납니다', show: (n) => `+${n}` },
  { id: 'haste',  name: '실행 속도',   max: 6, step: 0.06, desc: '줄 실행 간격이 6% 짧아집니다', show: (n) => `-${n * 6}%` },
  { id: 'area',   name: '공격 범위',   max: 6, step: 0.1,  desc: '범위·장판 공격이 10% 넓어집니다', show: (n) => `+${n * 10}%` },
  { id: 'armor',  name: '방어력',      max: 6, step: 1,    desc: '받는 피해가 1 줄어듭니다', show: (n) => `-${n}` },
  { id: 'luck',   name: '행운',        max: 6, step: 0.15, desc: '상점에 레어 이상 블록이 더 자주 나옵니다', show: (n) => `+${n * 15}%` },
];
export const STAT_BY_ID = Object.fromEntries(STATS.map((s) => [s.id, s]));
export const statLevel = (run, id) => run?.stats?.[id] || 0;
export const statBonus = (run, id) => statLevel(run, id) * STAT_BY_ID[id].step;
