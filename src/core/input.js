/* 입력 상태. 실제 키보드/마우스와 캡처 도구의 입력 재생이 같은 통로로 들어온다.
 * 게임 코드는 keydown 이벤트를 직접 듣지 말고 이 상태만 읽는다.
 * 그래야 tools/frames.mjs 의 입력 재생이 실제 플레이와 같은 결과를 낸다. */

export function createInput(canvas, { capture }) {
  const keys = new Set();
  const pressed = new Set();   // 이번 틱에 새로 눌린 키
  const look = { dx: 0, dy: 0 };
  const pointer = { down: false, x: 0, y: 0 }; // 왼쪽 버튼을 누른 채면 그쪽으로 걷는다(창 좌표)

  function press(code, down) {
    if (down) { if (!keys.has(code)) pressed.add(code); keys.add(code); }
    else keys.delete(code);
  }

  if (!capture) {
    addEventListener('keydown', (e) => {
      if (e.code === 'Tab' || e.code === 'Space') e.preventDefault(); // 초점 이동·버튼 누름 대신 게임 키로 쓴다
      if (!e.repeat) press(e.code, true);
    });
    addEventListener('keyup', (e) => press(e.code, false));
    const at = (e) => { pointer.x = e.clientX; pointer.y = e.clientY; };
    addEventListener('pointerdown', (e) => { if (e.button === 0 && e.target.tagName === 'CANVAS') { at(e); pointer.down = true; } });
    addEventListener('pointermove', at);
    addEventListener('pointerup', () => { pointer.down = false; });
    addEventListener('pointercancel', () => { pointer.down = false; });
    addEventListener('blur', () => { keys.clear(); pointer.down = false; });
  }

  return {
    down: (code) => keys.has(code),
    justPressed: (code) => pressed.has(code),
    press, pointer,
    lookDelta(dx, dy) { look.dx += dx; look.dy += dy; },
    consumeLook() { const d = { dx: look.dx, dy: look.dy }; look.dx = look.dy = 0; return d; },
    endTick() { pressed.clear(); },
  };
}
