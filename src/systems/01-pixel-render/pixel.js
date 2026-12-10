/* 픽셀 그림 도구: 문자열 격자 → 아틀라스 텍스처, 인스턴싱 스프라이트 층.
 * 규칙: 모든 텍스처는 NearestFilter, 밉맵 없음, 색 공간 변환 없음(팔레트 색 그대로).
 * 스프라이트 위치는 그리기 직전에 정수 픽셀로 반올림한다(왼쪽 위 모서리 기준). */
import { rgb } from './palette.js';

export function nearest(THREE, tex) {
  tex.magFilter = THREE.NearestFilter;
  tex.minFilter = THREE.NearestFilter;
  tex.generateMipmaps = false;
  tex.colorSpace = THREE.NoColorSpace;
  tex.needsUpdate = true;
  return tex;
}

/* s.outline = '#hex': 불투명 픽셀 둘레에 1px 테두리를 둘러(사방 한 칸씩 커진다) 겹쳐도 개체가 갈라져 보이게 한다. */
export function outlined(s) {
  if (!s.outline) return s;
  const w0 = Math.max(...s.rows.map((r) => r.length)), h0 = s.rows.length;
  const solid = (r, c) => { const ch = s.rows[r]?.[c]; return !!ch && ch !== '.' && ch !== ' '; };
  const rows = [];
  for (let r = -1; r <= h0; r++) {
    let line = '';
    for (let c = -1; c <= w0; c++) {
      if (solid(r, c)) line += s.rows[r][c];
      else if (solid(r - 1, c) || solid(r + 1, c) || solid(r, c - 1) || solid(r, c + 1)) line += '#';
      else line += '.';
    }
    rows.push(line);
  }
  return { ...s, rows, key: { ...s.key, '#': s.outline } };
}

/* sprites: [{ name, rows: ['..ab', ...], key: { a: '#hex', b: '#hex' } }]  '.' 과 ' ' 는 투명 */
export function buildAtlas(THREE, sprites, width = 512) {
  let x = 0, y = 0, rowH = 0;
  const placed = [];
  // s.outline = '#hex': 불투명 픽셀 둘레에 1px 테두리를 둘러(사방 한 칸씩 커진다) 겹쳐도 개체가 갈라져 보이게 한다.
  sprites = sprites.map(outlined);
  for (const s of sprites) {
    const w = Math.max(...s.rows.map((r) => r.length)), h = s.rows.length;
    if (x + w > width) { x = 0; y += rowH + 1; rowH = 0; }
    placed.push({ s, x, y, w, h });
    x += w + 1; rowH = Math.max(rowH, h);
  }
  let H = 1;
  while (H < y + rowH) H *= 2;
  const data = new Uint8Array(width * H * 4);
  const frames = {};
  for (const { s, x: px, y: py, w, h } of placed) {
    const cache = {};
    for (let r = 0; r < h; r++) {
      const row = s.rows[r];
      for (let c = 0; c < w; c++) {
        const ch = row[c];
        if (!ch || ch === '.' || ch === ' ') continue;
        const hex = s.key[ch];
        if (!hex) throw new Error(`스프라이트 ${s.name}: 글자 '${ch}' 의 색이 없음`);
        const col = cache[ch] || (cache[ch] = rgb(hex));
        const i = ((H - 1 - (py + r)) * width + (px + c)) * 4;
        data[i] = col[0]; data[i + 1] = col[1]; data[i + 2] = col[2]; data[i + 3] = 255;
      }
    }
    frames[s.name] = { w, h, u0: px / width, u1: (px + w) / width, vTop: 1 - py / H, vBot: 1 - (py + h) / H };
  }
  const tex = nearest(THREE, new THREE.DataTexture(data, width, H, THREE.RGBAFormat));
  return { tex, frames, width, height: H };
}

