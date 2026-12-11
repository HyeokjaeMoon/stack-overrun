/* 5번 시스템: 코드 스택 실행기. 규칙은 src/rules/(runtime, effects, stack), 여기서는 연결과 그리기만 한다.
 * ctx.stack = 실행기(setStack, lines, trigger ...). 캡처 도구는 window.__game.setStack([...]) 으로 스택을 바꾼다. */
import { createRuntime, STILL_TICKS } from '../../rules/runtime.js';
import { insertError, uniqueTaken } from '../../rules/stack.js';
import { attackSprites } from './sprites.js';
import { drawAttacks } from './draw.js';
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
    ctx.enemies.onKill((e) => { rt.addFx('death', { x: e.x, y: e.y, life: 12 }); });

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
    const outline = gfx.layer(atlas, 5000, { layer: 2.84, name: 'attack-outline' });
    const over = gfx.layer(atlas, 5000, { layer: 2.85, name: 'attack-over' });

    gfx.onPlace(() => {
      ground.begin(); over.begin(); outline.begin();
      drawAttacks(rt, player, ground, over, {
        L: gfx.center.x - gfx.WW / 2 - 8, R: gfx.center.x + gfx.WW / 2 + 8,
        T: gfx.center.y - gfx.WH / 2 - 8, B: gfx.center.y + gfx.WH / 2 + 8,
      }, outline);
      ground.end(); over.end(); outline.end();
    });

    /* 정지 보너스 게이지: 정지 블록을 쓰는 스택일 때만, 체력 막대 아래. 주황 = 남은 시간, 다 떨어지면 붉게 깜빡인다 */
    const shown = () => !player.dead && rt.usesStill();
    gfx.onWorldHud((h) => {
      if (!shown()) return;
      const s = gfx.worldToScreen(player.x, player.y), w = 24, x = Math.round(s.x - w / 2), y = Math.round(s.y) + 23;
      h.fillStyle = '#0d0f14'; h.fillRect(x - 1, y - 1, w + 2, 5);
      if (rt.cool > 0) { h.fillStyle = '#ffa53a'; h.fillRect(x, y, Math.ceil((w * rt.cool) / STILL_TICKS), 3); }
      else { h.fillStyle = (rt.tick >> 4) & 1 ? '#ff4a4a' : '#5a1a1a'; h.fillRect(x, y, w, 3); }
    }, () => { if (!shown()) return ''; const s = gfx.worldToScreen(player.x, player.y); return `heat${rt.cool},${rt.cool ? 0 : (rt.tick >> 4) & 1},${s.x},${s.y}`; });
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
