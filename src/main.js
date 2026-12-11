/* 부팅, 고정 틱 루프, 카메라 프리셋, 캡처용 API(window.__game).
 *
 * 이 파일은 "게임"이 아니라 틀이다. 게임 내용은 src/systems/ 에 시스템 단위로 넣는다.
 * 아래 세 가지는 비평 루프가 기대는 약속이라 바꾸지 않는다.
 *   1. 시뮬레이션은 1/60초 고정 틱으로만 진행한다(렌더 속도와 무관).
 *   2. ?capture=1 이면 스스로 진행하지 않고 __game.step(n) 으로만 진행한다.
 *   3. 모든 난수는 ctx.rng 에서 나온다(같은 시드 = 같은 세계).
 *
 * URL 옵션: ?capture=1  ?cam=<카메라 이름>  ?tier=low|medium|high|ultra  ?seed=<숫자>
 */
import { CONFIG } from './config.js';
import { makeRng } from './core/rng.js';
import { createEventLog } from './core/events.js';
import { createInput } from './core/input.js';
import { createDebug } from './core/debug.js';
import { SYSTEMS } from './systems/index.js';

const params = new URLSearchParams(location.search);
const capture = params.has('capture');
const tierName = params.get('tier') || CONFIG.defaultTier;
const tier = CONFIG.tiers[tierName] || CONFIG.tiers[CONFIG.defaultTier];
// 판마다 다른 시드(상점 후보·버그 구성이 달라진다). 캡처 도구는 늘 같은 시드, ?seed= 로 판을 다시 만들 수 있다
const seed = Number(params.get('seed') ?? (capture ? CONFIG.seed : Date.now() % 1000000)) >>> 0;
const STEP = 1 / 60;

const boot = document.getElementById('boot');
const canvas = document.getElementById('view');

function fail(err) {
  console.error(err);
  window.__boot?.stop();
  boot.classList.remove('done', 'off');
  boot.innerHTML = '';
  const p = document.createElement('p');
  p.className = 'err';
  p.textContent = String(err?.message || err);
  boot.appendChild(p);
}

