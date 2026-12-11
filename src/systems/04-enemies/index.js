/* 4번 시스템: 버그 무리. 규칙은 src/rules/enemies.js, 여기서는 연결과 그리기만 한다.
 * ctx.enemies = 버그 세계(spawn, hit, query, nearest, list ...). ctx.run.t = 판 시간(초).
 * 고정 카메라: start 는 실제 게임처럼 자연 등장, 나머지는 비평용 장면(등장 멈춤, 로봇은 맞지만 죽지 않음). */
import { createEnemyWorld, WINDUP_TICKS, MANTIS_WINDUP, FUSE_TICKS, BLAST_R, MAX_BUGS } from '../../rules/enemies.js';
import { bugSprites } from './sprites.js';
import { scenario } from './scenarios.js';

const ANIM = { flea: 6, mite: 7, mitelet: 4, mantis: 6, bomber: 4, roller: 6, ant: 4, beetle: 8, fly: 2, wasp: 3, centipede: 5, queen: 16 };
const FLASH = [1, 1, 1, 1];

export default {
  name: '04-enemies',

  init(ctx) {
    const { gfx, events } = ctx;
    const atlas = gfx.buildAtlas(bugSprites(), 2048);
    const shadows = gfx.layer(atlas, 900, { layer: 1, name: 'bug-shadows' });
    const crawl = gfx.layer(atlas, 2200, { layer: 2, name: 'bugs' });
    const air = gfx.layer(atlas, 800, { layer: 2.4, name: 'bugs-air' });
    const elite = gfx.layer(atlas, 300, { layer: 2.7, name: 'bugs-elite' });
    const fx = gfx.layer(atlas, 700, { layer: 4, name: 'bug-fx' });

    const world = createEnemyWorld({ rng: ctx.rng.fork('enemies'), events });
    ctx.enemies = world;
    ctx.run = ctx.run || { t: 0 };
    this.world = world;
    this.tick = 0;

    const recoil = new WeakMap(), RECOIL = [7, 7, 6, 5, 4, 3, 2, 1];
    gfx.onPlace(() => {
      const t = this.tick, p = ctx.player;
      const L = gfx.center.x - gfx.WW / 2 - 48, R = gfx.center.x + gfx.WW / 2 + 48;
      const T = gfx.center.y - gfx.WH / 2 - 48, B = gfx.center.y + gfx.WH / 2 + 48;
      const on = (x, y) => x > L && x < R && y > T && y < B;
      // 무리가 클수록 일반 버그를 바닥색 쪽으로 가라앉혀, 그 위의 공격과 로봇이 먼저 보이게 한다
      const crowd = Math.min(1, Math.max(0, world.list.length - 60) / 180);
      const dim = crowd > 0 ? [0.05, 0.1, 0.09, 0.38 * crowd] : null;
      shadows.begin(); crawl.begin(); air.begin(); elite.begin(); fx.begin();

      for (const real of world.list) {
        // 맞은 버그는 그림만 잠깐 뒤로 젖혀졌다 돌아온다(규칙의 위치는 그대로라 장판·블랙홀에는 영향이 없다)
        if (real.flash > 0) recoil.set(real, t);
        const age = t - (recoil.get(real) ?? -99);
        let e = real;
        if (age >= 0 && age < RECOIL.length) {
          const dx = real.x - p.x, dy = real.y - p.y, d = Math.hypot(dx, dy) || 1;
          const k = RECOIL[age] * (real.elite || real.kind === 'centipede' ? 1 : 0.6);
          e = Object.create(real, { x: { value: real.x + (dx / d) * k }, y: { value: real.y + (dy / d) * k } });
        }
        // 정예 표식: 몸을 두른 분홍 테두리(스프라이트)와 머리 위 왕관(가장 위). 원판은 몸을 삼켜서 쓰지 않는다
        if (e.elite && on(e.x, e.y)) fx.push('crown', e.x, e.y - 26 - (Math.floor(t / 16) % 2), { z: 2 });
        const f = Math.floor((t + e.phase) / ANIM[e.kind]) % 2;
        const blink = Math.floor((t + e.phase) / 8) % 2;
        const suffix = e.elite ? `-e${blink}` : '';
        // 정예는 반쯤만 번쩍여 분홍 테두리가 남는다
        const tint = e.flash > 0 ? (e.elite ? [1, 1, 1, 0.4] : FLASH) : e.elite ? null : dim;
        const opts = tint ? { tint } : undefined;
        if (e.segs) {
          const layer = e.elite ? elite : crawl;
          for (let i = e.segs.length - 1; i >= 0; i--) {
            const s = e.segs[i];
            if (!on(s.x, s.y)) continue;
            const part = s.tail ? 'pedeTail' : 'pedeSeg';
            // 마디마다 다리 박자를 어긋나게 해서 물결처럼 움직인다. 앞 마디가 위에 온다.
            // 맞은 마디만 번쩍인다
            layer.push(`${part}-${s.dir}-${(f + i) % 2}${suffix}`, s.x, s.y, { z: (e.segs.length - i) * 0.05, tint: s.flash > 0 ? FLASH : e.elite ? null : dim });
            if (e.elite) layer.push(`${part}-${s.dir}-${(f + i) % 2}-b${blink}`, s.x, s.y, { z: -1.5 });
          }
          if (on(e.x, e.y)) {
            layer.push(`pedeHead-${e.dir}-${f}${suffix}`, e.x, e.y, { tint, z: 1 });
            if (e.elite) layer.push(`pedeHead-${e.dir}-${f}-b${blink}`, e.x, e.y, { z: -1.5 });
          }
          continue;
        }
        if (!on(e.x, e.y)) continue;
        if (e.kind === 'wasp') {
          const wind = e.state === 'windup';
          // 예비 동작: 몸 색은 그대로 둔다(희게 번쩍이면 벌레 모양이 뭉개진다). 자세·고리·점선으로 알린다
          (e.elite ? elite : air).push(`wasp-${e.dir}-${(wind ? 2 : 0) + f}${suffix}`, e.x, e.y, opts);
          if (wind && p) {
            // 경고 고리 + 쏠 방향 점선
            fx.push(`warn-${Math.floor(e.stateT / 5) % 2}`, e.x, e.y);
            const a = Math.atan2(p.y - e.y, p.x - e.x);
            // 조준 점선: 점이 하나씩 늘어 로봇 앞까지 닿는다
            const n = 1 + Math.floor((e.stateT / WINDUP_TICKS) * 5);
            const gap = Math.max(8, (Math.hypot(p.x - e.x, p.y - e.y) - 32) / 5);
            for (let i = 0; i < Math.min(6, n); i++) fx.push('aim', e.x + Math.cos(a) * (18 + i * gap), e.y + Math.sin(a) * (18 + i * gap));
          }
        } else if (e.kind === 'fly') {
          (e.elite ? elite : air).push(`fly-${e.dir}-${f}${suffix}`, e.x, e.y + (f ? -1 : 0), opts);
        } else if (e.kind === 'flea') {
          // 뛰는 동안 몸이 뜨고 그림자는 바닥에 남는다
          const h = e.state === 'hop' ? Math.round(Math.sin((e.stateT / 20) * Math.PI) * 9) : 0;
          if (h) shadows.push('fly-shadow', e.x, e.y + 4);
          (e.elite ? elite : crawl).push(`flea-${e.dir}-${e.state === 'hop' ? 1 : 0}${suffix}`, e.x, e.y - h, opts);
        } else if (e.kind === 'mantis') {
          const wind = e.state === 'windup';
          const x = e.x + (wind ? (Math.floor(e.stateT / 2) % 2 ? 1 : -1) : 0); // 돌진 전에 부르르 떤다
          (e.elite ? elite : crawl).push(`mantis-${e.dir}-${e.state === 'move' || e.state === 'dash' ? f : 0}${suffix}`, x, e.y, opts);
          if (wind) {
            const n = Math.min(10, 4 + Math.floor((e.stateT / MANTIS_WINDUP) * 8));
            const at = (d, side) => fx.push('fuse', e.x + e.hx * d - e.hy * side, e.y + e.hy * d + e.hx * side);
            for (let i = 0; i < n; i++) at(20 + i * 9, 0);
            // 점선 끝에는 늘 큰 화살촉: 어느 쪽으로 가는지 보인다
            const tip = 20 + n * 9 + 6;
            for (const k of [0, 1, 2, 3]) { at(tip - k * 6, k * 5); if (k) at(tip - k * 6, -k * 5); }
          }
        } else if (e.kind === 'bomber') {
          const wind = e.state === 'windup';
          const flick = wind && Math.floor(e.stateT / 4) % 2;
          (e.elite ? elite : air).push(`bomber-${e.dir}-${f}${suffix}`, e.x, e.y, flick ? { tint: [1, 0.35, 0.2, 0.7] } : opts);
          if (wind) {
            // 터지는 범위를 점으로 두른다
            const n = 24, lit = Math.ceil((e.stateT / FUSE_TICKS) * n);
            for (let i = 0; i < lit; i++) fx.push('fuse', e.x + Math.cos((i / n) * Math.PI * 2) * BLAST_R, e.y + Math.sin((i / n) * Math.PI * 2) * BLAST_R);
          }
        } else if (e.kind === 'roller' && e.state === 'roll') {
          (e.elite ? elite : crawl).push(`rollball-${e.dir}-${Math.floor(t / 4) % 2}${suffix}`, e.x, e.y, opts);
        } else {
          (e.elite ? elite : crawl).push(`${e.kind}-${e.dir}-${f}${suffix}`, e.x, e.y, opts);
        }
      }
      for (const s of world.stings) if (on(s.x, s.y)) fx.push(`sting-${s.dir}`, s.x, s.y);
      for (const b of world.blasts) if (on(b.x, b.y)) fx.push(`blast-${b.age < 4 ? 0 : b.age < 9 ? 1 : 2}`, b.x, b.y);
      for (const q of world.pops) fx.push(q.age < 6 ? 'pop-0' : 'pop-1', q.x, q.y);
      shadows.end(); crawl.end(); air.end(); elite.end(); fx.end();
    });
  },

  onCamera(ctx, name) {
    const world = this.world;
    world.clear();
    if (ctx.player) { world.focus.x = ctx.player.x; world.focus.y = ctx.player.y; }
    const live = name === 'start';
    world.spawning = live;
    if (ctx.player) ctx.player.god = !live;
    if (!live) scenario(world, name, ctx.player, ctx.rng.fork(`scene-${name}`));
    ctx.run.t = 0;
    ctx.gfx.markHud();
  },

  update(ctx, dt) {
    this.tick++;
    if (ctx.hitStop > 0) { ctx.hitStop--; for (const e of this.world.list) if (e.flash > 0) e.flash--; return; } // 큰 버그를 맞힌 순간 2틱 멈칫(히트스톱)
    this.world.update(dt, ctx.player);
    if (this.world.spawning) ctx.run.t = this.world.t;
  },

  limits: { MAX_BUGS },
};
