/* 첫 화면(로딩). 게임 모듈보다 먼저 도는 보통 스크립트라 글꼴·three.js 를 기다리지 않는다.
 * 그림은 모두 코드로 찍는다: 480x270 캔버스를 화면에 늘려 픽셀 느낌을 낸다.
 * main.js 가 __boot.set(0~1) 로 진행을 알리고, 다 되면 __boot.done() 을 부른다.
 * 캡처(?capture)와 성능 측정(?sync)에서는 바로 사라진다. */
(() => {
  const root = document.getElementById('boot');
  const params = new URLSearchParams(location.search);
  if (params.has('capture') || params.has('sync')) {
    window.__boot = { set() {}, done() { root.classList.add('done'); }, stop() {} };
    return;
  }

  let lang = location.pathname.match(/\/(ko|en|ja)\/?$/)?.[1];
  if (!lang) { try { lang = localStorage.getItem('stack-overrun.lang'); } catch { /* 저장소를 못 쓰면 한국어 */ } }
  const TEXT = {
    ko: ['메모리 검사 중', '벌레 스캔: 이상 발견', '스택 실행기 적재 중', '패치 도구 준비 중', '패치 준비 완료', '아무 키나 눌러 건너뛰기'],
    en: ['Checking memory', 'Bug scan: anomaly found', 'Loading stack runner', 'Preparing patch tools', 'Patch ready', 'Press any key to skip'],
    ja: ['メモリ検査中', 'バグスキャン: 異常を検出', 'スタック実行器を読込中', 'パッチツール準備中', 'パッチ準備完了', 'キーを押してスキップ'],
  }[lang] || null;
  const T = TEXT || ['메모리 검사 중', '벌레 스캔: 이상 발견', '스택 실행기 적재 중', '패치 도구 준비 중', '패치 준비 완료', '아무 키나 눌러 건너뛰기'];

  const W = 480, H = 270, MIN_MS = ['autostart', 'flow', 'sim', 'tutorial'].some((k) => params.has(k)) ? 700 : 2600; // 게임 안에서 다시 읽을 때는 짧게
  root.innerHTML = '';
  const cv = document.createElement('canvas');
  cv.width = W; cv.height = H;
  const line = document.createElement('div'); line.className = 'st';
  const skip = document.createElement('div'); skip.className = 'skip'; skip.textContent = T[5];
  const box = document.createElement('div'); box.className = 'box';
  box.append(cv, line, skip);
  root.append(box);
  const g = cv.getContext('2d');

  let seed = 7;
  const rand = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const px = (x, y, w, h, c) => { g.fillStyle = c; g.fillRect(Math.round(x), Math.round(y), w, h); };

  /* 5x7 글자 */
  const FONT = {
    S: '01111 10000 10000 01110 00001 00001 11110', T: '11111 00100 00100 00100 00100 00100 00100',
    A: '01110 10001 10001 11111 10001 10001 10001', C: '01111 10000 10000 10000 10000 10000 01111',
    K: '10001 10010 10100 11000 10100 10010 10001', O: '01110 10001 10001 10001 10001 10001 01110',
    V: '10001 10001 10001 10001 10001 01010 00100', E: '11111 10000 10000 11110 10000 10000 11111',
    R: '11110 10001 10001 11110 10100 10010 10001', U: '10001 10001 10001 10001 10001 10001 01110',
    N: '10001 11001 10101 10011 10001 10001 10001',
  };
  const logo = [];
  const word = (text, y, s, col, hi) => {
    const x0 = (W - (text.length * 6 - 1) * s) / 2;
    [...text].forEach((ch, i) => FONT[ch].split(' ').forEach((row, r) => [...row].forEach((bit, c) => {
      if (bit !== '1') return;
      const x = x0 + (i * 6 + c) * s, a = rand() * Math.PI * 2, d = 120 + rand() * 200;
      logo.push({ x, y: y + r * s, s, col: r < 2 ? hi : col, fx: x + Math.cos(a) * d, fy: y + Math.sin(a) * d, wait: rand() * 380 + i * 55 });
    })));
  };
  word('STACK', 34, 6, '#62e08a', '#c8ffd8');
  word('OVERRUN', 84, 7, '#e8c04a', '#fff2b0');

  /* 바닥 회로: 선을 따라 불빛이 흐른다 */
  const traces = Array.from({ length: 22 }, () => {
    const y = Math.floor(rand() * 33) * 8 + 4, x = Math.floor(rand() * 40) * 12;
    const a = 40 + Math.floor(rand() * 90), b = (rand() < 0.5 ? -1 : 1) * 16;
    return { pts: [[x, y], [x + a, y], [x + a + 16, y + b], [x + a + 70, y + b]], phase: rand(), speed: 0.00018 + rand() * 0.0003 };
  });
  const along = (pts, t) => {
    const seg = Math.min(pts.length - 2, Math.floor(t * (pts.length - 1))), f = t * (pts.length - 1) - seg;
    return [pts[seg][0] + (pts[seg + 1][0] - pts[seg][0]) * f, pts[seg][1] + (pts[seg + 1][1] - pts[seg][1]) * f];
  };

  /* 작은 개미와 로봇 */
  const art = (rows, key, x, y, s = 1) => rows.forEach((row, r) => [...row].forEach((ch, c) => { if (key[ch]) px(x + c * s, y + r * s, s, s, key[ch]); }));
  const ANT = [['.l...l.l..', '..l..l.l.e', 'bbb.bb.hh.', 'bbbbbbbhhh', 'bbb.bb.hh.', '..l..l.l.e', '.l...l.l..'], ['l...l...l.', '.l..l..l.e', 'bbb.bb.hh.', 'bbbbbbbhhh', 'bbb.bb.hh.', '.l..l..l.e', 'l...l...l.']];
  const BOT = ['....y....', '.ccccccc.', '.cwwwwwc.', '.cwkwkwc.', '.cwwwwwc.', '.ccccccc.', '..ccyccgg', '.cccccccg', '..c...c..', '.cc...cc.'];
  const BOT_KEY = { y: '#e8c04a', c: '#4ac8d8', w: '#d8f4ff', k: '#0b1410', g: '#8a93a2' };

  const BAR_X = 60, BAR_Y = 188, BLOCKS = 24, BW = 15;
  const CAT = ['#4aa86a', '#d8a838', '#5a8ad8', '#b868d0'];
  let real = 0.05, shown = 0, ready = false, over = false, raf = 0, t0 = performance.now(), last = t0, nextBug = 0;
  const bugs = [], bits = [];
  let zap = null;

  function frame(now) {
    const t = now - t0, dt = Math.min(50, now - last);
    last = now;
    // 보이는 진행률은 실제 진행과 최소 시간 가운데 느린 쪽을 부드럽게 따라간다
    const target = Math.min(real, 0.08 + 0.92 * (t / MIN_MS));
    shown += (target - shown) * Math.min(1, dt / 120);
    if (ready && t >= MIN_MS && shown > 0.99) shown = 1;

    px(0, 0, W, H, '#06100c');
    for (let x = 0; x < W; x += 24) px(x, 0, 1, H, '#0a1a13');
    for (let y = 0; y < H; y += 24) px(0, y, W, 1, '#0a1a13');
    for (const tr of traces) {
      g.strokeStyle = '#2a2a14'; g.lineWidth = 2; g.beginPath();
      tr.pts.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y)));
      g.stroke();
      for (const [x, y] of [tr.pts[0], tr.pts[3]]) px(x - 2, y - 2, 4, 4, '#5a4a1c');
      const head = (tr.phase + t * tr.speed) % 1;
      for (let k = 0; k < 4; k++) {
        const [x, y] = along(tr.pts, Math.max(0, head - k * 0.035));
        px(x - 1, y - 1, 2, 2, ['#fff2b0', '#e8c04a', '#a8842c', '#6a5420'][k]);
      }
    }

    // 로고: 흩어진 조각이 모여든다. 이따금 한 줄이 밀리는 지직거림
    const glitch = t > 1100 && (t % 900) < 90 ? 34 + ((Math.floor(t / 900) * 37) % 90) : -99;
    for (const p of logo) {
      const k = Math.max(0, Math.min(1, (t - p.wait) / 520)), e = 1 - (1 - k) ** 3;
      if (!k) continue;
      const shift = Math.abs(p.y - glitch) < 5 ? 5 : 0;
      const x = p.fx + (p.x - p.fx) * e + shift, y = p.fy + (p.y - p.fy) * e;
      if (shift) { px(x - 8, y, p.s - 1, p.s - 1, '#ff2cc4'); px(x + 4, y, p.s - 1, p.s - 1, '#4ac8d8'); }
      px(x + 2, y + 2, p.s - 1, p.s - 1, '#000');
      px(x, y, p.s - 1, p.s - 1, k < 1 ? '#ffffff' : p.col);
    }
    // 완성된 로고를 훑는 빛줄기
    const sweep = ((t - 900) % 1500) * 0.55 + 40;
    if (t > 900) for (const p of logo) if (Math.abs(p.x + p.y * 0.6 - sweep - 60) < 7) px(p.x, p.y, p.s - 1, p.s - 1, '#ffffff');

    // 진행 막대 = 쌓이는 코드 블록
    const full = Math.floor(shown * BLOCKS);
    px(BAR_X - 4, BAR_Y - 4, BLOCKS * BW + 7, 18, '#000');
    for (let i = 0; i < BLOCKS; i++) {
      const x = BAR_X + i * BW;
      if (i >= full) { px(x, BAR_Y, BW - 2, 10, '#12261c'); continue; }
      px(x, BAR_Y, BW - 2, 10, CAT[i % 4]);
      px(x, BAR_Y, BW - 2, 2, 'rgba(255,255,255,.45)');
      px(x + 4, BAR_Y - 2, 4, 2, CAT[i % 4]);
    }
    if (full < BLOCKS && shown > 0) {
      // 다음 블록은 위에서 떨어진다
      const f = shown * BLOCKS - full;
      px(BAR_X + full * BW, BAR_Y - 22 + f * 22, BW - 2, 10, CAT[full % 4]);
    }

    // 로봇이 막대 앞머리를 따라가며 오른쪽에서 오는 개미를 쏜다
    const bx = Math.min(BAR_X + shown * BLOCKS * BW - 34, W - 150), by = BAR_Y - 26 - (Math.floor(t / 160) % 2);
    art(BOT, BOT_KEY, bx, by, 2);
    if (t > nextBug && shown < 0.96) {
      nextBug = t + 170 + rand() * 150;
      bugs.push({ x: W + 8, y: BAR_Y - 22 + rand() * 12, v: 0.07 + rand() * 0.06 });
    }
    for (const b of bugs) {
      b.x -= b.v * dt;
      g.save(); g.translate(Math.round(b.x) + 10, Math.round(b.y)); g.scale(-1, 1);
      art(ANT[Math.floor((t + b.y * 40) / 90) % 2], { b: '#d04c32', h: '#f48458', l: '#8c5440', e: '#f8e0b8' }, 0, 0);
      g.restore();
    }
    if ((!zap || t > zap.until) && bugs.length) {
      const i = bugs.findIndex((b) => b.x < bx + 130);
      if (i >= 0) {
        const b = bugs.splice(i, 1)[0];
        zap = { x: b.x + 5, y: b.y + 3, from: bx + 18, fy: by + 13, until: t + 110 };
        for (let k = 0; k < 12; k++) bits.push({ x: zap.x, y: zap.y, vx: (rand() - 0.3) * 0.12, vy: (rand() - 0.7) * 0.12, life: 260 + rand() * 200, c: k % 3 ? '#f48458' : '#fff2b0' });
      }
    }
    if (zap && t < zap.until - 40) {
      const n = 14;
      for (let k = 0; k <= n; k++) px(zap.from + (zap.x - zap.from) * (k / n), zap.fy + (zap.y - zap.fy) * (k / n) - 1, 7, 2, k % 2 ? '#d8f4ff' : '#4ac8d8');
      px(zap.x - 3, zap.y - 3, 7, 7, '#ffffff');
    }
    for (let i = bits.length - 1; i >= 0; i--) {
      const p = bits[i];
      p.life -= dt; p.x += p.vx * dt; p.y += p.vy * dt; p.vy += 0.0004 * dt;
      if (p.life <= 0) bits.splice(i, 1); else px(p.x, p.y, 2, 2, p.c);
    }

    // 주사선과 가장자리 어둠
    for (let y = 0; y < H; y += 3) px(0, y, W, 1, 'rgba(0,0,0,.22)');
    px(0, (t * 0.09) % (H + 40) - 40, W, 14, 'rgba(98,224,138,.05)');

    const msg = shown >= 1 ? T[4] : T[Math.min(3, Math.floor(shown * 4))];
    const text = `> ${msg}${'.'.repeat(shown >= 1 ? 0 : 1 + (Math.floor(t / 220) % 3))}  ${Math.floor(shown * 100)}%`;
    if (line.textContent !== text) line.textContent = text;

    if (shown >= 1 && ready) { finish(); }
    raf = requestAnimationFrame(frame);
  }

  /* 끝: 한 박자 뒤 브라운관이 꺼지듯 접히며 메인 화면이 나온다 */
  function finish() {
    if (over) return;
    over = true;
    setTimeout(() => {
      root.classList.add('off');
      setTimeout(() => { root.classList.add('done'); cancelAnimationFrame(raf); removeEventListener('keydown', onSkip, true); removeEventListener('keyup', onSkip, true); }, 460);
    }, 220);
  }

  /* 건너뛰기. 로딩 중에 누른 키는 뒤의 메뉴로 넘어가지 않게 여기서 막는다 */
  function onSkip(e) {
    if (e.ctrlKey || e.metaKey || e.altKey || /^F\d/.test(e.key)) return;
    e.stopImmediatePropagation(); e.preventDefault();
    if (e.type !== 'keyup' && ready) { shown = 1; finish(); }
  }
  addEventListener('keydown', onSkip, true);
  addEventListener('keyup', onSkip, true);
  root.addEventListener('pointerdown', () => { if (ready) { shown = 1; finish(); } });

  window.__boot = {
    set(p) { real = Math.max(real, Math.min(0.97, p)); },
    done() { ready = true; real = 1; },
    stop() { cancelAnimationFrame(raf); removeEventListener('keydown', onSkip, true); removeEventListener('keyup', onSkip, true); },
  };
  raf = requestAnimationFrame(frame);
})();
