/* 9번 시스템: 소리. 게임 이벤트(ctx.events.log)를 가로채 같은 틱에 소리를 낸다.
 * 정해진 소리가 불리면 events 에 'sound' 로 남겨, 자동 검사(소리가 안 나는 캡처 모드)에서도 어느 프레임에 무슨 소리가 났는지 확인한다.
 * 같은 소리는 이름마다 틱당 상한과 재생 간격(쿨다운)이 있어 한 프레임에 8번을 넘기지 않는다. */
import { createSynth } from './synth.js';

const MAP = {
  cast: 'cast', hit: 'hit', 'level-up': 'levelup', 'player-hit': 'hurt', buy: 'buy',
  'buy-rejected': 'deny', 'insert-rejected': 'deny', 'give-bits': 'bits',
  'ui-click': 'open', 'player-dead': 'dead', 'queen-lay': 'queen', 'attack-windup': 'warn',
};
const COOLDOWN = { cast: 2, hit: 1, kill: 0, bits: 3, warn: 6, levelup: 30 }; // 틱 (처치는 보상 신호라 막지 않는다)
const PER_TICK = 3;   // 같은 소리 틱당 상한
const TOTAL_TICK = 8; // 한 틱 전체 상한(규칙: 같은 소리가 한 프레임에 8번 넘게 겹치지 않는다)

export default {
  name: '09-sound',

  init(ctx) {
    const { events, time } = ctx;
    const synth = createSynth({ silent: ctx.capture });
    this.synth = synth;
    ctx.synth = synth;
    const last = new Map();
    let tickOf = -1, total = 0, per = new Map();

    const play = (name) => {
      const f = time.frame;
      if (f !== tickOf) { tickOf = f; total = 0; per = new Map(); }
      const n = per.get(name) || 0;
      if (n >= PER_TICK || total >= TOTAL_TICK) return;
      if (f - (last.get(name) ?? -99) < (COOLDOWN[name] || 0)) return;
      last.set(name, f); per.set(name, n + 1); total++;
      synth.play(name);
      orig('sound', { name, voices: total });
    };

    const orig = events.log.bind(events);
    events.log = (type, data) => {
      const r = orig(type, data);
      if (type === 'kill') play(data && (data.elite || data.kind === 'queen' || data.kind === 'centipede') ? 'bigkill' : 'kill');
      else if (type === 'shop-open') play(data && data.source === 'levelup' ? 'levelup' : 'open');
      else if (type === 'sting-hit' && data && data.damaged === false) play('block');
      else if (MAP[type]) play(MAP[type]);
      return r;
    };

    if (!ctx.capture) {
      const wake = () => { synth.resume(); synth.music(ctx.settings?.music !== false); };
      window.addEventListener('pointerdown', wake);
      window.addEventListener('keydown', (e) => {
        if (e.code === 'KeyM' && !e.repeat) { synth.resume(); synth.toggleMute(); } else wake();
      });
    }
    ctx.api = Object.assign(ctx.api || {}, { soundNames: () => synth.names, soundRunning: () => synth.running });
  },
};
