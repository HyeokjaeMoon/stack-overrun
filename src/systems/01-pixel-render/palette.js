/* 게임 전체가 같이 쓰는 고정 팔레트(16비트풍, 40색 안쪽).
 * 스프라이트 격자는 글자 하나를 팔레트 이름 하나에 대응시켜 그린다.
 * 색을 바꾸면 모든 그림이 같이 바뀌므로, 새 색은 여기에만 더한다. */

export const PAL = {
  // 바닥과 배경 (어둡고 채도 낮게: 캐릭터보다 튀지 않게)
  void: '#07090d',
  pcbDeep: '#0b2a1f', pcb: '#103727', pcbLite: '#16452f', pcbHi: '#1e5a3c',
  trace: '#6b5a2a', traceHi: '#94803a', pad: '#8a7b45',
  chip: '#1a1d24', chipHi: '#2b303a', chipPin: '#5d646f',
  coreDeep: '#24120f', core: '#3a1a14', coreLite: '#552318', heat: '#a8401f', heatHi: '#e0702a',
  dieDark: '#20232c', die: '#2f3440', dieHi: '#454c5c',
  secDeep: '#140f1e', sec: '#1f1830', secLite: '#2c2442', glitchA: '#6b2a7a', glitchB: '#2a6b74', hole: '#030305',
  // 캐릭터와 적 (밝고 대비 강하게)
  ink: '#0d0f14', white: '#f4f6f8', grey: '#9aa3b0', greyDk: '#5a6270',
  goldHi: '#fff2b0', gold: '#f2c23a', goldDk: '#9a6a14',
  steel: '#c8d2dc', steelDk: '#7c8a9a', visor: '#48e0ff', visorDk: '#1a8fb0',
  red: '#ff4a4a', redDk: '#a02030', orange: '#ff9a2e', yellow: '#ffe14a', yellowDk: '#b89a10',
  green: '#5cff7a', greenDk: '#1f9a48', sky: '#6ad8ff', skyDk: '#2a7ab0',
  purple: '#b46aff', purpleDk: '#6a2ab0', blue: '#4a8aff', blueDk: '#2a4aa0',
  brown: '#8a5a3a', brownDk: '#4a2e1e', tan: '#c89a6a', pink: '#ff7ab0',
  wing: '#cfe8ff', wingDk: '#7aa0c0',
};

/* '#rrggbb' → [r,g,b] */
export function rgb(hex) {
  const n = parseInt(hex.slice(1), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}