async function start() {
  if (CONFIG.renderer === 'webgpu' && !navigator.gpu) {
    throw new Error('이 브라우저에서는 WebGPU를 쓸 수 없습니다. 데스크톱의 최신 Chrome 또는 Edge로 열어 주세요.');
  }
  // WebGPU 프로젝트는 모든 파일에서 'three/webgpu' 를, WebGL 프로젝트는 'three' 를 쓴다.
  // 시스템 파일은 직접 import 하지 말고 ctx.THREE 를 쓰면 이 규칙이 자동으로 지켜진다.
  const THREE = CONFIG.renderer === 'webgpu' ? await import('three/webgpu') : await import('three');

  window.__boot?.set(0.25);
  let renderer, backend;
  if (CONFIG.renderer === 'webgpu') {
    renderer = new THREE.WebGPURenderer({ canvas, antialias: true });
    await renderer.init();
    backend = 'webgpu';
  } else {
    renderer = new THREE.WebGLRenderer({
      canvas, antialias: false, powerPreference: 'high-performance', preserveDrawingBuffer: capture,
    });
    backend = 'webgl2';
  }
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.shadowMap.enabled = tier.shadows > 0;

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(60, 16 / 9, 0.1, 4000);
  const time = { frame: 0, t: 0 };
  const events = createEventLog(() => time.frame);
  const input = createInput(canvas, { capture });
  const ctx = {
    THREE, scene, camera, renderer, config: CONFIG, tier, tierName,
    seed, rng: makeRng(seed), events, input, time, capture,
  };

  /* 카메라 프리셋. 비평 스크린샷은 항상 이 위치들에서 찍는다.
   * 자유 시점(WASD + 마우스)은 플레이어 시스템이 생기기 전까지의 임시 조작이다. */
  const cams = CONFIG.cameras;
  const view = { yaw: 0, pitch: 0, name: cams[0]?.name || 'free' };
  function setCamera(name) {
    const c = cams.find((k) => k.name === name);
    if (!c) throw new Error(`카메라 없음: ${name}. 있는 것: ${cams.map((k) => k.name).join(', ')}`);
    camera.position.fromArray(c.pos);
    camera.fov = c.fov || 60;
    camera.updateProjectionMatrix();
    const d = new THREE.Vector3().fromArray(c.look).sub(camera.position).normalize();
    view.yaw = Math.atan2(-d.x, -d.z);
    view.pitch = Math.asin(Math.max(-1, Math.min(1, d.y)));
    view.name = name;
    applyView();
    events.log('camera', { name });
    // 시스템이 고정 카메라에 맞춰 보여 줄 장면을 준비한다(구역, 무리, 보스 등).
    for (const s of SYSTEMS) s.onCamera?.(ctx, name);
  }
  function applyView() {
    camera.rotation.set(view.pitch, view.yaw, 0, 'YXZ');
  }
  function freeCamera(dt) {
    const { dx, dy } = input.consumeLook();
    if (dx || dy) {
      view.yaw -= dx * 0.0022;
      view.pitch = Math.max(-1.45, Math.min(1.45, view.pitch - dy * 0.0022));
      view.name = 'free';
    }
    applyView();
    const speed = (input.down('ShiftLeft') ? 9 : 3.5) * dt;
    const f = new THREE.Vector3(-Math.sin(view.yaw), 0, -Math.cos(view.yaw));
    const r = new THREE.Vector3(-f.z, 0, f.x);
    const m = new THREE.Vector3();
    if (input.down('KeyW')) m.add(f);
    if (input.down('KeyS')) m.sub(f);
    if (input.down('KeyD')) m.add(r);
    if (input.down('KeyA')) m.sub(r);
    if (m.lengthSq() > 0) { camera.position.addScaledVector(m.normalize(), speed); view.name = 'free'; }
    for (let i = 0; i < cams.length && i < 9; i++) {
      if (input.justPressed(`Digit${i + 1}`)) setCamera(cams[i].name);
    }
  }

  function resize() {
    const w = innerWidth, h = innerHeight;
    renderer.setPixelRatio(Math.min(devicePixelRatio, 2) * tier.renderScale);
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
  }
  addEventListener('resize', resize);
  resize();

  for (const [i, s] of SYSTEMS.entries()) { await s.init?.(ctx); window.__boot?.set(0.35 + 0.6 * ((i + 1) / SYSTEMS.length)); }
  setCamera(params.get('cam') || cams[0].name);

  function tick() {
    if (ctx.useFreeCamera !== false) freeCamera(STEP);
    // 상점·스택 화면이 열려 있으면(ctx.paused) 세계는 멈추고 화면 입력만 받는다. 틱 번호는 계속 센다.
    ctx.preTick?.(); // 한 판 흐름: 입력 기록·재생
    const paused = ctx.paused || ctx.flowHold;
    for (const s of SYSTEMS) (paused ? s.updatePaused : s.update)?.call(s, ctx, STEP);
    input.endTick();
    time.frame++;
    if (!paused) time.t += STEP;
  }
  function render() {
    for (const s of SYSTEMS) s.beforeRender?.(ctx);
    // 픽셀 렌더 시스템이 ctx.render 를 두면 그쪽이 저해상도 타깃을 거쳐 화면에 그린다.
    if (ctx.render) ctx.render(); else renderer.render(scene, camera);
  }

  const gpu = await gpuName(renderer, backend);
  const info = () => ({
    backend, gpu, tier: tierName, camera: view.name, seed, frame: time.frame,
    drawCalls: renderer.info.render.calls, triangles: renderer.info.render.triangles,
  });
  const debug = createDebug(info);
  const frameTimes = [];
  const nextFrame = () => new Promise((r) => requestAnimationFrame(() => r()));

  window.__game = {
    ...(ctx.api || {}),
    config: CONFIG, capture,
    cameras: () => cams.map((c) => c.name),
    setCamera, info,
    events: events.list,
    press: (code, down) => input.press(code, down),
    pointer: input.pointer,
    look: (dx, dy) => input.lookDelta(dx, dy),
    frameTimes,
    /* 캡처 모드 전용: n 틱 진행하고 한 번 그린 뒤, 화면에 나갈 때까지 기다린다. */
    /* 그리지 않고 n 틱만 진행(재생 검사용) */
    sim(n) { for (let i = 0; i < n; i++) tick(); return time.frame; },
    async step(n = 1) {
      for (let i = 0; i < n; i++) tick();
      render();
      await nextFrame();
      await nextFrame();
      return time.frame;
    },
  };

  render();
  await nextFrame();
  if (capture) boot.style.display = 'none'; // 캡처에는 페이드 중인 로딩 화면이 찍히면 안 된다
  else window.__boot ? window.__boot.done() : boot.classList.add('done');

  /* ?sync=1 (tools/perf.mjs 전용): 프레임마다 GPU 가 다 그릴 때까지 기다린다.
   * 수직 동기를 끄고 재면 명령이 끝없이 쌓여 내장 GPU 드라이버가 초기화되므로,
   * 프레임 시간에 CPU+GPU 비용 전체를 담아 하나씩 잰다. */
  let gpuSync = null;
  if (params.has('sync') && backend === 'webgl2') {
    const gl = renderer.getContext(), px = new Uint8Array(4);
    gpuSync = () => gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px);
    canvas.addEventListener('webglcontextlost', () => console.error('WebGL 컨텍스트 손실'));
  }

  if (!capture) {
    let last = performance.now(), acc = 0;
    renderer.setAnimationLoop(() => {
      const now = performance.now();
      const dt = Math.min(0.25, (now - last) / 1000);
      frameTimes.push(now - last);
      if (frameTimes.length > 20000) frameTimes.shift();
      last = now;
      // 배속은 세계가 움직일 때만(메뉴·상점은 그대로). 틱 길이는 같아서 결과는 달라지지 않는다
      acc += dt * (ctx.paused || ctx.flowHold ? 1 : ctx.speed || 1);
      // 밀린 시간을 한 프레임에 다 몰아 계산하면 느린 컴퓨터(특히 4배속)는 점점 더 밀려 멈춘 것처럼 된다.
      // 계산에 12ms 를 넘게 쓰면 남은 시간은 버린다: 게임이 느려질 뿐 화면은 계속 움직인다
      const t0 = performance.now();
      while (acc >= STEP) { tick(); acc -= STEP; if (performance.now() - t0 > 12) { acc %= STEP; break; } }
      render();
      if (gpuSync) gpuSync();
      debug.frame();
    });
  }
}

async function gpuName(renderer, backend) {
  try {
    if (backend === 'webgpu') {
      const a = await navigator.gpu.requestAdapter();
      const i = a?.info || {};
      return [i.vendor, i.architecture, i.description].filter(Boolean).join(' ') || 'unknown';
    }
    const gl = renderer.getContext();
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    return ext ? gl.getParameter(ext.UNMASKED_RENDERER_WEBGL) : gl.getParameter(gl.RENDERER);
  } catch {
    return 'unknown';
  }
}

window.__gameReady = start().then(() => true, (e) => { fail(e); return false; });
