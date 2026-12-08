/* 이벤트 기록. 비평 에이전트(critic-play)는 코드를 보지 않으므로,
 * 판정이 언제 어떻게 일어났는지는 이 기록으로만 전달된다.
 *
 * 규칙: 게임 규칙에 영향을 주는 일은 모두 여기에 남긴다.
 *   예) attack-windup, attack-active, hit, dodge-iframe, damage, phase-change, checkpoint
 * frame은 시뮬레이션 틱 번호(1/60초 단위)라서 렌더 속도와 무관하다. */

export function createEventLog(getFrame, limit = 20000) {
  const list = [];
  return {
    list,
    log(type, data = {}) {
      if (list.length >= limit) list.shift();
      list.push({ frame: getFrame(), type, ...data });
    },
    clear() { list.length = 0; },
  };
}
