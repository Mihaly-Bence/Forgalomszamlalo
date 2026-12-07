/* Forgalomszámláló – függőség nélküli 3D nézet (WebGL2) a végleges látványmodellhez (forgalomszamlalo_latvany_protohoz.glb, tömörítve)
 * - beágyazott GLB betöltése (modell.js), alapszín-textúrák + KHR_texture_transform
 * - körbeforgatható kamera (húzás), eltolás, nagyítás (görgő / csippentés); magától nem mozdul
 * - a "kepernyo" objektum helyén átlátszó "ablak": mögötte az élő játék (iframe) látszik, takarással együtt
 * - képkockánként visszaadja a képernyő sarkainak és a dómgomboknak a képernyő-koordinátáit
 */
(function () {
  'use strict';

  // ---------- 4×4 mátrixok (oszlopfolytonos) ----------
  const M4 = {
    mul(a, b) {
      const o = new Float32Array(16);
      for (let c = 0; c < 4; c++) for (let r = 0; r < 4; r++) {
        let s = 0; for (let k = 0; k < 4; k++) s += a[k * 4 + r] * b[c * 4 + k]; o[c * 4 + r] = s;
      }
      return o;
    },
    persp(fovy, asp, n, f) {
      const t = 1 / Math.tan(fovy / 2), o = new Float32Array(16);
      o[0] = t / asp; o[5] = t; o[10] = (f + n) / (n - f); o[11] = -1; o[14] = 2 * f * n / (n - f); return o;
    },
    lookAt(e, c, u) {
      let z = [e[0] - c[0], e[1] - c[1], e[2] - c[2]]; let l = Math.hypot(...z); z = z.map(v => v / l);
      let x = [u[1] * z[2] - u[2] * z[1], u[2] * z[0] - u[0] * z[2], u[0] * z[1] - u[1] * z[0]]; l = Math.hypot(...x); x = x.map(v => v / l);
      const y = [z[1] * x[2] - z[2] * x[1], z[2] * x[0] - z[0] * x[2], z[0] * x[1] - z[1] * x[0]];
      return new Float32Array([x[0], y[0], z[0], 0, x[1], y[1], z[1], 0, x[2], y[2], z[2], 0,
        -(x[0] * e[0] + x[1] * e[1] + x[2] * e[2]), -(y[0] * e[0] + y[1] * e[1] + y[2] * e[2]), -(z[0] * e[0] + z[1] * e[1] + z[2] * e[2]), 1]);
    },
    trs(t = [0, 0, 0], q = [0, 0, 0, 1], s = [1, 1, 1]) {
      const [x, y, z, w] = q, o = new Float32Array(16);
      o[0] = (1 - 2 * (y * y + z * z)) * s[0]; o[1] = (2 * (x * y + z * w)) * s[0]; o[2] = (2 * (x * z - y * w)) * s[0];
      o[4] = (2 * (x * y - z * w)) * s[1]; o[5] = (1 - 2 * (x * x + z * z)) * s[1]; o[6] = (2 * (y * z + x * w)) * s[1];
      o[8] = (2 * (x * z + y * w)) * s[2]; o[9] = (2 * (y * z - x * w)) * s[2]; o[10] = (1 - 2 * (x * x + y * y)) * s[2];
      o[12] = t[0]; o[13] = t[1]; o[14] = t[2]; o[15] = 1; return o;
    },
    apply(m, p) {
      return [m[0] * p[0] + m[4] * p[1] + m[8] * p[2] + m[12], m[1] * p[0] + m[5] * p[1] + m[9] * p[2] + m[13],
        m[2] * p[0] + m[6] * p[1] + m[10] * p[2] + m[14], m[3] * p[0] + m[7] * p[1] + m[11] * p[2] + m[15]];
    },
    normal(m) {                              // a modellmátrix inverz-transzponáltjának 3×3 része
      const a = m[0], b = m[1], c = m[2], d = m[4], e = m[5], f = m[6], g = m[8], h = m[9], i = m[10];
      const A = e * i - f * h, B = -(d * i - f * g), C = d * h - e * g, det = a * A + b * B + c * C;
      return new Float32Array([A / det, B / det, C / det, -(b * i - c * h) / det, (a * i - c * g) / det, -(a * h - b * g) / det,
        (b * f - c * e) / det, -(a * f - c * d) / det, (a * e - b * d) / det]);
    }
  };

  const VS = `#version 300 es
  layout(location=0) in vec3 aP; layout(location=1) in vec3 aN; layout(location=2) in vec2 aUV;
  uniform mat4 uVP, uM; uniform mat3 uNM; out vec3 vN; out vec2 vUV; out vec3 vW;
  void main(){ vec4 w = uM * vec4(aP,1.0); vW = w.xyz; vN = uNM * aN; vUV = aUV; gl_Position = uVP * w; }`;
  const FS = `#version 300 es
  precision highp float;
  in vec3 vN; in vec2 vUV; in vec3 vW; out vec4 o;
  uniform vec4 uBase; uniform sampler2D uTex; uniform bool uHasTex; uniform mat3 uUVT; uniform vec3 uEye; uniform int uMode; uniform float uSpec;
  void main(){
    if (uMode == 1) { o = vec4(0.0); return; }             // "ablak" az élő játékra
    vec4 c = uBase; if (uHasTex) c *= texture(uTex, (uUVT * vec3(vUV,1.0)).xy);
    vec3 N = normalize(vN); if (!gl_FrontFacing) N = -N;
    vec3 L1 = normalize(vec3(0.45,1.0,0.85)), L2 = normalize(vec3(-0.8,0.35,0.25));
    float d = 0.40 + 0.58*max(dot(N,L1),0.0) + 0.22*max(dot(N,L2),0.0);
    vec3 V = normalize(uEye - vW), H = normalize(L1 + V);
    float s = pow(max(dot(N,H),0.0), 48.0) * uSpec;
    o = vec4(c.rgb * d + s, c.a);
  }`;

  function b64ToBuf(b64) { const bin = atob(b64), u = new Uint8Array(bin.length); for (let i = 0; i < bin.length; i++) u[i] = bin.charCodeAt(i); return u.buffer; }

  function parseGLB(buf) {
    const dv = new DataView(buf); const jl = dv.getUint32(12, true);
    const json = JSON.parse(new TextDecoder().decode(new Uint8Array(buf, 20, jl)));
    const bo = 20 + jl, bl = dv.getUint32(bo, true);
    return { json, bin: new Uint8Array(buf, bo + 8, bl) };
  }

  const COMP = { 5120: 1, 5121: 1, 5122: 2, 5123: 2, 5125: 4, 5126: 4 };
  const NC = { SCALAR: 1, VEC2: 2, VEC3: 3, VEC4: 4 };

  async function create(canvas, onFrame, opts = {}) {
    const O = Object.assign({
      screen: 'kepernyo',
      buttons: ['arcade_button.001', 'arcade_button', 'arcade_button.002', 'Adafruit_6261_60mm_square_button'],   // kék, zöld, piros, vissza
      target: [0, 0.78, -0.15], dist: 3.2, yaw: 0.5, pitch: 0.2, floor: true
    }, opts);
    const gl = canvas.getContext('webgl2', { alpha: true, premultipliedAlpha: true, antialias: true });
    if (!gl) throw new Error('A böngésző nem támogatja a WebGL2-t.');
    const sh = (t, s) => { const x = gl.createShader(t); gl.shaderSource(x, s); gl.compileShader(x); if (!gl.getShaderParameter(x, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(x)); return x; };
    const prog = gl.createProgram(); gl.attachShader(prog, sh(gl.VERTEX_SHADER, VS)); gl.attachShader(prog, sh(gl.FRAGMENT_SHADER, FS)); gl.linkProgram(prog);
    if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(prog));
    const U = {}; ['uVP', 'uM', 'uNM', 'uBase', 'uTex', 'uHasTex', 'uUVT', 'uEye', 'uMode', 'uSpec'].forEach(n => U[n] = gl.getUniformLocation(prog, n));

    const { json, bin } = parseGLB(b64ToBuf(window.FS_MODEL_B64));
    // textúrák
    const texs = await Promise.all((json.textures || []).map(async t => {
      const im = json.images[t.source], bv = json.bufferViews[im.bufferView], o = bv.byteOffset || 0;
      const bmp = await createImageBitmap(new Blob([bin.subarray(o, o + bv.byteLength)], { type: im.mimeType }));
      const tx = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, tx);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, bmp); gl.generateMipmap(gl.TEXTURE_2D);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.REPEAT); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.REPEAT);
      return tx;
    }));
    // bufferView-k feltöltése
    const glBufs = {};
    function bufFor(viewIdx, target) {
      const key = viewIdx + ':' + target; if (glBufs[key]) return glBufs[key];
      const bv = json.bufferViews[viewIdx], o = bv.byteOffset || 0, b = gl.createBuffer();
      gl.bindBuffer(target, b); gl.bufferData(target, bin.subarray(o, o + bv.byteLength), gl.STATIC_DRAW);
      return (glBufs[key] = b);
    }
    // anyagok
    const mats = (json.materials || []).map(m => {
      const pb = m.pbrMetallicRoughness || {}, bc = pb.baseColorTexture;
      let uvt = new Float32Array([1, 0, 0, 0, 1, 0, 0, 0, 1]);
      const tt = bc && bc.extensions && bc.extensions.KHR_texture_transform;
      if (tt) {
        const [ox, oy] = tt.offset || [0, 0], [sx, sy] = tt.scale || [1, 1], r = tt.rotation || 0, c = Math.cos(r), s = Math.sin(r);
        uvt = new Float32Array([c * sx, -s * sx, 0, s * sy, c * sy, 0, ox, oy, 1]);
      }
      const name = m.name || '';
      return { base: pb.baseColorFactor || [1, 1, 1, 1], tex: bc ? texs[bc.index] : null, uvt, blend: m.alphaMode === 'BLEND',
        spec: /metal|Sandblasted/i.test(name) ? 0.35 : /plastic|Material\.00/i.test(name) ? 0.22 : 0.08 };
    });
    const floorMat = { base: [0.83, 0.84, 0.85, 1], tex: null, uvt: new Float32Array([1, 0, 0, 0, 1, 0, 0, 0, 1]), blend: false, spec: 0.03 };
    // csomópontok → rajzolási lista
    const items = [], named = {};
    for (const ni of json.scenes[0].nodes) {
      const n = json.nodes[ni]; if (n.mesh === undefined) continue;
      const model = M4.trs(n.translation, n.rotation, n.scale);
      const node = { name: n.name, model, nm: M4.normal(model), offsetY: 0, prims: [] };
      named[n.name] = node;
      // a csomópont saját befoglaló doboza (a gombok tetejének és a képernyő sarkainak helyéhez)
      node.bmin = [1e9, 1e9, 1e9]; node.bmax = [-1e9, -1e9, -1e9];
      for (const p of json.meshes[n.mesh].primitives) { const a = json.accessors[p.attributes.POSITION]; for (let k = 0; k < 3; k++) { node.bmin[k] = Math.min(node.bmin[k], a.min[k]); node.bmax[k] = Math.max(node.bmax[k], a.max[k]); } }
      for (const p of json.meshes[n.mesh].primitives) {
        const vao = gl.createVertexArray(); gl.bindVertexArray(vao);
        const attr = (name, loc) => {
          const ai = p.attributes[name]; if (ai === undefined) { gl.disableVertexAttribArray(loc); if (loc === 1) gl.vertexAttrib3f(1, 0, 1, 0); return; }
          const a = json.accessors[ai], bv = json.bufferViews[a.bufferView];
          gl.bindBuffer(gl.ARRAY_BUFFER, bufFor(a.bufferView, gl.ARRAY_BUFFER));
          gl.enableVertexAttribArray(loc); gl.vertexAttribPointer(loc, NC[a.type], a.componentType, !!a.normalized, bv.byteStride || 0, a.byteOffset || 0);
        };
        attr('POSITION', 0); attr('NORMAL', 1); attr('TEXCOORD_0', 2);
        let count, itype = null, ioff = 0;
        if (p.indices !== undefined) {
          const a = json.accessors[p.indices]; gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, bufFor(a.bufferView, gl.ELEMENT_ARRAY_BUFFER));
          count = a.count; itype = a.componentType; ioff = a.byteOffset || 0;
        } else count = json.accessors[p.attributes.POSITION].count;
        gl.bindVertexArray(null);
        const mat = p.material !== undefined ? mats[p.material] : floorMat;
        node.prims.push({ vao, count, itype, ioff, mat });
      }
      items.push(node);
    }
    const screenNode = named[O.screen];
    const domeNodes = O.buttons.map(n => named[n]);
    // padló: világosszürke lap y = 0 magasságban, hogy a pult ne lebegjen
    if (O.floor) {
      const vao = gl.createVertexArray(); gl.bindVertexArray(vao);
      const pb = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, pb);
      gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-3, 0, -3, 3, 0, -3, 3, 0, 3, -3, 0, -3, 3, 0, 3, -3, 0, 3]), gl.STATIC_DRAW);
      gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 0, 0);
      gl.disableVertexAttribArray(1); gl.vertexAttrib3f(1, 0, 1, 0); gl.disableVertexAttribArray(2); gl.vertexAttrib2f(2, 0, 0);
      gl.bindVertexArray(null);
      const id = new Float32Array([1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1]);
      items.unshift({ name: '_padlo', model: id, nm: M4.normal(id), offsetY: 0, prims: [{ vao, count: 6, itype: null, ioff: 0, mat: floorMat }] });
    }

    // ---------- kamera ----------
    const target = O.target.slice();
    const cam = { yaw: O.yaw, pitch: O.pitch, dist: O.dist, lastUser: 0 };
    const FOV = 0.62;
    // Navigáció: bal gomb húzás = forgatás; jobb vagy középső gomb, illetve Shift + húzás = eltolás (pan);
    // görgő = nagyítás; dupla kattintás = alapnézet. Érintőképernyőn: egy ujj forgat, két ujj eltol és csippentve nagyít.
    const ptrs = new Map(); let mode = null, last = null;
    const touchUser = () => { cam.lastUser = performance.now(); };
    function pan(dx, dy) {
      const cp = Math.cos(cam.pitch), f = [-Math.sin(cam.yaw) * cp, -Math.sin(cam.pitch), -Math.cos(cam.yaw) * cp];
      let r = [-f[2], 0, f[0]]; const rl = Math.hypot(r[0], r[2]) || 1; r = [r[0] / rl, 0, r[2] / rl];       // jobbra (vízszintes)
      const u = [r[1] * f[2] - r[2] * f[1], r[2] * f[0] - r[0] * f[2], r[0] * f[1] - r[1] * f[0]];         // fel (a képernyő síkjában)
      const k = 2 * cam.dist * Math.tan(FOV / 2) / Math.max(1, canvas.clientHeight);                      // képpont → méter
      for (let a = 0; a < 3; a++) target[a] += (-dx * r[a] + dy * u[a]) * k;
      target[1] = Math.max(0.05, Math.min(2.2, target[1]));
      for (const a of [0, 2]) target[a] = Math.max(-2.5, Math.min(2.5, target[a]));
    }
    const center = () => { let x = 0, y = 0; for (const p of ptrs.values()) { x += p.x; y += p.y; } return { x: x / ptrs.size, y: y / ptrs.size }; };
    const spread = () => { const v = [...ptrs.values()]; return v.length < 2 ? 0 : Math.hypot(v[0].x - v[1].x, v[0].y - v[1].y); };
    canvas.addEventListener('contextmenu', e => e.preventDefault());
    canvas.addEventListener('pointerdown', e => {
      ptrs.set(e.pointerId, { x: e.clientX, y: e.clientY }); canvas.setPointerCapture(e.pointerId); touchUser();
      mode = ptrs.size >= 2 ? 'touch2' : (e.button === 1 || e.button === 2 || e.shiftKey) ? 'pan' : 'rotate';
      last = { ...center(), s: spread() };
    });
    canvas.addEventListener('pointermove', e => {
      if (!ptrs.has(e.pointerId)) return;
      ptrs.set(e.pointerId, { x: e.clientX, y: e.clientY });
      const c = center(), dx = c.x - last.x, dy = c.y - last.y;
      if (mode === 'rotate') { cam.yaw -= dx * 0.006; cam.pitch = Math.max(-0.05, Math.min(1.25, cam.pitch + dy * 0.004)); }
      else if (mode === 'pan') pan(dx, dy);
      else if (mode === 'touch2') { pan(dx, dy); const sp = spread(); if (last.s > 0 && sp > 0) cam.dist = Math.max(0.7, Math.min(5, cam.dist * last.s / sp)); }
      last = { ...c, s: spread() }; touchUser();
    });
    const up = e => { ptrs.delete(e.pointerId); mode = ptrs.size >= 2 ? 'touch2' : ptrs.size === 1 ? 'rotate' : null; if (ptrs.size) last = { ...center(), s: spread() }; };
    canvas.addEventListener('pointerup', up); canvas.addEventListener('pointercancel', up);
    canvas.addEventListener('wheel', e => { e.preventDefault(); cam.dist = Math.max(0.7, Math.min(5, cam.dist * Math.exp(e.deltaY * 0.001))); touchUser(); }, { passive: false });
    canvas.addEventListener('dblclick', () => {                       // alapnézet
      target.splice(0, 3, ...O.target); cam.yaw = O.yaw; cam.pitch = O.pitch; cam.dist = O.dist; touchUser();
    });

    let running = false, raf = 0;
    function frame(now) {
      if (!running) return;
      const dpr = Math.min(2, window.devicePixelRatio || 1);
      const W = canvas.clientWidth, H = canvas.clientHeight;
      if (canvas.width !== Math.round(W * dpr) || canvas.height !== Math.round(H * dpr)) { canvas.width = Math.round(W * dpr); canvas.height = Math.round(H * dpr); }
      // a nézet csak akkor mozdul, ha valaki forgatja (automatikus ringatás nincs)
      const yaw = cam.yaw;
      const eye = [target[0] + cam.dist * Math.sin(yaw) * Math.cos(cam.pitch), target[1] + cam.dist * Math.sin(cam.pitch), target[2] + cam.dist * Math.cos(yaw) * Math.cos(cam.pitch)];
      const VP = M4.mul(M4.persp(0.62, W / H, 0.05, 40), M4.lookAt(eye, target, [0, 1, 0]));

      gl.viewport(0, 0, canvas.width, canvas.height);
      gl.clearColor(0.56, 0.58, 0.6, 1); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
      gl.enable(gl.DEPTH_TEST); gl.disable(gl.CULL_FACE); gl.useProgram(prog);
      gl.uniformMatrix4fv(U.uVP, false, VP); gl.uniform3fv(U.uEye, eye); gl.uniform1i(U.uTex, 0);

      // a képernyő szembe néz-e velünk
      const c0 = M4.apply(screenNode.model, [0, 0, 0]), nrm = M4.apply(screenNode.model, [0, 1, 0]);
      const nv = [nrm[0] - c0[0], nrm[1] - c0[1], nrm[2] - c0[2]];
      const facing = nv[0] * (eye[0] - c0[0]) + nv[1] * (eye[1] - c0[1]) + nv[2] * (eye[2] - c0[2]) > 0;

      const draw = (node, mode) => {
        let m = node.model;
        if (node.offsetY) { m = new Float32Array(m); m[13] += node.offsetY; }
        gl.uniformMatrix4fv(U.uM, false, m); gl.uniformMatrix3fv(U.uNM, false, node.nm); gl.uniform1i(U.uMode, mode);
        for (const p of node.prims) {
          const mt = p.mat; gl.uniform4fv(U.uBase, mt.base); gl.uniform1f(U.uSpec, mt.spec);
          gl.uniform1i(U.uHasTex, mt.tex ? 1 : 0); gl.uniformMatrix3fv(U.uUVT, false, mt.uvt);
          if (mt.tex) { gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, mt.tex); }
          gl.bindVertexArray(p.vao);
          if (p.itype) gl.drawElements(gl.TRIANGLES, p.count, p.itype, p.ioff); else gl.drawArrays(gl.TRIANGLES, 0, p.count);
        }
      };
      // 1) átlátszatlan elemek
      gl.disable(gl.BLEND); gl.depthMask(true);
      for (const n of items) if (n !== screenNode && !n.prims.every(p => p.mat.blend)) draw(n, 0);
      // 2) a képernyő helyén "ablak" (átlátszó képpont) – mögötte az élő játék
      if (facing) { gl.depthFunc(gl.LEQUAL); draw(screenNode, 1); gl.depthFunc(gl.LESS); }
      // 3) áttetsző elemek (logók, gombikonok; hátulról nézve a képernyő régi textúrája)
      gl.enable(gl.BLEND); gl.blendFuncSeparate(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA, gl.ONE, gl.ONE_MINUS_SRC_ALPHA); gl.depthMask(false);
      for (const n of items) if (n.prims.every(p => p.mat.blend) && (n !== screenNode || !facing)) draw(n, 0);
      gl.depthMask(true); gl.disable(gl.BLEND); gl.bindVertexArray(null);

      // képernyő-koordináták a HTML rétegeknek
      const toCss = (p, model) => {
        const w = M4.apply(model, p), c = M4.apply(VP, w);
        if (c[3] <= 0.01) return null;
        return [(c[0] / c[3] * 0.5 + 0.5) * W, (1 - (c[1] / c[3] * 0.5 + 0.5)) * H];
      };
      const sx0 = screenNode.bmin[0], sx1 = screenNode.bmax[0], sz0 = screenNode.bmin[2], sz1 = screenNode.bmax[2];
      const corners = [[sx0, 0, sz0], [sx1, 0, sz0], [sx1, 0, sz1], [sx0, 0, sz1]].map(p => toCss(p, screenNode.model));
      const domes = domeNodes.map((n, i) => {
        if (!n) return null;
        const cx = (n.bmin[0] + n.bmax[0]) / 2, cz = (n.bmin[2] + n.bmax[2]) / 2, ty = n.bmax[1];
        const top = toCss([cx, ty, cz], n.model), side = toCss([n.bmax[0], ty, cz], n.model);
        if (!top || !side) return null;
        return { x: top[0], y: top[1], r: Math.max(14, Math.hypot(side[0] - top[0], side[1] - top[1])) };
      });
      onFrame && onFrame({ corners: corners.every(Boolean) && facing ? corners : null, domes });
      raf = requestAnimationFrame(frame);
    }

    return {
      start() { if (!running) { running = true; raf = requestAnimationFrame(frame); } },
      stop() { running = false; cancelAnimationFrame(raf); },
      press(i) {                                   // a gomb 6 mm-t lesüllyed
        const n = domeNodes[i]; if (!n) return; n.offsetY = -0.006; setTimeout(() => { n.offsetY = 0; }, 140);
      }
    };
  }

  window.FS3D = { create };
})();
