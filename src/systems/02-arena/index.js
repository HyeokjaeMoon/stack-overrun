/* 2번 시스템: 회로판 경기장(3구역 바닥).
 * 바닥은 끝이 없고, 판의 시간에 따라 구역이 바뀐다(0~10분 메모리, 10~20분 CPU 코어, 20분~ 손상된 섹터).
 * 구역이 바뀔 때는 화면 가운데에서 16px 블록 단위로 새 바닥이 번져 나온다.
 * 고정 카메라 memory / core / sector 는 해당 구역을 바로 보여 준다. */
import { ZONES, TILE, paintZone } from './tiles.js';

export const ZONE_SECONDS = 600;
const WIPE_TICKS = 90;

export default {
  name: '02-arena',

  init(ctx) {
    const { THREE, scene, gfx } = ctx;
    const rng = ctx.rng.fork('arena');
    const textures = ZONES.map((z) => {
      const r = rng.fork(z.id);
      const { base, glow } = paintZone(z, r.next);
      return [base, glow].map((c) => {
        const t = gfx.nearest(new THREE.CanvasTexture(c));
        t.flipY = false;
        t.wrapS = t.wrapT = THREE.RepeatWrapping;
        return t;
      });
    });

    const mat = new THREE.ShaderMaterial({
      side: THREE.DoubleSide,
      uniforms: {
        base: { value: textures[0][0] }, glow: { value: textures[0][1] }, hot: { value: new THREE.Color() },
        base2: { value: textures[0][0] }, glow2: { value: textures[0][1] }, hot2: { value: new THREE.Color() },
        center: { value: new THREE.Vector2() }, wipe: { value: -1 }, pulse: { value: 0 }, pulse2: { value: 0 },
      },
      vertexShader: `
        varying vec2 vW;
        void main() {
          vec4 w = modelMatrix * vec4(position, 1.0);
          vW = w.xz;
          gl_Position = projectionMatrix * viewMatrix * w;
        }`,
      fragmentShader: `
        uniform sampler2D base, glow, base2, glow2; uniform vec3 hot, hot2;
        uniform vec2 center; uniform float wipe, pulse, pulse2;
        varying vec2 vW;
        float hash(vec2 p) { return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }
        void main() {
          vec2 uv = fract(floor(vW) / ${TILE}.0 + 0.5 / ${TILE}.0);
          bool second = false;
          if (wipe >= 0.0) {
            vec2 cell = floor(vW / 16.0);
            float d = length(cell * 16.0 + 8.0 - center) + hash(cell) * 48.0;
            second = d < wipe;
          }
          vec3 c = second ? texture2D(base2, uv).rgb : texture2D(base, uv).rgb;
          float m = second ? texture2D(glow2, uv).r : texture2D(glow, uv).r;
          if (m > 0.5) c = mix(c, second ? hot2 : hot, second ? pulse2 : pulse);
          gl_FragColor = vec4(c, 1.0);
        }`,
    });
    // THREE.Color 는 선형 공간으로 바꿔 담으므로 팔레트 값을 그대로 넣는다
    const setHot = (u, i) => u.value.setStyle(ZONES[i].hot, THREE.LinearSRGBColorSpace);

    const geo = new THREE.PlaneGeometry(gfx.WW + 32, gfx.WH + 32);
    geo.rotateX(-Math.PI / 2);
    const floor = new THREE.Mesh(geo, mat);
    floor.frustumCulled = false;
    scene.add(floor);
    gfx.calib?.hideFloor();

    const state = { zone: 0, next: -1, wipeStart: 0, override: -1 };
    const u = mat.uniforms;
    const apply = () => {
      u.base.value = textures[state.zone][0]; u.glow.value = textures[state.zone][1]; setHot(u.hot, state.zone);
      if (state.next >= 0) { u.base2.value = textures[state.next][0]; u.glow2.value = textures[state.next][1]; setHot(u.hot2, state.next); }
    };
    apply();
    this.apply = apply;

    // 구역마다 맥박 박자가 다르다. 계단식 밝기(픽셀아트의 팔레트 순환처럼).
    const pulseOf = (zone, frame) => {
      if (zone === 1) { const t = (frame % 72) / 72; return t < 0.12 ? 1 : t < 0.24 ? 0.7 : t < 0.36 ? 0.35 : t < 0.5 ? 0.6 : 0.2; }
      if (zone === 2) return [0, 0.9, 0.2, 0, 0, 0.6, 0, 0][Math.floor(frame / 7) % 8];
      return [0, 0.25, 0.5, 0.25][Math.floor(frame / 30) % 4];
    };

    this.state = state;
    ctx.arena = {
      zones: ZONES,
      get zone() { return state.next >= 0 ? state.next : state.zone; },
      /* 구역 바꾸기. instant=false 면 번지는 전환 효과 */
      setZone(i, instant = false) {
        if (i === this.zone) return;
        if (instant) { state.zone = i; state.next = -1; }
        else { state.next = i; state.wipeStart = ctx.time.frame; }
        apply();
        ctx.events.log('zone', { zone: ZONES[i].id });
      },
    };

    gfx.onPlace(() => {
      floor.position.set(gfx.center.x, 0, gfx.center.y);
      u.center.value.set(gfx.center.x, gfx.center.y);
      u.pulse.value = pulseOf(state.zone, ctx.time.frame);
      if (state.next >= 0) {
        u.wipe.value = (ctx.time.frame - state.wipeStart) / WIPE_TICKS * 620;
        u.pulse2.value = pulseOf(state.next, ctx.time.frame);
      } else u.wipe.value = -1;
    });
  },

  onCamera(ctx, name) {
    const i = ZONES.findIndex((z) => z.id === name);
    this.state.override = i;
    ctx.arena.setZone(i < 0 ? 0 : i, true);
  },

  update(ctx) {
    const s = this.state;
    if (s.next >= 0 && ctx.time.frame - s.wipeStart >= WIPE_TICKS) {
      s.zone = s.next; s.next = -1; this.apply();
    }
    if (s.override >= 0) return;
    // 판의 시간(run.t 가 있으면 그것)에 맞춰 구역을 고른다
    const t = ctx.run ? ctx.run.t : 0;
    const want = Math.min(2, Math.floor(t / ZONE_SECONDS));
    if (ctx.run && want !== ctx.arena.zone) ctx.arena.setZone(want);
  },
};
