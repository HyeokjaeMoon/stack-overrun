/* 시스템 등록부. 기획서의 "만드는 순서"대로 하나씩 추가한다.
 *
 * 시스템 하나 = 파일 하나(또는 폴더 하나)이고 아래 모양을 따른다.
 *   export default {
 *     name: '01-terrain',
 *     async init(ctx) {},          // 장면에 물체를 만든다. 텍스처/소리도 여기서 코드로 생성한다.
 *     update(ctx, dt) {},          // 1/60초 고정 틱. 규칙에 영향을 주는 일은 ctx.events.log()로 남긴다.
 *     beforeRender(ctx) {},        // 선택: 그리기 직전 보간이나 카메라 후처리
 *   };
 *
 * ctx: { THREE, scene, camera, renderer, config, tier, tierName, rng, events, input, time, capture }
 * 플레이어 시스템이 카메라를 직접 움직이기 시작하면 init 안에서 ctx.useFreeCamera = false 로 둔다.
 */
import pixelRender from './01-pixel-render/index.js';
import arena from './02-arena/index.js';
import player from './03-player/index.js';
import enemies from './04-enemies/index.js';
import codeRuntime from './05-code-runtime/index.js';
import codeEditor from './06-code-editor/index.js';
import supply from './07-supply/index.js';
import effects from './08-effects/index.js';
import sound from './09-sound/index.js';
import flow from './10-flow/index.js';

export const SYSTEMS = [
  pixelRender,
  arena,
  player,
  enemies,
  codeRuntime,
  codeEditor,
  supply,
  effects,
  sound,
  flow,
];
