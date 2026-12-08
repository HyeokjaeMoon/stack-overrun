/* 입력 상태. 실제 키보드/마우스와 캡처 도구의 입력 재생이 같은 통로로 들어온다.
 * 게임 코드는 keydown 이벤트를 직접 듣지 말고 이 상태만 읽는다.
 * 그래야 tools/frames.mjs 의 입력 재생이 실제 플레이와 같은 결과를 낸다. */

export function createInput(canvas, { capture }) {
  const keys = new Set();
  const pressed = new Set();   // 이번 틱에 새로 눌린 키
  const look = { dx: 0, dy: 0 };

  function press(code, down) {
    if (down) { if (!keys.has(code)) pressed.add(code); keys.add(code); }
    else keys.delete(code);
  }

  if (!capture) {
    addEventListener('keydown', (e) => { if (!e.repeat) press(e.code, true); });
    addEventListener('keyup', (e) => press(e.code, false));
    addEventListener('blur', () => keys.clear());
    canvas.addEventListener('click', () => {
      if (document.pointerLockElement !== canvas) canvas.requestPointerLock?.();
    });
    addEventListener('mousemove', (e) => {
      if (document.pointerLockElement === canvas) { look.dx += e.movementX; look.dy += e.movementY; }
    });
  }

  return {
    down: (code) => keys.has(code),
    justPressed: (code) => pressed.has(code),
    press,
    lookDelta(dx, dy) { look.dx += dx; look.dy += dy; },
    consumeLook() { const d = { dx: look.dx, dy: look.dy }; look.dx = look.dy = 0; return d; },
    endTick() { pressed.clear(); },
  };
}
