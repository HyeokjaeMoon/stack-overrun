/* 5번 시스템: 코드 스택 실행기. 규칙은 src/rules/(runtime, effects, stack), 여기서는 연결과 그리기만 한다.
 * ctx.stack = 실행기(setStack, lines, trigger ...). 캡처 도구는 window.__game.setStack([...]) 으로 스택을 바꾼다. */
import { createRuntime } from '../../rules/runtime.js';
import { insertError, uniqueTaken } from '../../rules/stack.js';
import { attackSprites, TINT } from './sprites.js';
import { PRESETS } from './presets.js';

export default {
  name: '05-code-runtime',

  init(ctx) {
    const { gfx, events, player } = ctx;
    ctx.run = ctx.run || { t: 0 };
    ctx.run.bits = 0; ctx.run.kills = 0;
    const rt = createRuntime({ rng: ctx.rng.fork('stack'), events, world: ctx.enemies, player, run: ctx.run });
    ctx.stack = rt;
    this.rt = rt;
    player.absorb = rt.absorb;
    // 데이터 조각 줍기는 7번 시스템에서 생긴다. 그 전까지는 처치를 줍기로 친다.
    ctx.enemies.onKill((e) => { rt.signal('pickup'); rt.addFx('death', { x: e.x, y: e.y, life: 12 }); });

    ctx.api = Object.assign(ctx.api || {}, {
      setStack: (lines) => rt.setStack(lines),
      /* 한 줄 끝(또는 index 자리)에 블록을 끼워 본다. 안 되면 이유를 기록하고 false */
      insert(line, id, index) {
        const lines = rt.stackIds();
        const ids = lines[line] || [];
        const at = index ?? ids.length;
        const reason = uniqueTaken(lines, [], id) ? 'unique' : insertError(ids, id, at);
        if (reason) { events.log('insert-rejected', { line, block: id, reason }); return false; }
        ids.splice(at, 0, id);
        lines[line] = ids;
        rt.setStack(lines);
        return true;
      },
    });

    const atlas = gfx.buildAtlas(attackSprites(), 256);
    const ground = gfx.layer(atlas, 5000, { layer: 1.5, name: 'attack-ground' });
    const over = gfx.layer(atlas, 5000, { layer: 2.85, name: 'attack-over' });

    gfx.onPlace(() => {
      const t = rt.tick, p = player;
      ground.begin(); over.begin();
      const L = gfx.center.x - gfx.W / 2 - 8, R = gfx.center.x + gfx.W / 2 + 8;
      const T = gfx.center.y - gfx.H / 2 - 8, B = gfx.center.y + gfx.H / 2 + 8;
      const dot = (layer, x, y, col, size = 'd2') => { if (x > L && x < R && y > T && y < B) layer.push(size, x, y, { tint: TINT[col] }); };
      const ring = (layer, x, y, r, col, step = 4, phase = 0, size = 'd2') => {
        const n = Math.max(8, Math.round((Math.PI * 2 * r) / step));
        for (let i = 0; i < n; i++) {
          const a = (i / n) * Math.PI * 2 + phase;
          dot(layer, x + Math.cos(a) * r, y + Math.sin(a) * r, col, size);
        }
      };
      const line = (layer, x0, y0, x1, y1, col, step = 2, size = 'd2', wobble = 0) => {
        const len = Math.hypot(x1 - x0, y1 - y0), n = Math.max(1, Math.round(len / step));
        const nx = -(y1 - y0) / (len || 1), ny = (x1 - x0) / (len || 1);
        for (let i = 0; i <= n; i++) {
          const k = i / n;
          const w = wobble ? Math.sin(i * 1.9 + t * 1.3) * wobble * Math.sin(Math.PI * k) : 0;
          dot(layer, x0 + (x1 - x0) * k + nx * w, y0 + (y1 - y0) * k + ny * w, col, size);
        }
      };

      // 지속 공격은 블록마다 생김새가 다르다: 불씨=불꽃, 산성=거품, 감속=서리, 블랙홀=검은 구멍과 소용돌이
      for (const f of rt.fields) {
        const col = f.a.col;
        if (f.pull) {
          const core = Math.max(7, f.r * 0.22);
          for (let y = -core; y <= core; y += 3) for (let x = -core; x <= core; x += 3) if (x * x + y * y <= core * core) ground.push('void', f.x + x, f.y + y);
          ring(ground, f.x, f.y, core + 2, 'white', 4, t * 0.1, 'd1');
          for (let arm = 0; arm < 4; arm++) {
            for (let i = 0; i < 18; i++) {
              const k = i / 18, d = core + 3 + (f.r - core - 3) * k;
              const a = arm * (Math.PI / 2) + t * 0.09 + k * 2.4;
              dot(ground, f.x + Math.cos(a) * d, f.y + Math.sin(a) * d, col, k < 0.6 ? 'd2' : 'd1');
            }
          }
          continue;
        }
        const id = f.a.id;
        if (id === 'a08') ring(ground, f.x, f.y, f.r, col, 2.5, 0, 'd1');          // 불씨: 실선
        else if (id === 'a19') ring(ground, f.x, f.y, f.r, col, 9, t * 0.02, 'd3'); // 산성: 굵은 점
        else for (let i = 0; i < 4; i++) {                                          // 감속: 끊긴 네 조각 호
          for (let j = 0; j < 10; j++) { const a = i * (Math.PI / 2) + j * 0.1 + 0.3; dot(ground, f.x + Math.cos(a) * f.r, f.y + Math.sin(a) * f.r, col, 'd2'); }
        }
        const n = Math.max(3, Math.round((f.r * f.r) / 150));
        for (let i = 0; i < n; i++) {
          const d = Math.sqrt((i + 0.5) / n) * (f.r - 4), a = i * 2.39996;
          const x = f.x + Math.cos(a) * d, y = f.y + Math.sin(a) * d;
          if (x < L || x > R || y < T || y > B) continue;
          if (id === 'a08') ground.push(`ember-${Math.floor((t + i * 5) / 6) % 2}`, x, y);
          else if (id === 'a19') ground.push(`bubble-${(t + i * 13) % 40 < 30 ? 0 : 1}`, x, y);
          else ground.push('frost', x, y);
        }
      }
      for (const m of rt.mines) ground.push(`mine-${Math.floor(t / 20) % 2}`, m.x, m.y);
      for (const b of rt.bombs) {
        ground.push('bomb', b.x, b.y);
        ring(ground, b.x, b.y, b.r * (b.fuse / 60), b.a.col, 6);
      }

      // 돌아다니는 톱날
      for (const o of rt.orbits) {
        for (let k = 0; k < o.count; k++) {
          const a = o.ang + (k / o.count) * Math.PI * 2;
          // 회전 톱날 = 톱니바퀴, 궤도 방패 = 둥근 구슬
          over.push(o.a.id === 'a06' ? 'orb' : `saw-${Math.floor(t / 3) % 2}`, p.x + Math.cos(a) * o.radius, p.y - 3 + Math.sin(a) * o.radius);
          for (let i = 3; i < 9; i++) dot(over, p.x + Math.cos(a - i * 0.12) * o.radius, p.y - 3 + Math.sin(a - i * 0.12) * o.radius, o.a.col, i < 6 ? 'd2' : 'd1');
        }
      }
      for (const l of rt.lasers) {
        line(over, p.x + Math.cos(l.ang) * 12, p.y - 3 + Math.sin(l.ang) * 12, p.x + Math.cos(l.ang) * l.len, p.y - 3 + Math.sin(l.ang) * l.len, l.a.col, 2, 'd2');
      }
      for (const s of rt.summons) {
        over.push(s.drone ? `drone-${Math.floor(t / 4) % 2}` : 'turret', s.x, s.y - (s.drone ? 0 : 4));
        if (!s.drone) ring(ground, s.x, s.y + 2, 11, s.a.col, 5, 0, 'd1');
      }

      for (const b of rt.bullets) {
        if (b.x < L || b.x > R || b.y < T || b.y > B) continue;
        over.push(`${b.big ? 'big' : b.small ? 'mini' : 'shot'}-${b.a.col}`, b.x, b.y);
        const sp = Math.hypot(b.vx, b.vy);
        dot(over, b.x - (b.vx / sp) * 5, b.y - (b.vy / sp) * 5, b.a.col, 'd1');
      }

      for (const f of rt.fx) {
        const k = f.age / f.life;
        if (f.type === 'ring') {
          // 터지는 모양은 블록마다 다르다
          const r = f.r * Math.min(1, 0.45 + k * 1.2);
          if (f.via === 'm22' || f.via === 'm15') {            // 처치 폭발: 별 모양 불꽃살
            for (let i = 0; i < 8; i++) {
              const a = i * (Math.PI / 4) + 0.39;
              line(over, f.x + Math.cos(a) * r * 0.35, f.y + Math.sin(a) * r * 0.35, f.x + Math.cos(a) * r, f.y + Math.sin(a) * r, k < 0.35 ? 'white' : f.col, 3, k < 0.6 ? 'd2' : 'd1');
            }
          } else if (f.id === 'a04') {                         // 지뢰: X 자 폭발
            for (let i = 0; i < 4; i++) {
              const a = i * (Math.PI / 2) + Math.PI / 4;
              line(over, f.x, f.y, f.x + Math.cos(a) * r * 1.2, f.y + Math.sin(a) * r * 1.2, k < 0.4 ? 'white' : f.col, 2, 'd3');
            }
          } else if (f.id === 'a09') {                         // 전기 펄스: 톱니 고리
            const n = 24;
            for (let i = 0; i < n; i++) {
              const a0 = (i / n) * Math.PI * 2, a1 = ((i + 1) / n) * Math.PI * 2;
              const r0 = i % 2 ? r : r - 6, r1 = i % 2 ? r - 6 : r;
              line(ground, f.x + Math.cos(a0) * r0, f.y + Math.sin(a0) * r0, f.x + Math.cos(a1) * r1, f.y + Math.sin(a1) * r1, f.col, 2.5, 'd1');
            }
          } else if (f.id === 'a05') {                         // 원형 파동: 굵은 두 겹 실선
            ring(ground, f.x, f.y, r, f.col, 2, 0, 'd2');
            ring(ground, f.x, f.y, r - 5, f.col, 2.5, 0, 'd1');
          } else ring(ground, f.x, f.y, r, f.col, k < 0.5 ? 3 : 6);
        } else if (f.type === 'boom') {
          ring(over, f.x, f.y, f.r * Math.min(1, k * 2), f.col, 3, 0, 'd3');
          ring(over, f.x, f.y, f.r * Math.min(1, k * 2) * 0.65, 'white', 4);
        } else if (f.type === 'bolt') {
          for (let i = 1; i < f.points.length; i++) {
            line(over, f.points[i - 1].x, f.points[i - 1].y, f.points[i].x, f.points[i].y, f.age < 3 ? 'white' : f.col, 2, k < 0.6 ? 'd2' : 'd1', 4);
          }
        } else if (f.type === 'beam') {
          const x1 = f.x + Math.cos(f.ang) * f.len, y1 = f.y + Math.sin(f.ang) * f.len;
          line(over, f.x + Math.cos(f.ang) * 10, f.y + Math.sin(f.ang) * 10, x1, y1, f.col, 2, k < 0.4 ? 'd3' : 'd1');
        } else if (f.type === 'arc') {
          const rs = f.fill ? [f.r * 0.45, f.r * 0.7, f.r * (0.75 + k * 0.25)] : [f.r * (0.7 + k * 0.3)];
          for (const r of rs) {
            const n = Math.max(4, Math.round((r * f.half * 2) / 3));
            for (let i = 0; i <= n; i++) {
              const a = f.ang - f.half + (i / n) * f.half * 2;
              dot(over, f.x + Math.cos(a) * r, f.y + Math.sin(a) * r, f.col, f.fill ? 'd2' : 'd3');
            }
          }
        } else if (f.type === 'strike') {
          line(over, f.x + 6, f.y - 40, f.x, f.y, f.age < 3 ? 'white' : f.col, 2, 'd2', 5);
        } else if (f.type === 'tracer') {
          // 포탑·드론의 사격선: 쏜 곳에서 맞은 곳까지
          line(over, f.x, f.y, f.tx, f.ty, f.age < 4 ? 'white' : f.col, f.age < 7 ? 2 : 5, f.age < 4 ? 'd2' : 'd1');
          ring(over, f.x, f.y, 2 + f.age * 0.4, f.col, 3, 0, 'd1');
          ring(over, f.tx, f.ty, 3 + f.age * 0.6, f.col, 3, 0, 'd2');
        } else if (f.type === 'spark') {
          const d = 2 + f.age;
          for (let i = 0; i < 4; i++) dot(over, f.x + (i < 2 ? -d : d), f.y + (i % 2 ? -d : d), f.col, 'd1');
        } else if (f.type === 'death') {
          const d = 2 + f.age * 1.2;
          for (let i = 0; i < 6; i++) dot(over, f.x + Math.cos(i * 1.047) * d, f.y + Math.sin(i * 1.047) * d, f.age < 5 ? 'white' : 'red', f.age < 7 ? 'd2' : 'd1');
        } else if (f.type === 'heal') {
          for (let i = 0; i < 3; i++) { const x = p.x - 8 + i * 8, y = p.y - 6 - f.age * 0.6 - (i % 2) * 3; line(over, x - 2, y, x + 2, y, 'green', 2, 'd1'); line(over, x, y - 2, x, y + 2, 'green', 2, 'd1'); }
        }
      }
      if (rt.shield > 0.05) ring(over, p.x, p.y - 3, 17, 'sky', 7, t * 0.03, 'd1');
      ground.end(); over.end();
    });
  },

  onCamera(ctx, name) {
    const rt = this.rt;
    rt.reset();
    ctx.run.bits = 0; ctx.run.kills = 0;
    rt.setStack(PRESETS[name] || PRESETS.start);
  },

  update(ctx, dt) {
    this.rt.update(dt);
  },
};
