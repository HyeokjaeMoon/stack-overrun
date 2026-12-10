/* 첫 판 안내: 튜토리얼 화면 대신, 처음 겪는 순간에 한 줄씩 알려 준다. 한 번 본 안내는 브라우저에 기억해 다시 띄우지 않는다.
 * 그리기만 하고 게임 규칙은 건드리지 않는다. */
const STORE = 'stack-overrun.hints.v1';
const SHOW = 60 * 7; // 틱

/* when(s): 띄울 때가 됐는가. done(s): 하라는 것을 했으면 먼저 내린다. low: 상점·조립판 위에서는 아래쪽에 */
const HINTS = [
  { id: 'move', text: 'W A S D 로 움직이거나, 마우스 왼쪽 버튼을 누른 채 가고 싶은 쪽을 가리키세요', sub: '공격은 자동입니다',
    when: (s) => !s.phase && s.t > 0.5, done: (s) => s.moved > 90 },
  { id: 'kill', text: '버그를 잡으면 비트와 경험치가 들어옵니다', sub: '경험치가 차면 상점이 열립니다', when: (s) => !s.phase && s.kills >= 3 },
  { id: 'shop', text: '코드 블록(공격)과 스탯 강화(로봇) 중 하나를 고르세요', sub: '숫자 키 1·2 로도 고를 수 있습니다', low: true,
    when: (s) => s.phase === 'category', done: (s) => s.phase !== 'category' },
  { id: 'place', text: '산 블록은 선에 이어야 작동합니다', sub: '순서: 시작 → 조건 → 바꾸기 → 동작 · 어지러우면 "자동 정렬"', low: true,
    when: (s) => s.phase === 'place', done: (s) => s.phase !== 'place' },
  { id: 'tab', text: 'Tab 을 누르면 조립판을 언제든 다시 엽니다', sub: '', when: (s) => !s.phase && s.bought >= 1, done: (s) => s.phase === 'stack' },
  { id: 'supply', text: '보급 상자가 나타났습니다. 닿아 보세요', sub: '레벨 업, 비트, 체력 중 하나를 줍니다', when: (s) => !s.phase && s.crates > 0, done: (s) => s.crates === 0 },
  { id: 'speed', text: '여유가 생기면 F 키나 위의 배속 버튼을 누르세요', sub: '', when: (s) => !s.phase && s.t > 75, done: (s) => s.speed > 1 },
];

export function createHints(root) {
  const box = document.createElement('div');
  box.className = 'tut hint';
  root.append(box);
  let seen;
  try { seen = new Set(JSON.parse(localStorage.getItem(STORE) || '[]')); } catch { seen = new Set(); }
  let now = null, age = 0;
  const hide = () => { now = null; box.classList.remove('on', 'low'); };

  return {
    hide,
    tick(s) {
      if (now) {
        age++;
        if (age > SHOW || now.done?.(s)) hide();
        else box.style.visibility = !!now.low === !!s.phase ? '' : 'hidden';
        return;
      }
      const next = HINTS.find((h) => !seen.has(h.id) && h.when(s));
      if (!next) return;
      now = next; age = 0;
      seen.add(next.id);
      try { localStorage.setItem(STORE, JSON.stringify([...seen])); } catch { /* 저장이 막혀도 게임은 계속 */ }
      box.textContent = next.text;
      if (next.sub) { const sub = document.createElement('small'); sub.textContent = next.sub; box.append(sub); }
      box.style.visibility = '';
      box.classList.add('on');
      box.classList.toggle('low', !!next.low);
    },
  };
}
