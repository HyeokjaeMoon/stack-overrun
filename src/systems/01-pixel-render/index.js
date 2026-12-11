/* 1번 시스템: 픽셀 렌더링과 탑다운 카메라.
 *
 * - 세계(ctx.scene)는 640x360 렌더 타깃에 정사영 카메라로 그린다. 1 게임 단위 = 세계 1픽셀.
 *   화면 UI(960x540)보다 1.5배 크게 보인다(1920x1080 이면 세계 3배, UI 2배).
 *   게임 좌표 (x, y) 는 세계 (x, 높이, y) 이고 화면 아래쪽이 +y 다.
 * - 카메라 위치는 ctx.camera(프리셋 원근 카메라)의 x, z 를 정수로 반올림해 따라간다.
 *   그래서 카메라 프리셋 이름과 window.__game.setCamera 약속은 그대로다.
 * - 로봇·버그에 붙는 표시(체력 막대, 피해 숫자)는 세계와 같은 640x360 캔버스(onWorldHud)에,
 *   화면에 고정된 UI 는 960x540 캔버스(onHud)에 그려 화면 위에 따로 덮는다.
 * - 화면에는 16:9 를 지키며 창에 꽉 차게 확대한다(1920x1080 이면 2배). 정수 배가 아닐 때도 픽셀 크기가
 *   들쭉날쭉하지 않게, 픽셀 경계의 화면 1칸만 섞는다(정수 배에서는 최근접 확대와 똑같다). 남는 곳은 검은 띠.
 * 다른 시스템은 ctx.gfx 를 쓴다. */
import { PAL } from './palette.js';
import { buildAtlas, SpriteLayer, nearest, pixelCanvas } from './pixel.js';
import { drawText } from './font.js';

export const W = 960, H = 540;          // 화면 UI
export const WW = 640, WH = 360;        // 세계(게임 화면)
export const ZOOM = W / WW;             // 1.5

