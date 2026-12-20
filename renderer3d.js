// Zero-dependency 16-bit Nintendo-Style WebGL 3D Renderer for the 4D Slice Engine
// Features:
// - Nearest-neighbor 16x16 pixel-art textured blocks (grass, sand, brick, asphalt, checker, etc.)
// - Articulated 3D pixel-art Dog protagonist (modeled after user's sable-and-white pup!)
// - Rotating 3D Pizza Slice goal with crust, melted cheese, pepperoni, basil & rising steam
// - 3D Pixel Key shapes, drop shadows, transparent backdrop compositing, and 4D ghost slices

(function (global) {
  'use strict';

  function hexToRgb(hex) {
    if (!hex || typeof hex !== 'string') return [0.75, 0.80, 0.88];
    let s = hex.replace('#', '').trim();
    if (s.length === 3) s = s[0] + s[0] + s[1] + s[1] + s[2] + s[2];
    const n = parseInt(s, 16);
    if (isNaN(n)) return [0.75, 0.80, 0.88];
    return [((n >> 16) & 255) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255];
  }

  function hslToRgb(h, s, l) {
    h = ((h % 1) + 1) % 1;
    const hue2rgb = (p, q, t) => {
      if (t < 0) t += 1;
      if (t > 1) t -= 1;
      if (t < 1 / 6) return p + (q - p) * 6 * t;
      if (t < 1 / 2) return q;
      if (t < 2 / 3) return p + (q - p) * (2 / 3 - t) * 6;
      return p;
    };
    const q = l < 0.5 ? l * (1 + s) : l + s - l * s;
    const p = 2 * l - q;
    return [hue2rgb(p, q, h + 1 / 3), hue2rgb(p, q, h), hue2rgb(p, q, h - 1 / 3)];
  }

  // Minimal 4x4 column-major matrix math
  const Mat4 = {
    identity() {
      const m = new Float32Array(16);
      m[0] = m[5] = m[10] = m[15] = 1;
      return m;
    },
    multiply(a, b) {
      const out = new Float32Array(16);
      for (let col = 0; col < 4; col++) {
        for (let row = 0; row < 4; row++) {
          out[col * 4 + row] =
            a[0 * 4 + row] * b[col * 4 + 0] +
            a[1 * 4 + row] * b[col * 4 + 1] +
            a[2 * 4 + row] * b[col * 4 + 2] +
            a[3 * 4 + row] * b[col * 4 + 3];
        }
      }
      return out;
    },
    translate(tx, ty, tz) {
      const m = Mat4.identity();
      m[12] = tx; m[13] = ty; m[14] = tz;
      return m;
    },
    rotateZ(rad) {
      const m = Mat4.identity();
      const c = Math.cos(rad), s = Math.sin(rad);
      m[0] = c; m[1] = s; m[4] = -s; m[5] = c;
      return m;
    },
    rotateY(rad) {
      const m = Mat4.identity();
      const c = Math.cos(rad), s = Math.sin(rad);
      m[0] = c; m[2] = -s; m[8] = s; m[10] = c;
      return m;
    },
    rotateX(rad) {
      const m = Mat4.identity();
      const c = Math.cos(rad), s = Math.sin(rad);
      m[5] = c; m[6] = s; m[9] = -s; m[10] = c;
      return m;
    },
    scale(sx, sy, sz) {
      const m = Mat4.identity();
      m[0] = sx; m[5] = sy; m[10] = sz;
      return m;
    },
    perspective(fovRad, aspect, near, far) {
      const f = 1 / Math.tan(fovRad * 0.5);
      const nf = 1 / (near - far);
      const m = new Float32Array(16);
      m[0] = f / aspect;
      m[5] = f;
      m[10] = (far + near) * nf;
      m[11] = -1;
      m[14] = 2 * far * near * nf;
      return m;
    },
    ortho(left, right, bottom, top, near, far) {
      const m = new Float32Array(16);
      const lr = 1 / (left - right);
      const bt = 1 / (bottom - top);
      const nf = 1 / (near - far);
      m[0] = -2 * lr;
      m[5] = -2 * bt;
      m[10] = 2 * nf;
      m[12] = (left + right) * lr;
      m[13] = (top + bottom) * bt;
      m[14] = (far + near) * nf;
      m[15] = 1;
      return m;
    },
    lookAt(eye, target, up) {
      let zx = eye[0] - target[0];
      let zy = eye[1] - target[1];
      let zz = eye[2] - target[2];
      let len = Math.hypot(zx, zy, zz) || 1;
      zx /= len; zy /= len; zz /= len;

      let xx = up[1] * zz - up[2] * zy;
      let xy = up[2] * zx - up[0] * zz;
      let xz = up[0] * zy - up[1] * zx;
      len = Math.hypot(xx, xy, xz) || 1;
      xx /= len; xy /= len; xz /= len;

      const yx = zy * xz - zz * xy;
      const yy = zz * xx - zx * xz;
      const yz = zx * xy - zy * xx;

      const m = new Float32Array(16);
      m[0] = xx; m[1] = yx; m[2] = zx; m[3] = 0;
      m[4] = xy; m[5] = yy; m[6] = zy; m[7] = 0;
      m[8] = xz; m[9] = yz; m[10] = zz; m[11] = 0;
      m[12] = -(xx * eye[0] + xy * eye[1] + xz * eye[2]);
      m[13] = -(yx * eye[0] + yy * eye[1] + yz * eye[2]);
      m[14] = -(zx * eye[0] + zy * eye[1] + zz * eye[2]);
      m[15] = 1;
      return m;
    },
    modelBox(cx, cy, cz, sx, sy, sz, rotZ = 0) {
      const m = new Float32Array(16);
      const c = Math.cos(rotZ);
      const s = Math.sin(rotZ);
      m[0] = c * sx;  m[1] = s * sx;  m[2] = 0;   m[3] = 0;
      m[4] = -s * sy; m[5] = c * sy;  m[6] = 0;   m[7] = 0;
      m[8] = 0;       m[9] = 0;       m[10] = sz; m[11] = 0;
      m[12] = cx;     m[13] = cy;     m[14] = cz; m[15] = 1;
      return m;
    },
  };

  function compileShader(gl, type, src) {
    const sh = gl.createShader(type);
    gl.shaderSource(sh, src);
    gl.compileShader(sh);
    if (!gl.getShaderParameter(sh, gl.COMPILE_STATUS)) {
      console.error('Shader error:', gl.getShaderInfoLog(sh));
      return null;
    }
    return sh;
  }

  function createProgram(gl, vsSrc, fsSrc) {
    const p = gl.createProgram();
    gl.attachShader(p, compileShader(gl, gl.VERTEX_SHADER, vsSrc));
    gl.attachShader(p, compileShader(gl, gl.FRAGMENT_SHADER, fsSrc));
    gl.linkProgram(p);
    if (!gl.getProgramParameter(p, gl.LINK_STATUS)) {
      console.error('Program link error:', gl.getProgramInfoLog(p));
      return null;
    }
    return p;
  }

  // Unit cube geometry [-0.5, 0.5]^3 with normals and per-face UVs
  function createUnitCubeData() {
    const p = 0.5;
    const faces = [
      { n: [0, 0, 1],  v: [[-p,-p, p], [ p,-p, p], [ p, p, p], [-p, p, p]], uv: [[0,0],[1,0],[1,1],[0,1]] },
      { n: [0, 0, -1], v: [[-p, p,-p], [ p, p,-p], [ p,-p,-p], [-p,-p,-p]], uv: [[0,0],[1,0],[1,1],[0,1]] },
      { n: [1, 0, 0],  v: [[ p,-p,-p], [ p, p,-p], [ p, p, p], [ p,-p, p]], uv: [[0,0],[1,0],[1,1],[0,1]] },
      { n: [-1, 0, 0], v: [[-p, p,-p], [-p,-p,-p], [-p,-p, p], [-p, p, p]], uv: [[0,0],[1,0],[1,1],[0,1]] },
      { n: [0, 1, 0],  v: [[ p, p,-p], [-p, p,-p], [-p, p, p], [ p, p, p]], uv: [[0,0],[1,0],[1,1],[0,1]] },
      { n: [0, -1, 0], v: [[-p,-p,-p], [ p,-p,-p], [ p,-p, p], [-p,-p, p]], uv: [[0,0],[1,0],[1,1],[0,1]] },
    ];
    const verts = [];
    const norms = [];
    const uvs = [];
    for (const f of faces) {
      const idx = [0, 1, 2, 0, 2, 3];
      for (const i of idx) {
        verts.push(...f.v[i]);
        norms.push(...f.n);
        uvs.push(...f.uv[i]);
      }
    }
    const edges = [
      -p,-p,-p,  p,-p,-p,   p,-p,-p,  p, p,-p,   p, p,-p, -p, p,-p,  -p, p,-p, -p,-p,-p,
      -p,-p, p,  p,-p, p,   p,-p, p,  p, p, p,   p, p, p, -p, p, p,  -p, p, p, -p,-p, p,
      -p,-p,-p, -p,-p, p,   p,-p,-p,  p,-p, p,   p, p,-p,  p, p, p,  -p, p,-p, -p, p, p,
    ];
    return {
      verts: new Float32Array(verts),
      norms: new Float32Array(norms),
      uvs: new Float32Array(uvs),
      edges: new Float32Array(edges),
    };
  }

  // 3D Triangular Wedge Prism (for the juicy 16-bit Pizza Slice!)
  // Pointy tip at (+0.52, 0), wide crust edge at (-0.42, ±0.44), thickness z in [-0.07, +0.07]
  function createWedgeData() {
    const t0 = [0.54, 0.0];
    const t1 = [-0.42, 0.44];
    const t2 = [-0.42, -0.44];
    const zB = -0.065;
    const zT = 0.065;
    const verts = [];
    const norms = [];
    const uvs = [];
    function tri(a, b, c) {
      const ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2];
      const vx = c[0] - a[0], vy = c[1] - a[1], vz = c[2] - a[2];
      let nx = uy * vz - uz * vy;
      let ny = uz * vx - ux * vz;
      let nz = ux * vy - uy * vx;
      const l = Math.hypot(nx, ny, nz) || 1;
      nx /= l; ny /= l; nz /= l;
      verts.push(...a, ...b, ...c);
      norms.push(nx, ny, nz, nx, ny, nz, nx, ny, nz);
      uvs.push(0.5, 0.5, 0, 1, 1, 1);
    }
    // Top face (+Z)
    tri([t0[0], t0[1], zT], [t1[0], t1[1], zT], [t2[0], t2[1], zT]);
    // Bottom face (-Z)
    tri([t0[0], t0[1], zB], [t2[0], t2[1], zB], [t1[0], t1[1], zB]);
    // Side 1 (t0 -> t1)
    tri([t0[0], t0[1], zB], [t1[0], t1[1], zB], [t1[0], t1[1], zT]);
    tri([t0[0], t0[1], zB], [t1[0], t1[1], zT], [t0[0], t0[1], zT]);
    // Side 2 (t1 -> t2, crust edge)
    tri([t1[0], t1[1], zB], [t2[0], t2[1], zB], [t2[0], t2[1], zT]);
    tri([t1[0], t1[1], zB], [t2[0], t2[1], zT], [t1[0], t1[1], zT]);
    // Side 3 (t2 -> t0)
    tri([t2[0], t2[1], zB], [t0[0], t0[1], zB], [t0[0], t0[1], zT]);
    tri([t2[0], t2[1], zB], [t0[0], t0[1], zT], [t2[0], t2[1], zT]);
    return {
      verts: new Float32Array(verts),
      norms: new Float32Array(norms),
      uvs: new Float32Array(uvs),
      count: verts.length / 3,
    };
  }

  class Renderer3D {
    constructor(canvas) {
      this.canvas = canvas;
      const gl = canvas.getContext('webgl', { antialias: false, alpha: true, premultipliedAlpha: false });
      if (!gl) throw new Error('WebGL not supported in this browser.');
      this.gl = gl;

      this.camera = {
        yaw: -0.62,
        pitch: 0.58,
        distance: 17.5,
        ortho: true,
        target: [0, 0, 1.0],
      };

      this._initShaders();
      this._initBuffers();
      this.textures = global.PixelArt ? global.PixelArt.createTextures(gl) : {};
      this.walkPhase = 0;
    }

    _initShaders() {
      const gl = this.gl;
      const litVS = `
        attribute vec3 aPos;
        attribute vec3 aNorm;
        attribute vec2 aUV;
        uniform mat4 uVP;
        uniform mat4 uModel;
        uniform vec2 uUVScale;
        varying vec3 vNorm;
        varying vec2 vUV;
        void main() {
          vec4 wp = uModel * vec4(aPos, 1.0);
          vNorm = normalize(mat3(uModel[0].xyz, uModel[1].xyz, uModel[2].xyz) * aNorm);
          vUV = aUV * uUVScale;
          gl_Position = uVP * wp;
        }
      `;
      const litFS = `
        precision mediump float;
        varying vec3 vNorm;
        varying vec2 vUV;
        uniform vec4 uColor;
        uniform float uEmissive;
        uniform float uUseTex;
        uniform sampler2D uTex;
        void main() {
          vec3 n = normalize(vNorm);
          vec3 keyDir = normalize(vec3(0.42, -0.52, 0.88));
          vec3 fillDir = normalize(vec3(-0.6, 0.5, 0.35));
          float diff = max(dot(n, keyDir), 0.0);
          float fill = max(dot(n, fillDir), 0.0) * 0.28;
          // Crisp 16-bit stepped cel/SNES shading!
          float rawShade = 0.52 + diff * 0.48 + fill + n.z * 0.12;
          float shade = clamp(floor(rawShade * 6.0 + 0.5) / 6.0, 0.42, 1.15);
          vec4 texCol = mix(vec4(1.0), texture2D(uTex, vUV), uUseTex);
          vec3 base = uColor.rgb * texCol.rgb;
          vec3 col = mix(base * shade, base, uEmissive);
          gl_FragColor = vec4(col, uColor.a * texCol.a);
        }
      `;
      this.litProg = createProgram(gl, litVS, litFS);
      this.litLoc = {
        aPos: gl.getAttribLocation(this.litProg, 'aPos'),
        aNorm: gl.getAttribLocation(this.litProg, 'aNorm'),
        aUV: gl.getAttribLocation(this.litProg, 'aUV'),
        uVP: gl.getUniformLocation(this.litProg, 'uVP'),
        uModel: gl.getUniformLocation(this.litProg, 'uModel'),
        uColor: gl.getUniformLocation(this.litProg, 'uColor'),
        uEmissive: gl.getUniformLocation(this.litProg, 'uEmissive'),
        uUseTex: gl.getUniformLocation(this.litProg, 'uUseTex'),
        uUVScale: gl.getUniformLocation(this.litProg, 'uUVScale'),
        uTex: gl.getUniformLocation(this.litProg, 'uTex'),
      };

      const lineVS = `
        attribute vec3 aPos;
        uniform mat4 uVP;
        uniform mat4 uModel;
        void main() {
          gl_Position = uVP * uModel * vec4(aPos, 1.0);
        }
      `;
      const lineFS = `
        precision mediump float;
        uniform vec4 uColor;
        void main() {
          gl_FragColor = uColor;
        }
      `;
      this.lineProg = createProgram(gl, lineVS, lineFS);
      this.lineLoc = {
        aPos: gl.getAttribLocation(this.lineProg, 'aPos'),
        uVP: gl.getUniformLocation(this.lineProg, 'uVP'),
        uModel: gl.getUniformLocation(this.lineProg, 'uModel'),
        uColor: gl.getUniformLocation(this.lineProg, 'uColor'),
      };
    }

    _initBuffers() {
      const gl = this.gl;
      const cube = createUnitCubeData();
      this.cubeVertBuf = gl.createBuffer();
      gl.bindBuffer(gl.ARRAY_BUFFER, this.cubeVertBuf);
      gl.bufferData(gl.ARRAY_BUFFER, cube.verts, gl.STATIC_DRAW);

      this.cubeNormBuf = gl.createBuffer();
      gl.bindBuffer(gl.ARRAY_BUFFER, this.cubeNormBuf);
      gl.bufferData(gl.ARRAY_BUFFER, cube.norms, gl.STATIC_DRAW);

      this.cubeUVBuf = gl.createBuffer();
      gl.bindBuffer(gl.ARRAY_BUFFER, this.cubeUVBuf);
      gl.bufferData(gl.ARRAY_BUFFER, cube.uvs, gl.STATIC_DRAW);

      this.cubeEdgeBuf = gl.createBuffer();
      gl.bindBuffer(gl.ARRAY_BUFFER, this.cubeEdgeBuf);
      gl.bufferData(gl.ARRAY_BUFFER, cube.edges, gl.STATIC_DRAW);

      const wedge = createWedgeData();
      this.wedgeCount = wedge.count;
      this.wedgeVertBuf = gl.createBuffer();
      gl.bindBuffer(gl.ARRAY_BUFFER, this.wedgeVertBuf);
      gl.bufferData(gl.ARRAY_BUFFER, wedge.verts, gl.STATIC_DRAW);

      this.wedgeNormBuf = gl.createBuffer();
      gl.bindBuffer(gl.ARRAY_BUFFER, this.wedgeNormBuf);
      gl.bufferData(gl.ARRAY_BUFFER, wedge.norms, gl.STATIC_DRAW);

      this.wedgeUVBuf = gl.createBuffer();
      gl.bindBuffer(gl.ARRAY_BUFFER, this.wedgeUVBuf);
      gl.bufferData(gl.ARRAY_BUFFER, wedge.uvs, gl.STATIC_DRAW);

      // Subtle reference grid
      const grid = [];
      const G = 10;
      for (let i = -G; i <= G; i++) {
        grid.push(i, -G, -0.52, i, G, -0.52);
        grid.push(-G, i, -0.52, G, i, -0.52);
      }
      this.gridCount = grid.length / 3;
      this.gridBuf = gl.createBuffer();
      gl.bindBuffer(gl.ARRAY_BUFFER, this.gridBuf);
      gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(grid), gl.STATIC_DRAW);

      this.axisBuf = gl.createBuffer();
      gl.bindBuffer(gl.ARRAY_BUFFER, this.axisBuf);
      gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([
        0, 0, 0.02, 2.0, 0, 0.02,
        0, 0, 0.02, 0, 2.0, 0.02,
        0, 0, 0.02, 0, 0, 2.02,
      ]), gl.STATIC_DRAW);
    }

    resize() {
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const w = Math.max(1, Math.floor(this.canvas.clientWidth * dpr));
      const h = Math.max(1, Math.floor(this.canvas.clientHeight * dpr));
      if (this.canvas.width !== w || this.canvas.height !== h) {
        this.canvas.width = w;
        this.canvas.height = h;
      }
      this.gl.viewport(0, 0, this.canvas.width, this.canvas.height);
    }

    getViewProjection() {
      const aspect = Math.max(0.1, this.canvas.width / Math.max(1, this.canvas.height));
      const { yaw, pitch, distance, ortho, target } = this.camera;
      const cp = Math.cos(pitch);
      const eye = [
        target[0] + distance * cp * Math.sin(yaw),
        target[1] - distance * cp * Math.cos(yaw),
        target[2] + distance * Math.sin(pitch),
      ];
      const view = Mat4.lookAt(eye, target, [0, 0, 1]);
      let proj;
      if (ortho) {
        const h = distance * 0.44;
        proj = Mat4.ortho(-h * aspect, h * aspect, -h, h, -100, 150);
      } else {
        proj = Mat4.perspective(0.72, aspect, 0.2, 160);
      }
      return Mat4.multiply(proj, view);
    }

    _drawCube(vp, model, rgba, emissive = 0, texName = null, uvScale = [1, 1]) {
      const gl = this.gl;
      gl.useProgram(this.litProg);
      gl.uniformMatrix4fv(this.litLoc.uVP, false, vp);
      gl.uniformMatrix4fv(this.litLoc.uModel, false, model);
      gl.uniform4f(this.litLoc.uColor, rgba[0], rgba[1], rgba[2], rgba[3]);
      gl.uniform1f(this.litLoc.uEmissive, emissive);
      gl.uniform2f(this.litLoc.uUVScale, uvScale[0], uvScale[1]);

      const tex = texName ? this.textures[texName] : null;
      if (tex) {
        gl.activeTexture(gl.TEXTURE0);
        gl.bindTexture(gl.TEXTURE_2D, tex);
        gl.uniform1i(this.litLoc.uTex, 0);
        gl.uniform1f(this.litLoc.uUseTex, 1.0);
      } else {
        gl.uniform1f(this.litLoc.uUseTex, 0.0);
      }

      gl.bindBuffer(gl.ARRAY_BUFFER, this.cubeVertBuf);
      gl.enableVertexAttribArray(this.litLoc.aPos);
      gl.vertexAttribPointer(this.litLoc.aPos, 3, gl.FLOAT, false, 0, 0);

      gl.bindBuffer(gl.ARRAY_BUFFER, this.cubeNormBuf);
      gl.enableVertexAttribArray(this.litLoc.aNorm);
      gl.vertexAttribPointer(this.litLoc.aNorm, 3, gl.FLOAT, false, 0, 0);

      gl.bindBuffer(gl.ARRAY_BUFFER, this.cubeUVBuf);
      gl.enableVertexAttribArray(this.litLoc.aUV);
      gl.vertexAttribPointer(this.litLoc.aUV, 2, gl.FLOAT, false, 0, 0);

      gl.drawArrays(gl.TRIANGLES, 0, 36);
    }

    _drawWedge(vp, model, rgba, emissive = 0.2) {
      const gl = this.gl;
      gl.useProgram(this.litProg);
      gl.uniformMatrix4fv(this.litLoc.uVP, false, vp);
      gl.uniformMatrix4fv(this.litLoc.uModel, false, model);
      gl.uniform4f(this.litLoc.uColor, rgba[0], rgba[1], rgba[2], rgba[3]);
      gl.uniform1f(this.litLoc.uEmissive, emissive);
      gl.uniform1f(this.litLoc.uUseTex, 0.0);
      gl.uniform2f(this.litLoc.uUVScale, 1, 1);

      gl.bindBuffer(gl.ARRAY_BUFFER, this.wedgeVertBuf);
      gl.enableVertexAttribArray(this.litLoc.aPos);
      gl.vertexAttribPointer(this.litLoc.aPos, 3, gl.FLOAT, false, 0, 0);

      gl.bindBuffer(gl.ARRAY_BUFFER, this.wedgeNormBuf);
      gl.enableVertexAttribArray(this.litLoc.aNorm);
      gl.vertexAttribPointer(this.litLoc.aNorm, 3, gl.FLOAT, false, 0, 0);

      gl.bindBuffer(gl.ARRAY_BUFFER, this.wedgeUVBuf);
      gl.enableVertexAttribArray(this.litLoc.aUV);
      gl.vertexAttribPointer(this.litLoc.aUV, 2, gl.FLOAT, false, 0, 0);

      gl.drawArrays(gl.TRIANGLES, 0, this.wedgeCount);
    }

    _disableExtraAttribsForLines() {
      const gl = this.gl;
      if (this.litLoc.aNorm >= 0 && this.litLoc.aNorm !== this.lineLoc.aPos) {
        gl.disableVertexAttribArray(this.litLoc.aNorm);
      }
      if (this.litLoc.aUV >= 0 && this.litLoc.aUV !== this.lineLoc.aPos) {
        gl.disableVertexAttribArray(this.litLoc.aUV);
      }
    }

    _drawBoxWireframe(vp, model, rgba) {
      const gl = this.gl;
      this._disableExtraAttribsForLines();
      gl.useProgram(this.lineProg);
      gl.uniformMatrix4fv(this.lineLoc.uVP, false, vp);
      gl.uniformMatrix4fv(this.lineLoc.uModel, false, model);
      gl.uniform4f(this.lineLoc.uColor, rgba[0], rgba[1], rgba[2], rgba[3]);

      gl.bindBuffer(gl.ARRAY_BUFFER, this.cubeEdgeBuf);
      gl.enableVertexAttribArray(this.lineLoc.aPos);
      gl.vertexAttribPointer(this.lineLoc.aPos, 3, gl.FLOAT, false, 0, 0);

      gl.drawArrays(gl.LINES, 0, 24);
    }

    _drawGridAndAxes(vp, theta) {
      const gl = this.gl;
      this._disableExtraAttribsForLines();
      const id = Mat4.identity();
      gl.useProgram(this.lineProg);
      gl.uniformMatrix4fv(this.lineLoc.uVP, false, vp);
      gl.uniformMatrix4fv(this.lineLoc.uModel, false, id);

      // Subtle light grid underneath islands
      gl.uniform4f(this.lineLoc.uColor, 1.0, 1.0, 1.0, 0.14);
      gl.bindBuffer(gl.ARRAY_BUFFER, this.gridBuf);
      gl.enableVertexAttribArray(this.lineLoc.aPos);
      gl.vertexAttribPointer(this.lineLoc.aPos, 3, gl.FLOAT, false, 0, 0);
      gl.drawArrays(gl.LINES, 0, this.gridCount);

      // Compact axis triad
      const s = Math.abs(Math.sin(theta));
      gl.bindBuffer(gl.ARRAY_BUFFER, this.axisBuf);
      gl.vertexAttribPointer(this.lineLoc.aPos, 3, gl.FLOAT, false, 0, 0);
      gl.uniform4f(this.lineLoc.uColor, 0.98 - 0.12 * s, 0.32, 0.35 + 0.6 * s, 0.85);
      gl.drawArrays(gl.LINES, 0, 2);
      gl.uniform4f(this.lineLoc.uColor, 0.25, 0.92, 0.48, 0.85);
      gl.drawArrays(gl.LINES, 2, 2);
      gl.uniform4f(this.lineLoc.uColor, 0.35, 0.72, 1.0, 0.85);
      gl.drawArrays(gl.LINES, 4, 2);
    }

    // ---- Articulated 16-bit 3D Dog Protagonist (Modeled After User's Photos!) ----
    // Signature look: white chest/legs/muzzle/forehead blaze, rich sable-brown back saddle,
    // symmetrical dark-brown eye patches, floppy brown ears with white tips,
    // black collar + bright red dangling ID tag, upright tail with fluffy white tip!
    _drawDog(vp, pu, py, pz, player, time, universeInfo, discreteMode) {
      const WHITE      = [0.97, 0.96, 0.93, 1.0];
      const SABLE      = [0.47, 0.30, 0.16, 1.0];
      const DARK_BROWN = [0.27, 0.17, 0.10, 1.0];
      const TAN        = [0.68, 0.44, 0.21, 1.0];
      const BLACK      = [0.09, 0.09, 0.11, 1.0];
      const RED_TAG    = [0.90, 0.16, 0.16, 1.0];

      const speed = Math.hypot(player.vu || 0, player.vy || 0);
      const moving = speed > 0.25 && player.grounded;
      const airborne = !player.grounded;
      if (moving) this.walkPhase += 0.24;

      const legSwing = moving ? Math.sin(this.walkPhase) * 0.42 : (airborne ? 0.38 : 0);
      const bodyBob = moving ? Math.abs(Math.sin(this.walkPhase)) * 0.045 : 0;
      const tailWag = Math.sin(time * (moving ? 14 : 7.5)) * 0.34;
      const earBounce = airborne ? 0.25 : (moving ? Math.abs(Math.sin(this.walkPhase)) * 0.08 : 0);

      // Base transform at player's feet, facing +X locally rotated by player.facing
      const baseM = Mat4.multiply(
        Mat4.translate(pu, py, pz + bodyBob),
        Mat4.rotateZ(player.facing || 0)
      );

      const part = (lx, ly, lz, sx, sy, sz, col, pitch = 0, roll = 0, yaw = 0, emissive = 0.08) => {
        let m = Mat4.translate(lx, ly, lz);
        if (yaw) m = Mat4.multiply(m, Mat4.rotateZ(yaw));
        if (pitch) m = Mat4.multiply(m, Mat4.rotateY(pitch));
        if (roll) m = Mat4.multiply(m, Mat4.rotateX(roll));
        m = Mat4.multiply(m, Mat4.scale(sx, sy, sz));
        this._drawCube(vp, Mat4.multiply(baseM, m), col, emissive, null);
      };

      // 1. Four slender white legs with brown upper-shoulder markings & tiny paws
      const drawLeg = (lx, ly, swing, isFront) => {
        const pivotZ = 0.38;
        let m = Mat4.translate(lx, ly, pivotZ);
        m = Mat4.multiply(m, Mat4.rotateY(swing));
        // Lower white leg
        const legM = Mat4.multiply(m, Mat4.multiply(Mat4.translate(0, 0, -0.19), Mat4.scale(0.11, 0.11, 0.36)));
        this._drawCube(vp, Mat4.multiply(baseM, legM), WHITE, 0.1);
        // Cute white paw sticking slightly forward
        const pawM = Mat4.multiply(m, Mat4.multiply(Mat4.translate(0.035, 0, -0.35), Mat4.scale(0.14, 0.12, 0.07)));
        this._drawCube(vp, Mat4.multiply(baseM, pawM), WHITE, 0.1);
        // Upper sable shoulder/thigh patch matching photos
        const topM = Mat4.multiply(m, Mat4.multiply(Mat4.translate(0, 0, -0.02), Mat4.scale(0.12, 0.12, isFront ? 0.10 : 0.14)));
        this._drawCube(vp, Mat4.multiply(baseM, topM), SABLE, 0.08);
      };

      drawLeg( 0.21,  0.14,  legSwing, true);
      drawLeg( 0.21, -0.14, -legSwing, true);
      drawLeg(-0.22,  0.14, -legSwing, false);
      drawLeg(-0.22, -0.14,  legSwing, false);

      // 2. Torso: White lower chest/belly + Sable-brown saddle back + darker brindle spine
      part( 0.08, 0, 0.44, 0.48, 0.34, 0.22, WHITE);          // White chest & belly
      part(-0.04, 0, 0.54, 0.62, 0.36, 0.22, SABLE);          // Brown saddle back
      part(-0.06, 0, 0.63, 0.52, 0.26, 0.09, DARK_BROWN);     // Darker brindle spine ridge
      part( 0.25, 0, 0.52, 0.18, 0.32, 0.26, WHITE);          // Prominent fluffy white chest front

      // 3. Neck, Black Collar & Signature Bright Red ID Tag!
      part(0.29, 0, 0.67, 0.20, 0.24, 0.18, WHITE);
      part(0.30, 0, 0.64, 0.23, 0.27, 0.065, BLACK, 0, 0, 0, 0.15);
      // Red collar tag dangling at throat
      part(0.41, 0, 0.56, 0.055, 0.09, 0.11, RED_TAG, 0, 0, 0, 0.35);

      // 4. Expressive Head (white center blaze + symmetrical dark-brown eye patches!)
      const hx = 0.38, hz = 0.85;
      // Base white head block
      part(hx, 0, hz, 0.32, 0.31, 0.28, WHITE);
      // Symmetrical dark-brown eye patches (leaving crisp white forehead stripe down center!)
      part(hx + 0.02,  0.105, hz + 0.03, 0.28, 0.13, 0.22, DARK_BROWN);
      part(hx + 0.02, -0.105, hz + 0.03, 0.28, 0.13, 0.22, DARK_BROWN);
      // Warm golden-tan eyebrow / cheek accents
      part(hx + 0.06,  0.115, hz - 0.04, 0.20, 0.12, 0.09, TAN);
      part(hx + 0.06, -0.115, hz - 0.04, 0.20, 0.12, 0.09, TAN);
      // Raised bright white forehead blaze stripe
      part(hx + 0.04, 0, hz + 0.05, 0.27, 0.085, 0.21, WHITE, 0, 0, 0, 0.14);
      // White snout / muzzle
      part(hx + 0.22, 0, hz - 0.05, 0.22, 0.18, 0.15, WHITE, 0, 0, 0, 0.12);
      // Shiny black button nose at snout tip
      part(hx + 0.33, 0, hz - 0.02, 0.075, 0.10, 0.075, BLACK, 0, 0, 0, 0.2);
      // Expressive dark pixel eyes + tiny white highlight
      part(hx + 0.16,  0.095, hz + 0.02, 0.04, 0.065, 0.065, BLACK, 0, 0, 0, 0.25);
      part(hx + 0.16, -0.095, hz + 0.02, 0.04, 0.065, 0.065, BLACK, 0, 0, 0, 0.25);
      part(hx + 0.175,  0.088, hz + 0.038, 0.02, 0.025, 0.025, WHITE, 0, 0, 0, 0.9);
      part(hx + 0.175, -0.088, hz + 0.038, 0.02, 0.025, 0.025, WHITE, 0, 0, 0, 0.9);

      // Floppy folded triangular brown ears with white outer tips!
      part(hx - 0.02,  0.19, hz + 0.07 + earBounce * 0.1, 0.15, 0.08, 0.18, DARK_BROWN, 0.22,  0.25 + earBounce);
      part(hx - 0.02, -0.19, hz + 0.07 + earBounce * 0.1, 0.15, 0.08, 0.18, DARK_BROWN, 0.22, -0.25 - earBounce);
      // Cute white ear tips
      part(hx + 0.01,  0.22, hz - 0.01 + earBounce * 0.1, 0.09, 0.06, 0.06, WHITE, 0.22,  0.25 + earBounce);
      part(hx + 0.01, -0.22, hz - 0.01 + earBounce * 0.1, 0.09, 0.06, 0.06, WHITE, 0.22, -0.25 - earBounce);

      // 5. Perky Upright Curved Tail with Fluffy Cream-White Tip (wagging!)
      let tailM = Mat4.translate(-0.33, 0, 0.62);
      tailM = Mat4.multiply(tailM, Mat4.rotateX(tailWag));
      tailM = Mat4.multiply(tailM, Mat4.rotateY(-0.38)); // angled cheerfully up & slightly back
      const tBase = Mat4.multiply(tailM, Mat4.multiply(Mat4.translate(0, 0, 0.12), Mat4.scale(0.10, 0.10, 0.24)));
      this._drawCube(vp, Mat4.multiply(baseM, tBase), DARK_BROWN, 0.08);
      const tTip = Mat4.multiply(tailM, Mat4.multiply(Mat4.translate(0, 0, 0.28), Mat4.scale(0.11, 0.11, 0.14)));
      this._drawCube(vp, Mat4.multiply(baseM, tTip), WHITE, 0.15);

      // Subtle parity/jump-lock indicator ring under paws in discrete mode
      if (discreteMode && universeInfo) {
        const ringCol = !universeInfo.canJump
          ? [0.98, 0.22, 0.35, 0.72]
          : (universeInfo.isEven ? [0.22, 0.80, 0.99, 0.55] : [0.98, 0.44, 0.72, 0.55]);
        const ringM = Mat4.modelBox(pu, py, pz + 0.025, 0.78, 0.78, 0.025);
        this._drawBoxWireframe(vp, ringM, ringCol);
      }
    }

    // ---- 16-bit 3D Rotating Pizza Slice Goal! ----
    _drawPizzaGoal(vp, cx, cy, z0, sx, sy, time) {
      // Checkered pizzeria picnic mat base plinth
      const baseM = Mat4.modelBox(cx, cy, z0 + 0.07, sx, sy, 0.14);
      this._drawCube(vp, baseM, [1.0, 1.0, 1.0, 1.0], 0.22, 'checker', [2, 2]);
      this._drawBoxWireframe(vp, baseM, [0.98, 0.82, 0.25, 0.9]);

      // Floating, spinning, gently tilted juicy Pizza Slice!
      const bob = Math.sin(time * 3.0) * 0.14;
      const pizzaBase = Mat4.multiply(
        Mat4.translate(cx, cy, z0 + 0.82 + bob),
        Mat4.multiply(Mat4.rotateZ(time * 1.45), Mat4.rotateY(0.28))
      );

      // Main golden melted cheese triangular wedge
      this._drawWedge(vp, pizzaBase, [0.99, 0.82, 0.24, 1.0], 0.32);

      // Slightly darker toasted underside / sauce rim
      const sauceM = Mat4.multiply(pizzaBase, Mat4.multiply(Mat4.translate(-0.01, 0, -0.05), Mat4.scale(0.96, 0.96, 0.55)));
      this._drawWedge(vp, sauceM, [0.86, 0.24, 0.16, 1.0], 0.2);

      // Chunky golden-brown crispy crust bar along the back edge (-0.43)
      const crustM = Mat4.multiply(pizzaBase, Mat4.multiply(Mat4.translate(-0.44, 0, 0.02), Mat4.scale(0.18, 0.92, 0.18)));
      this._drawCube(vp, crustM, [0.85, 0.56, 0.24, 1.0], 0.18);

      // 5 bright red chunky pixel Pepperoni discs on top of the cheese!
      const peps = [
        [-0.22,  0.19],
        [-0.22, -0.19],
        [-0.02,  0.0],
        [ 0.16,  0.09],
        [ 0.18, -0.08],
      ];
      peps.forEach(([px, py]) => {
        const pm = Mat4.multiply(pizzaBase, Mat4.multiply(Mat4.translate(px, py, 0.085), Mat4.scale(0.15, 0.15, 0.045)));
        this._drawCube(vp, pm, [0.86, 0.14, 0.14, 1.0], 0.35);
      });

      // Tiny fresh green basil leaf pixels
      const basils = [[-0.10, 0.14], [0.05, -0.12], [-0.26, 0.02]];
      basils.forEach(([bx, by]) => {
        const bm = Mat4.multiply(pizzaBase, Mat4.multiply(Mat4.translate(bx, by, 0.09), Mat4.scale(0.06, 0.06, 0.03)));
        this._drawCube(vp, bm, [0.16, 0.76, 0.30, 1.0], 0.35);
      });

      // Rising warm pixel steam puffs above the pizza!
      for (let i = 0; i < 3; i++) {
        const phase = (time * 0.9 + i * 0.33) % 1;
        const steamZ = z0 + 1.25 + phase * 0.65;
        const steamX = cx + Math.sin(time * 2.5 + i * 2) * 0.14;
        const steamY = cy + Math.cos(time * 2.2 + i * 2) * 0.14;
        const sSize = 0.09 * (1 - phase * 0.4);
        const sm = Mat4.modelBox(steamX, steamY, steamZ, sSize, sSize, sSize);
        this._drawCube(vp, sm, [1.0, 1.0, 1.0, (1 - phase) * 0.65], 0.9);
      }
    }

    // ---- 16-bit 3D Pixel Key ----
    _drawPixelKey(vp, cx, cy, cz, keyParity, active, time) {
      const bob = Math.sin(time * 3.5 + cx) * 0.12;
      let col = keyParity === 'even' ? [0.22, 0.82, 1.0]
              : keyParity === 'odd'  ? [0.99, 0.44, 0.74]
              : [1.0, 0.84, 0.18];
      if (!active) col = [col[0] * 0.3 + 0.25, col[1] * 0.3 + 0.25, col[2] * 0.3 + 0.25];
      const rgba = [col[0], col[1], col[2], active ? 1.0 : 0.48];
      const em = active ? 0.45 : 0.08;

      const base = Mat4.multiply(
        Mat4.translate(cx, cy, cz + bob),
        Mat4.rotateZ(time * 2.0)
      );
      const kPart = (lx, ly, lz, sx, sy, sz) => {
        const m = Mat4.multiply(base, Mat4.multiply(Mat4.translate(lx, ly, lz), Mat4.scale(sx, sy, sz)));
        this._drawCube(vp, m, rgba, em);
      };
      // Key bow (head ring)
      kPart(-0.22, 0, 0, 0.26, 0.12, 0.28);
      // Key shaft
      kPart(0.10, 0, 0, 0.42, 0.09, 0.10);
      // Two teeth
      kPart(0.18, 0, -0.10, 0.07, 0.09, 0.14);
      kPart(0.28, 0, -0.12, 0.07, 0.09, 0.18);
    }

    _pickBlockTextureAndTint(b, sx, sy, sz, themeMat, settings, level) {
      const tileU = Math.max(1, Math.round(Math.max(sx, sy) * 0.65));
      const tileV = Math.max(1, Math.round(Math.max(Math.min(sx, sy), sz) * 0.65));

      if (b.type === 'crate') {
        return { tex: 'crate', rgb: [1.0, 0.98, 0.94], uv: [1, 1] };
      }
      if (b.type === 'bridge') {
        return { tex: 'bridge', rgb: [0.22, 0.95, 0.68], uv: [tileU, 1] };
      }
      if (b.climbable) {
        return { tex: 'ladder', rgb: [1.0, 0.95, 0.85], uv: [1, Math.max(1, Math.round(sz))] };
      }
      if (b.slantXW) {
        const rgb = hexToRgb(b.color || '#a78bfa');
        return { tex: 'prism', rgb, uv: [tileU, 1] };
      }
      if (settings.colorByW) {
        const wRange = Math.max(1, (level.wMax || 4) - (level.wMin || 0));
        const t = Math4D.clamp((b.w - (level.wMin || 0)) / wRange, 0, 1);
        return { tex: 'solid', rgb: hslToRgb(0.56 - t * 0.42, 0.56, 0.56), uv: [tileU, tileV] };
      }

      // Heuristic: wide flat blocks are floors/platforms, taller blocks are walls/obstacles!
      const isFloorLike = (b.dz <= 1.05 && (b.dx >= 2.2 || b.dy >= 2.2));
      if (b.tex) {
        return { tex: b.tex, rgb: b.texTint ? hexToRgb(b.texTint) : [1, 1, 1], uv: [tileU, tileV] };
      }
      if (isFloorLike) {
        // Use natural un-tinted pixel floor texture for the stage's setting!
        const tex = themeMat.floor;
        const tinted = (tex === 'stone' || tex === 'solid') ? hexToRgb(b.color || '#cbd5e1') : [1.0, 1.0, 1.0];
        return { tex, rgb: tinted, uv: [Math.max(1, Math.round(sx * 0.6)), Math.max(1, Math.round(sy * 0.6))] };
      } else {
        // Wall / hurdle / tower: combine brick/wood/stone pixel texture with stage/block color!
        const tex = themeMat.wall;
        const baseRgb = hexToRgb(b.color || '#94a3b8');
        // Brighten slightly so brick/wood pixel details pop in 16-bit Nintendo style!
        const rgb = tex === 'wood'
          ? [Math.min(1, baseRgb[0] * 0.4 + 0.65), Math.min(1, baseRgb[1] * 0.4 + 0.62), Math.min(1, baseRgb[2] * 0.4 + 0.58)]
          : [Math.min(1, baseRgb[0] * 0.9 + 0.15), Math.min(1, baseRgb[1] * 0.9 + 0.15), Math.min(1, baseRgb[2] * 0.9 + 0.15)];
        return { tex, rgb, uv: [Math.max(1, Math.round(Math.max(sx, sy) * 0.7)), Math.max(1, Math.round(sz * 0.7))] };
      }
    }

    render(state) {
      const gl = this.gl;
      this.resize();

      const {
        slicedItems,
        ghostPlus,
        ghostMinus,
        playerSlice,
        player,
        floorZ,
        theta,
        time,
        settings,
        universeInfo,
        blockedIds,
        blockedFlash,
        level,
      } = state;

      // Clear transparent so the 16-bit pixel-art scenic backdrop shines behind the 3D world!
      gl.clearColor(0, 0, 0, 0);
      gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
      gl.enable(gl.DEPTH_TEST);
      gl.enable(gl.BLEND);
      gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);

      // Smooth camera target follow
      const lerpK = 0.12;
      this.camera.target[0] += (playerSlice.u - this.camera.target[0]) * lerpK;
      this.camera.target[1] += (playerSlice.y - this.camera.target[1]) * lerpK;
      this.camera.target[2] += ((playerSlice.z + 0.7) - this.camera.target[2]) * lerpK;

      const vp = this.getViewProjection();
      const themeKey = level.theme || 'backyard';
      const themeMat = (global.PixelArt && global.PixelArt.THEME_MATERIALS[themeKey])
        || { floor: 'grass', wall: 'wood', accent: 'brick' };

      // 1. Subtle Grid & Axes
      this._drawGridAndAxes(vp, theta);

      // 2. Opaque 16-bit Pixel-Textured Blocks & Entities
      const translucentQueue = [];
      for (const item of slicedItems) {
        const { block: b, box } = item;
        if (b.removed || b.unlocked) continue;
        const cx = (box.u0 + box.u1) * 0.5;
        const cy = (box.y0 + box.y1) * 0.5;
        const cz = (box.z0 + box.z1) * 0.5;
        const sx = Math.max(0.02, box.u1 - box.u0);
        const sy = Math.max(0.02, box.y1 - box.y0);
        const sz = Math.max(0.02, box.z1 - box.z0);

        if (b.type === 'key') {
          const active = Math4D.isKeyActiveInUniverse(b.keyParity, universeInfo);
          this._drawPixelKey(vp, cx, cy, cz, b.keyParity, active, time);
          continue;
        }

        if (b.type === 'goal') {
          this._drawPizzaGoal(vp, cx, cy, box.z0, sx, sy, time);
          continue;
        }

        if (b.type === 'switch') {
          const h = b.pressed ? 0.08 : 0.18;
          const m = Mat4.modelBox(cx, cy, box.z0 + h * 0.5, sx, sy, h);
          const col = b.pressed ? [0.22, 0.94, 0.48, 1.0] : [0.98, 0.54, 0.18, 1.0];
          this._drawCube(vp, m, col, b.pressed ? 0.45 : 0.2, 'solid', [1, 1]);
          this._drawBoxWireframe(vp, m, [1, 1, 1, 0.65]);
          continue;
        }

        if (b.type === 'bridge' && !b.active) {
          translucentQueue.push({ box, rgba: [0.25, 0.92, 0.65, 0.14], edge: [0.3, 0.96, 0.7, 0.52] });
          continue;
        }

        if (b.type === 'door') {
          const col = b.keyParity === 'even' ? [0.22, 0.78, 0.98]
                    : b.keyParity === 'odd'  ? [0.98, 0.40, 0.70]
                    : b.switchId             ? [0.25, 0.90, 0.54]
                    : [0.98, 0.80, 0.22];
          const m = Mat4.modelBox(cx, cy, cz, sx, sy, sz);
          this._drawCube(vp, m, [col[0], col[1], col[2], 0.95], 0.22, 'door', [Math.max(1, Math.round(Math.max(sx, sy))), 1]);
          this._drawBoxWireframe(vp, m, [0.12, 0.14, 0.20, 0.85]);
          continue;
        }

        // Standard solid / platform / crate / climbable / active bridge
        const mat = this._pickBlockTextureAndTint(b, sx, sy, sz, themeMat, settings, level);
        const m = Mat4.modelBox(cx, cy, cz, sx, sy, sz);
        this._drawCube(vp, m, [mat.rgb[0], mat.rgb[1], mat.rgb[2], 1.0], b.type === 'bridge' ? 0.22 : 0.04, mat.tex, mat.uv);

        // Crisp 16-bit ink outlines
        let edgeCol = [0.10, 0.10, 0.15, 0.68];
        if (b.climbable) edgeCol = [0.99, 0.84, 0.28, 0.95];
        else if (b.slantXW) edgeCol = [0.35, 0.18, 0.68, 0.88];
        else if (b.type === 'crate') edgeCol = [0.32, 0.16, 0.04, 0.95];
        this._drawBoxWireframe(vp, m, edgeCol);
      }

      // 3. Drop Shadow beneath the Dog
      if (isFinite(floorZ)) {
        const distAbove = Math.max(0, playerSlice.z - floorZ);
        const sScale = Math.max(0.32, 1.0 - distAbove * 0.14);
        const shadowM = Mat4.modelBox(
          playerSlice.u,
          playerSlice.y,
          floorZ + 0.015,
          0.74 * sScale,
          0.56 * sScale,
          0.02,
          player.facing || 0
        );
        this._drawCube(vp, shadowM, [0.04, 0.05, 0.10, 0.45], 1.0);
      }

      // 4. Our 16-bit Pixel Dog Protagonist!
      this._drawDog(
        vp,
        playerSlice.u,
        playerSlice.y,
        playerSlice.z,
        player,
        time,
        universeInfo,
        settings.wMode === 'discrete'
      );

      // 5. Translucent passes (onion-skin +W / -W ghosts, inactive bridges, red collision flash)
      gl.depthMask(false);

      for (const t of translucentQueue) {
        const { box, rgba, edge } = t;
        const m = Mat4.modelBox(
          (box.u0 + box.u1) * 0.5,
          (box.y0 + box.y1) * 0.5,
          (box.z0 + box.z1) * 0.5,
          box.u1 - box.u0,
          box.y1 - box.y0,
          box.z1 - box.z0
        );
        this._drawCube(vp, m, rgba, 0.4);
        this._drawBoxWireframe(vp, m, edge);
      }

      if (settings.ghostOpacity > 0.01) {
        const op = settings.ghostOpacity;
        for (const item of ghostPlus) {
          const { block: b, box } = item;
          if (b.removed || b.unlocked) continue;
          const m = Mat4.modelBox(
            (box.u0 + box.u1) * 0.5,
            (box.y0 + box.y1) * 0.5,
            (box.z0 + box.z1) * 0.5,
            box.u1 - box.u0,
            box.y1 - box.y0,
            box.z1 - box.z0
          );
          this._drawCube(vp, m, [0.15, 0.85, 0.98, op * 0.42], 0.5);
          this._drawBoxWireframe(vp, m, [0.22, 0.92, 1.0, Math.min(0.88, op * 1.5)]);
        }
        for (const item of ghostMinus) {
          const { block: b, box } = item;
          if (b.removed || b.unlocked) continue;
          const m = Mat4.modelBox(
            (box.u0 + box.u1) * 0.5,
            (box.y0 + box.y1) * 0.5,
            (box.z0 + box.z1) * 0.5,
            box.u1 - box.u0,
            box.y1 - box.y0,
            box.z1 - box.z0
          );
          this._drawCube(vp, m, [0.98, 0.28, 0.72, op * 0.42], 0.5);
          this._drawBoxWireframe(vp, m, [1.0, 0.38, 0.78, Math.min(0.88, op * 1.5)]);
        }
      }

      if (blockedFlash > 0 && blockedIds && blockedIds.length > 0) {
        const alpha = Math.min(1, blockedFlash);
        for (const b of blockedIds) {
          const box = Math4D.sliceBlock(b, state.ox, b.w, state.theta, 0);
          if (!box) continue;
          const m = Mat4.modelBox(
            (box.u0 + box.u1) * 0.5,
            (box.y0 + box.y1) * 0.5,
            (box.z0 + box.z1) * 0.5,
            box.u1 - box.u0 + 0.04,
            box.y1 - box.y0 + 0.04,
            box.z1 - box.z0 + 0.04
          );
          this._drawCube(vp, m, [1.0, 0.18, 0.24, alpha * 0.35], 0.8);
          this._drawBoxWireframe(vp, m, [1.0, 0.25, 0.30, alpha]);
        }
      }

      gl.depthMask(true);
    }
  }

  global.Renderer3D = Renderer3D;
})(window);
