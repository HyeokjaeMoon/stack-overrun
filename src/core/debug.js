/* F3 디버그 오버레이. 켜기 전에는 DOM에 아무것도 넣지 않는다.
 * 사람이 플레이하면서 프레임 시간과 그리기 호출 수를 바로 볼 수 있게 한다. */

export function createDebug(getInfo) {
  let el = null;
  let acc = 0, n = 0, worst = 0, last = performance.now(), shown = '';

  addEventListener('keydown', (e) => {
    if (e.code !== 'F3') return;
    e.preventDefault();
    if (el) { el.remove(); el = null; return; }
    el = document.createElement('pre');
    el.style.cssText = 'position:fixed;left:8px;top:8px;margin:0;padding:8px 10px;' +
      'background:rgba(0,0,0,.6);color:#cfe;font:12px/1.35 ui-monospace,monospace;' +
      'z-index:9;pointer-events:none;white-space:pre';
    document.body.appendChild(el);
  });

  return {
    frame() {
      const now = performance.now(), dt = now - last; last = now;
      acc += dt; n++; worst = Math.max(worst, dt);
      if (acc < 500) return;
      const i = getInfo();
      shown = `${(1000 * n / acc).toFixed(0)} fps  ${(acc / n).toFixed(2)} ms  worst ${worst.toFixed(1)}\n` +
        `draws ${i.drawCalls}  tris ${(i.triangles / 1e6).toFixed(2)}M\n` +
        `${i.backend}  tier ${i.tier}  cam ${i.camera}\n${i.gpu}`;
      acc = 0; n = 0; worst = 0;
      if (el) el.textContent = shown;
    },
  };
}