export default {
  name: '01-pixel-render',

  init(ctx) {
    const { THREE, renderer, scene } = ctx;
    renderer.toneMapping = THREE.NoToneMapping;
    renderer.outputColorSpace = THREE.LinearSRGBColorSpace; // 팔레트 값을 그대로 내보낸다
    renderer.shadowMap.enabled = false;
    ctx.useFreeCamera = false;

    const rt = new THREE.WebGLRenderTarget(WW, WH, {
      minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter,
      generateMipmaps: false, depthBuffer: true, samples: 0,
    });
    rt.texture.colorSpace = THREE.NoColorSpace;

    // 세계 카메라: 바로 위에서 아래를 본다. 화면 위쪽 = 세계 -z.
    const cam = new THREE.OrthographicCamera(-WW / 2, WW / 2, WH / 2, -WH / 2, 1, 1200);
    cam.up.set(0, 0, -1);

    // 세계에 붙는 표시 층(세계와 같은 타깃에 그려 함께 확대된다)
    const world = pixelCanvas(WW, WH);
    const worldTex = nearest(THREE, new THREE.CanvasTexture(world.canvas));
    const worldScene = new THREE.Scene();
    const worldCam = new THREE.OrthographicCamera(0, WW, WH, 0, -1, 1);
    const worldMesh = new THREE.Mesh(new THREE.PlaneGeometry(WW, WH),
      new THREE.MeshBasicMaterial({ map: worldTex, transparent: true, alphaTest: 0.5, depthTest: false, depthWrite: false }));
    worldMesh.position.set(WW / 2, WH / 2, 0);
    worldScene.add(worldMesh);

    // 화면 UI 층(확대 출력 위에 덮는다)
    const hud = pixelCanvas(W, H);
    const hudTex = new THREE.CanvasTexture(hud.canvas);
    Object.assign(hudTex, { magFilter: THREE.LinearFilter, minFilter: THREE.LinearFilter, generateMipmaps: false, colorSpace: THREE.NoColorSpace });

    // 확대 출력
    const blitCam = new THREE.OrthographicCamera(-1, 1, 1, -1, -1, 1);
    const blit = (map, bw, bh) => {
      const mat = new THREE.ShaderMaterial({
        depthTest: false, depthWrite: false,
        uniforms: { map: { value: map }, size: { value: new THREE.Vector2(bw, bh) }, scale: { value: 2 } },
        vertexShader: 'varying vec2 vUv; void main() { vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }',
        fragmentShader: `
          uniform sampler2D map; uniform vec2 size; uniform float scale; varying vec2 vUv;
          void main() {
            vec2 p = vUv * size;
            vec2 d = fract(p) - 0.5;
            float flatPart = 0.5 - 0.5 / scale;
            vec2 f = (d - clamp(d, -flatPart, flatPart)) * scale + 0.5;
            gl_FragColor = texture2D(map, (floor(p) + f) / size);
            if (gl_FragColor.a < 0.5) discard;
          }`,
      });
      const sc = new THREE.Scene();
      sc.add(new THREE.Mesh(new THREE.PlaneGeometry(2, 2), mat));
      return { scene: sc, mat };
    };
    const worldBlit = blit(rt.texture, WW, WH), hudBlit = blit(hudTex, W, H);

    const view = { scale: 2, x: 0, y: 0, w: W * 2, h: H * 2, bufW: 1, bufH: 1, dpr: 1 };
    let maxW = 0; // 환경설정의 게임 화면 크기(가로 px, 640~1920). 0 = 창에 꽉 차게(메뉴)
    function resize() {
      const dpr = window.devicePixelRatio || 1;
      const bw = Math.max(1, Math.floor(innerWidth * dpr)), bh = Math.max(1, Math.floor(innerHeight * dpr));
      renderer.setPixelRatio(1);
      renderer.setSize(bw, bh, false);
      const fit = Math.min(bw / W, bh / H); // 창이 더 작으면 창에 맞춘다
      const s = maxW ? Math.min(fit, maxW / W) : Math.max(1, fit);
      const w = Math.round(W * s), h = Math.round(H * s);
      worldBlit.mat.uniforms.scale.value = Math.max(1, s * ZOOM);
      hudBlit.mat.uniforms.scale.value = Math.max(1, s);
      Object.assign(view, { scale: s, w, h, x: Math.floor((bw - w) / 2), y: Math.floor((bh - h) / 2), bufW: bw, bufH: bh, dpr });
    }
    addEventListener('resize', resize);
    resize();

    const center = { x: 0, y: 0 }; // 이번 프레임 카메라 중심(정수 픽셀)
    let hudDirty = true, hudSig = '', placeKey = '';
    const placers = [];
    const hudDrawers = [], worldDrawers = [];
    let worldSig = '', worldDirty = true;
    /* 각 UI 는 서명(sig)을 낸다. 서명이 바뀔 때만 다시 그리고 GPU 에 올린다(매 프레임 올리면 프레임이 튄다). */
    const sigOf = (list) => { let sig = ''; for (const d of list) sig += (d.sig ? d.sig() : ctx.time.frame) + '|'; return sig; };

    ctx.gfx = {
      W, H, WW, WH, ZOOM, PAL, view, center, rt, cam,
      buildAtlas: (sprites, width) => buildAtlas(THREE, sprites, width),
      layer(atlas, max, opts) { const l = new SpriteLayer(THREE, atlas, max, opts); scene.add(l.mesh); return l; },
      nearest: (t) => nearest(THREE, t),
      pixelCanvas,
      hud: hud.g, drawText,
      /* UI 그리기 함수 등록(순서 = 등록 순서). sig() 가 바뀔 때만 다시 그린다. sig 가 없으면 매 틱. */
      onHud(fn, sig) { hudDrawers.push({ fn, sig }); },
      /* 로봇·버그에 붙는 표시. 좌표는 worldToScreen, 확대된 게임 화면과 함께 커진다 */
      onWorldHud(fn, sig) { worldDrawers.push({ fn, sig }); },
      markHud() { hudDirty = worldDirty = true; placeKey = ''; },
      /* 스프라이트 채우기 함수 등록. 카메라 중심이 정해진 뒤, 세계가 바뀐 화면에서만 부른다. */
      onPlace(fn) { placers.push(fn); },
      /* 화면 좌표(CSS px) → 내부 960x540 픽셀 좌표 */
      toInternal(clientX, clientY) {
        const bx = clientX * view.dpr, by = clientY * view.dpr;
        return { x: Math.floor((bx - view.x) / view.scale), y: Math.floor((by - view.y) / view.scale) };
      },
      /* 내부 픽셀 → CSS px (HTML 오버레이 배치용) */
      toCss(ix, iy) {
        return { x: (view.x + ix * view.scale) / view.dpr, y: (view.y + iy * view.scale) / view.dpr, s: view.scale / view.dpr };
      },
      /* 게임 좌표 → 세계 캔버스(640x360) 픽셀. UI 좌표는 ZOOM 을 곱한다 */
      worldToScreen(x, y) { return { x: Math.round(x) - center.x + WW / 2, y: Math.round(y) - center.y + WH / 2 }; },
      setMaxWidth(w) { maxW = w ? Math.max(640, Math.min(1920, w)) : 0; resize(); this.markHud(); },
      followTarget: null, // 플레이어 시스템이 {x, y} 를 넣으면 카메라가 따라간다
    };

    // 보정용 장면: 2번(경기장) 시스템이 생기면 숨긴다.
    ctx.gfx.calib = makeCalibration(ctx);
    ctx.gfx.onPlace(() => ctx.gfx.calib.place());

    renderer.info.autoReset = false;
    ctx.render = () => {
      renderer.info.reset();
      // 카메라: 프리셋(ctx.camera) 또는 따라갈 대상의 위치를 정수 픽셀로
      const tgt = ctx.gfx.followTarget;
      const cx = tgt ? tgt.x : ctx.camera.position.x;
      const cy = tgt ? tgt.y : ctx.camera.position.z - 0.01;
      center.x = Math.round(cx); center.y = Math.round(cy);
      cam.position.set(center.x, 600, center.y);
      cam.lookAt(center.x, 0, center.y);
      cam.updateMatrixWorld();

      // 인스턴스 버퍼는 세계가 바뀌었을 때(새 틱, 카메라 이동)만 다시 채운다.
      // 같은 내용을 매 화면마다 올리면 내장 GPU 에서 드라이버가 버퍼를 계속 쌓는다.
      const key = `${ctx.time.frame},${center.x},${center.y}`;
      if (key !== placeKey) { placeKey = key; for (const fn of placers) fn(); }

      // UI
      const ws = sigOf(worldDrawers);
      if (ws !== worldSig || worldDirty) {
        worldSig = ws; worldDirty = false;
        world.g.clearRect(0, 0, WW, WH);
        for (const d of worldDrawers) d.fn(world.g);
        worldTex.needsUpdate = true;
      }
      const sig = sigOf(hudDrawers);
      if (sig !== hudSig || hudDirty) {
        hudSig = sig; hudDirty = false;
        hud.g.clearRect(0, 0, W, H);
        for (const d of hudDrawers) d.fn(hud.g);
        hudTex.needsUpdate = true;
      }

      renderer.setRenderTarget(rt);
      renderer.setViewport(0, 0, WW, WH);
      renderer.setClearColor(PAL.void, 1);
      renderer.autoClear = false;
      renderer.clear(true, true, true);
      renderer.render(scene, cam);
      renderer.render(worldScene, worldCam);
      renderer.setRenderTarget(null);
      renderer.setViewport(0, 0, view.bufW, view.bufH);
      renderer.setClearColor('#000000', 1);
      renderer.clear(true, true, true);
      renderer.setViewport(view.x, view.y, view.w, view.h);
      renderer.render(worldBlit.scene, blitCam);
      if (hudDrawers.length) renderer.render(hudBlit.scene, blitCam);
      renderer.autoClear = true;
    };

    ctx.events.log('render-setup', { internal: [WW, WH], scale: view.scale, buffer: [view.bufW, view.bufH] });
  },

  update(ctx, dt) {
    // 플레이어가 생기기 전까지: WASD/방향키로 카메라를 초당 64픽셀(Shift 3배)로 옮긴다.
    if (ctx.gfx.followTarget) return;
    const i = ctx.input;
    const sp = 64 * (i.down('ShiftLeft') ? 3 : 1) * dt;
    let dx = 0, dy = 0;
    if (i.down('KeyW') || i.down('ArrowUp')) dy -= 1;
    if (i.down('KeyS') || i.down('ArrowDown')) dy += 1;
    if (i.down('KeyA') || i.down('ArrowLeft')) dx -= 1;
    if (i.down('KeyD') || i.down('ArrowRight')) dx += 1;
    if (dx || dy) {
      const k = sp / Math.hypot(dx, dy);
      ctx.camera.position.x += dx * k;
      ctx.camera.position.z += dy * k;
    }
    for (let n = 0; n < ctx.config.cameras.length && n < 9; n++) {
      if (i.justPressed(`Digit${n + 1}`)) window.__game?.setCamera(ctx.config.cameras[n].name);
    }
    ctx.gfx.calib?.update();
  },
};

