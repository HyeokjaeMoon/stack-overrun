/* 자동 플레이의 클리어율(30분 뒤 보스까지 처치한 비율): node tools/clear-rate.mjs [--runs 24] [--jobs 6] [-- sim 에 넘길 인자]
 * 사람이 아니라 단순한 로봇이 하는 플레이라 사람의 클리어율과는 다를 수 있다. */
import { spawn } from 'node:child_process';
import fs from 'node:fs';
const argv = process.argv.slice(2);
const take = (k, d) => { const i = argv.indexOf(`--${k}`); if (i < 0) return d; const v = +argv[i + 1]; argv.splice(i, 2); return v; };
const RUNS = take('runs', 24), JOBS = take('jobs', 6);
let next = 1;
const rows = [];
const one = (seed) => new Promise((res, rej) => {
  const out = `clear-${seed}`;
  const p = spawn(process.execPath, ['tools/sim.mjs', '--builds', 'mix', '--seeds', '1', '--from', String(seed), '--max', '2400', '--out', out, ...argv], { stdio: ['ignore', 'ignore', 'inherit'] });
  p.on('exit', (code) => {
    if (code) return rej(new Error(`seed ${seed}: ${code}`));
    const r = JSON.parse(fs.readFileSync(`critique/sim/${out}.json`)).runs.mix[0];
    fs.unlinkSync(`critique/sim/${out}.json`);
    rows.push(r); console.log(`seed ${seed}: ${Math.round(r.sec)}초 ${r.queenDead ? '클리어' : ''} lv${r.levels}${r.queenLeft ? ` 보스 남은 체력 ${r.queenLeft}` : ''}`); res();
  });
});
await Promise.all(Array.from({ length: JOBS }, async () => { while (next <= RUNS) await one(next++); }));
const secs = rows.map((r) => Math.round(r.sec)).sort((a, b) => a - b);
const wins = rows.filter((r) => r.queenDead).length;
console.log(`클리어 ${wins}/${RUNS} (${Math.round((wins / RUNS) * 100)}%)`);
console.log(`30분 도달 ${rows.filter((r) => r.sec >= 1800).length}/${RUNS}, 생존(초) ${secs.join(' ')}`);
console.log(`평균 레벨 ${(rows.reduce((s, r) => s + r.levels, 0) / RUNS).toFixed(1)}`);