/* 같은 아틀라스를 쓰는 스프라이트 묶음 하나 = 그리기 호출 하나(InstancedMesh). */
export class SpriteLayer {
  constructor(THREE, atlas, max, { layer = 1, name = 'sprites' } = {}) {
    this.atlas = atlas; this.max = max; this.layer = layer; this.count = 0;
    const g = new THREE.InstancedBufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute([0, 0, 0, 1, 0, 0, 1, 0, 1, 0, 0, 1], 3));
    g.setIndex([0, 2, 1, 0, 3, 2]);
    this.pos = new Float32Array(max * 3);
    this.size = new Float32Array(max * 2);
    this.uv = new Float32Array(max * 4);
    this.tint = new Float32Array(max * 4);
    const ia = (arr, n) => new THREE.InstancedBufferAttribute(arr, n).setUsage(THREE.DynamicDrawUsage);
    g.setAttribute('iPos', this.aPos = ia(this.pos, 3));
    g.setAttribute('iSize', this.aSize = ia(this.size, 2));
    g.setAttribute('iUv', this.aUv = ia(this.uv, 4));
    g.setAttribute('iTint', this.aTint = ia(this.tint, 4));
    g.instanceCount = 0;
    const m = new THREE.ShaderMaterial({
      side: THREE.DoubleSide,
      uniforms: { map: { value: atlas.tex } },
      vertexShader: `
        attribute vec3 iPos; attribute vec2 iSize; attribute vec4 iUv; attribute vec4 iTint;
        varying vec2 vUv; varying vec4 vTint;
        void main() {
          vec3 p = iPos + vec3(position.x * iSize.x, 0.0, position.z * iSize.y);
          vUv = vec2(mix(iUv.x, iUv.y, position.x), mix(iUv.z, iUv.w, position.z));
          vTint = iTint;
          gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.0);
        }`,
      fragmentShader: `
        uniform sampler2D map; varying vec2 vUv; varying vec4 vTint;
        void main() {
          vec4 c = texture2D(map, vUv);
          if (c.a < 0.5) discard;
          gl_FragColor = vec4(mix(c.rgb, vTint.rgb, vTint.a), 1.0);
        }`,
    });
    this.mesh = new THREE.Mesh(g, m);
    this.mesh.frustumCulled = false;
    this.mesh.name = name;
    this.geo = g;
  }

  begin() { this.count = 0; }

  /* (x, y): 그림 가운데의 게임 좌표(픽셀). opts.tint = [r,g,b,a](0~1), opts.flip = 좌우 뒤집기, opts.z = 같은 층 안 앞뒤 보정 */
  push(name, x, y, opts) {
    if (this.count >= this.max) return;
    const f = this.atlas.frames[name];
    if (!f) throw new Error(`없는 스프라이트: ${name}`);
    const i = this.count++;
    const left = Math.round(x) - (f.w >> 1), top = Math.round(y) - (f.h >> 1);
    // 아래쪽(화면 아래)에 있을수록 앞에 그린다
    this.pos[i * 3] = left; this.pos[i * 3 + 1] = this.layer * 10 + (top + f.h) * 0.002 + (opts?.z || 0);
    this.pos[i * 3 + 2] = top;
    this.size[i * 2] = f.w; this.size[i * 2 + 1] = f.h;
    if (opts?.flip) { this.uv[i * 4] = f.u1; this.uv[i * 4 + 1] = f.u0; }
    else { this.uv[i * 4] = f.u0; this.uv[i * 4 + 1] = f.u1; }
    this.uv[i * 4 + 2] = f.vTop; this.uv[i * 4 + 3] = f.vBot;
    const t = opts?.tint;
    if (t) { this.tint[i * 4] = t[0]; this.tint[i * 4 + 1] = t[1]; this.tint[i * 4 + 2] = t[2]; this.tint[i * 4 + 3] = t[3]; }
    else this.tint[i * 4 + 3] = 0;
  }

  end() {
    const n = this.count;
    this.geo.instanceCount = n;
    this.mesh.visible = n > 0;
    // 길이 0 인 범위는 WebGL 에서 '끝까지'라는 뜻이라 버퍼 전체를 올리게 된다. 비었으면 올리지 않는다.
    if (!n) return;
    for (const a of [this.aPos, this.aSize, this.aUv, this.aTint]) {
      a.clearUpdateRanges();
      a.addUpdateRange(0, n * a.itemSize);
      a.needsUpdate = true;
    }
  }
}

/* 사각 픽셀을 바로 찍는 2D 캔버스(스무딩 없음). 큰 바닥 그림이나 화면 UI 에 쓴다. */
export function pixelCanvas(w, h) {
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  const g = c.getContext('2d', { willReadFrequently: false });
  g.imageSmoothingEnabled = false;
  return { canvas: c, g };
}