/* 픽셀 격자 보정 장면: 1px 선, 45도 계단, 스프라이트, 글자.
 * 흐릿한 확대나 반 픽셀 어긋남이 있으면 한눈에 보이게 만든 그림이다. 2번 시스템이 생기면 숨긴다. */
function makeCalibration(ctx) {
  const { THREE, scene, gfx } = ctx;
  const P = PAL;
  const size = 256;
  const { canvas, g } = pixelCanvas(size, size);
  g.fillStyle = P.pcb; g.fillRect(0, 0, size, size);
  const r = ctx.rng.fork('calib');
  g.fillStyle = P.pcbLite;
  for (let i = 0; i < 520; i++) g.fillRect(Math.floor(r.range(0, 255)), Math.floor(r.range(0, 255)), 1, 1);
  // 배선: 가로 → 45도 → 가로. 양 끝에 납땜 패드. 256 반복에서 끊기지 않게 타일 안에서 끝낸다.
  const px = (x, y, c, w = 1, h = 1) => { g.fillStyle = c; g.fillRect(x, y, w, h); };
  const pad = (x, y) => { px(x - 2, y - 2, P.trace, 5, 5); px(x - 1, y - 1, P.traceHi, 3, 3); px(x, y, P.pcbDeep); };
  const wire = (x0, y0, a, d, b) => {
    let x = x0, y = y0;
    for (let i = 0; i < a; i++) px(x++, y, P.trace);
    for (let i = 0; i < Math.abs(d); i++) { px(x++, y, P.trace); y += Math.sign(d); }
    for (let i = 0; i < b; i++) px(x++, y, P.trace);
    pad(x0, y0); pad(x, y);
  };
  for (let k = 0; k < 4; k++) { wire(12, 20 + k * 7, 40, 24, 60 - k * 4); wire(140, 160 + k * 7, 30, -22, 40 + k * 4); }
  wire(30, 232, 70, -20, 40); wire(158, 92, 20, 24, 40);
  const chip = (x, y, w, h) => {
    for (let i = 3; i < w - 3; i += 5) { px(x + i, y - 2, P.chipPin, 2, 2); px(x + i, y + h, P.chipPin, 2, 2); }
    px(x, y, P.chip, w, h); px(x + 1, y + 1, P.chipHi, w - 2, h - 2); px(x + 3, y + 3, P.chip, w - 6, h - 6);
    px(x + 4, y + 4, P.chipPin, 2, 2); for (let i = 9; i < w - 7; i += 3) px(x + i, y + (h >> 1), P.greyDk, 2, 2);
  };
  chip(180, 20, 48, 22); chip(36, 100, 30, 30); chip(96, 186, 40, 18); chip(200, 200, 26, 26);
  const tex = nearest(THREE, new THREE.CanvasTexture(canvas));
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  const plane = 8192;
  tex.repeat.set(plane / size, plane / size);
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(plane, plane),
    new THREE.MeshBasicMaterial({ map: tex }));
  floor.rotation.x = -Math.PI / 2;
  scene.add(floor);

  const robot = [
    '.....oooooo.....',
    '....oWWWWWWo....',
    '...oWssssssWo...',
    '...oWkkkkkkWo...',
    '...oWkvwvvkWo...',
    '...oWkkkkkkWo...',
    '....oWssssWo....',
    '..oooWWWWWWooo..',
    '.oWsoWyyyyWosWo.',
    '.oWsoWyyyyWosWo.',
    '.oooooWWWWooooo.',
    '....oWWooWWo....',
    '....oddooddo....',
    '....oooooooo....',
  ];
  const bug = [
    '..t....t..',
    '...toot...',
    't..orro..t',
    '.ttorroott',
    '...oRRo...',
    '.ttorrroot',
    't.orrrro.t',
    '...oooo...',
  ];
  const atlas = buildAtlas(THREE, [
    { name: 'robot', rows: robot, key: { o: P.ink, W: P.white, s: P.steel, k: P.chip, v: P.visor, w: P.white, y: P.yellow, d: P.steelDk } },
    { name: 'bug', rows: bug, key: { t: P.tan, k: P.ink, o: P.ink, r: P.red, R: P.redDk } },
    { name: 'shot', rows: ['.ooo.', 'ogGgo', 'oGGGo', 'ogGgo', '.ooo.'], key: { o: P.greenDk, g: P.green, G: P.white } },
  ]);
  const layer = gfx.layer(atlas, 600, { layer: 2, name: 'calib-sprites' });
  const state = { t: 0 };
  const label = () => [`${WW}x${WH} X${gfx.view.scale * ZOOM}`, `CAM ${gfx.center.x},${gfx.center.y}`];
  let hidden = false;
  gfx.onHud((h) => {
    if (!floor.visible || hidden) return;
    const [a, b] = label();
    h.fillStyle = P.ink;
    h.fillRect(4, 4, Math.max(a.length, b.length) * 6 + 7, 23);
    drawText(h, a, 8, 7, P.white);
    drawText(h, b, 8, 17, P.visor);
  }, () => (floor.visible && !hidden) + label().join());
  return {
    get visible() { return floor.visible; },
    set visible(v) { floor.visible = v; layer.mesh.visible = v; },
    /* 경기장이 생기면 바닥과 정보 패널만 숨기고, 임시 캐릭터는 다음 시스템까지 남긴다. */
    hideFloor() { hidden = true; floor.visible = false; },
    update() { state.t += 1 / 60; },
    place() {
      if (!layer.mesh.visible) return;
      layer.begin();
      const cx = gfx.center.x, cy = gfx.center.y;
      layer.push('robot', cx, cy);
      const dense = ctx.camera.position.y > 150; // horde 카메라: 빽빽하게 겹쳐 본다
      const n = dense ? 350 : 12;
      for (let k = 0; k < n; k++) {
        const a = k * (dense ? 2.39996 : Math.PI / 6) + state.t * 0.3;
        const d = dense ? 22 + Math.sqrt(k) * 6.5 + (k % 5) * 3 : 90;
        layer.push('bug', cx + Math.cos(a) * d * (dense ? 1 : 1), cy + Math.sin(a) * d * (dense ? 0.62 : 0.66));
      }
      for (let k = 0; k < 12; k++) {
        const a = k * Math.PI / 6 + state.t * 0.3, d = 18 + (state.t * 60 + k * 7) % 60;
        layer.push('shot', cx + Math.cos(a) * d, cy + Math.sin(a) * d * 0.66, { z: 5 });
      }
      layer.end();
    },
  };
}
