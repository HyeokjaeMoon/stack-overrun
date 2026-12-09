/* 모든 캡처/측정 도구가 같이 쓰는 브라우저 실행부.
 *
 * - 헤드리스 Chromium은 GPU가 있어도 기본으로 소프트웨어 렌더러(SwiftShader)를 쓴다.
 *   그러면 스크린샷은 나와도 성능 숫자는 의미가 없다. 그래서 운영체제별 GPU 플래그를 주고,
 *   실제로 잡힌 GPU 이름을 확인해서 소프트웨어면 멈춘다(--allow-software 로 무시 가능).
 * - 콘솔 에러나 페이지 에러가 하나라도 나오면 실패로 끝낸다(--allow-errors 로 무시 가능).
 * - 처음 한 번: npm install && npx playwright install chromium */
import { chromium } from 'playwright';
import fs from 'node:fs';
import path from 'node:path';
import { startServer, CONFIG, ROOT } from './serve.mjs';

export const args = parseArgs(process.argv.slice(2));
export { CONFIG, ROOT };

function parseArgs(list) {
  const o = {};
  for (let i = 0; i < list.length; i++) {
    const a = list[i];
    if (!a.startsWith('--')) continue;
    const k = a.slice(2);
    const v = list[i + 1];
    if (v === undefined || v.startsWith('--')) o[k] = true; else { o[k] = v; i++; }
  }
  return o;
}

function gpuFlags() {
  const common = [
    '--ignore-gpu-blocklist', '--enable-gpu-rasterization', '--enable-unsafe-webgpu',
    '--disable-background-timer-throttling', '--autoplay-policy=no-user-gesture-required',
    '--mute-audio', // 검사 중에는 사람 컴퓨터에서 소리가 나지 않게 한다
    // 측정할 때 모니터 주사율(60Hz)에 묶이지 않게 한다. 묶이면 p99가 예산 근처에서 흔들려 판정이 무의미해진다.
    '--disable-gpu-vsync', '--disable-frame-rate-limit',
  ];
  if (args.software) return ['--mute-audio', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--disable-gpu-vsync', '--disable-frame-rate-limit'];
  if (process.platform === 'win32') return [...common, '--use-angle=d3d11'];
  if (process.platform === 'darwin') return [...common, '--use-angle=metal'];
  return [...common, '--use-angle=vulkan', '--enable-features=Vulkan,VulkanFromANGLE'];
}

/* query: URL 뒤에 붙일 옵션 객체. 예) { capture: 1, tier: 'high' } */
export async function openGame(query = {}) {
  const { server, port } = await startServer(0);
  const [w, h] = (args.size || CONFIG.resolution.join('x')).split('x').map(Number);
  const browser = await chromium.launch({
    headless: !args.headed,
    channel: args.channel || undefined,   // --channel chrome 이면 설치된 Chrome 사용
    args: gpuFlags(),
  });
  const page = await browser.newPage({ viewport: { width: w, height: h }, deviceScaleFactor: 1 });
  const errors = [];
  page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
  page.on('pageerror', (e) => errors.push(String(e)));

  // --local-three: CDN 대신 node_modules/three 에서 three.js를 준다(오프라인용, npm i -D three@<버전>).
  if (args['local-three']) {
    const base = path.join(ROOT, 'node_modules', 'three');
    if (!fs.existsSync(base)) { console.error('[실패] node_modules/three 가 없습니다. npm i -D three@<index.html의 버전>'); process.exit(1); }
    await page.route(/cdn\.jsdelivr\.net\/npm\/three@[^/]+\//, (route) => {
      const rel = new URL(route.request().url()).pathname.replace(/^\/npm\/three@[^/]+\//, '');
      const file = path.join(base, rel);
      if (!file.startsWith(base) || !fs.existsSync(file)) return route.fulfill({ status: 404, body: 'not found' });
      return route.fulfill({ status: 200, contentType: 'text/javascript', body: fs.readFileSync(file) });
    });
  }

  const q = new URLSearchParams({ seed: CONFIG.seed, tier: args.tier || CONFIG.defaultTier, ...query });
  await page.goto(`http://127.0.0.1:${port}/?${q}`);
  const ok = await page.waitForFunction(() => window.__gameReady, null, { timeout: 120000 })
    .then(() => page.evaluate(() => window.__gameReady));
  const info = ok ? await page.evaluate(() => window.__game.info()) : null;

  const close = async () => { await browser.close(); server.close(); };
  const assertClean = async (label = '') => {
    if (errors.length && !args['allow-errors']) {
      await close();
      console.error(`\n[실패] 콘솔 에러 ${errors.length}건 ${label}\n` + errors.slice(0, 10).map((e) => '  ' + e).join('\n'));
      process.exit(1);
    }
  };

  if (!ok) { await assertClean('(부팅 중)'); await close(); console.error('[실패] 게임이 부팅되지 않았습니다.'); process.exit(1); }
  if (/swiftshader|llvmpipe|software|basic render/i.test(info.gpu) && !args['allow-software'] && !args.software) {
    await close();
    console.error(`[실패] 소프트웨어 렌더러가 잡혔습니다: ${info.gpu}\n` +
      '  GPU 드라이버와 플래그를 확인하세요. 화면만 필요하면 --allow-software (성능 숫자는 무의미).');
    process.exit(1);
  }
  console.log(`GPU: ${info.gpu} | ${info.backend} | tier ${info.tier} | ${w}x${h}`);
  return { page, browser, info, errors, close, assertClean, size: [w, h] };
}

export function stamp() {
  return new Date().toISOString().replace(/[:T]/g, '-').slice(0, 19);
}
