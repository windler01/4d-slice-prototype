// Zero-dependency WebGL 3D Renderer for the 4D Slice Engine
// Uses Z-up right-handed coordinates: (u, y, z) where z is vertical height.

(function (global) {
  'use strict';

  function hexToRgb(hex) {
    if (!hex || typeof hex !== 'string') return [0.6, 0.7, 0.85];
    let s = hex.replace('#', '').trim();
    if (s.length === 3) s = s[0] + s[0] + s[1] + s[1] + s[2] + s[2];
    const n = parseInt(s, 16);
    if (isNaN(n)) return [0.6, 0.7, 0.85];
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

  // Unit cube geometry [-0.5, 0.5]^3 with normals
  function createUnitCubeData() {
    const p = 0.5;
    const faces = [
      // +Z (top)
      { n: [0, 0, 1], v: [[-p, -p, p], [p, -p, p], [p, p, p], [-p, p, p]] },
      // -Z (bottom)
      { n: [0, 0, -1], v: [[-p, p, -p], [p, p, -p], [p, -p, -p], [-p, -p, -p]] },
      // +X (right)
      { n: [1, 0, 0], v: [[p, -p, -p], [p, p, -p], [p, p, p], [p, -p, p]] },
      // -X (left)
      { n: [-1, 0, 0], v: [[-p, p, -p], [-p, -p, -p], [-p, -p, p], [-p, p, p]] },
      // +Y (back)
      { n: [0, 1, 0], v: [[p, p, -p], [-p, p, -p], [-p, p, p], [p, p, p]] },
      // -Y (front)
      { n: [0, -1, 0], v: [[-p, -p, -p], [p, -p, -p], [p, -p, p], [-p, -p, p]] },
    ];
    const verts = [];
    const norms = [];
    for (const f of faces) {
      const idx = [0, 1, 2, 0, 2, 3];
      for (const i of idx) {
        verts.push(...f.v[i]);
        norms.push(...f.n);
      }
    }
    // 12 edges (24 vertices)
    const edges = [
      -p,-p,-p,  p,-p,-p,   p,-p,-p,  p, p,-p,   p, p,-p, -p, p,-p,  -p, p,-p, -p,-p,-p,
      -p,-p, p,  p,-p, p,   p,-p, p,  p, p, p,   p, p, p, -p, p, p,  -p, p, p, -p,-p, p,
      -p,-p,-p, -p,-p, p,   p,-p,-p,  p,-p, p,   p, p,-p,  p, p, p,  -p, p,-p, -p, p, p,
    ];
    return {
      verts: new Float32Array(verts),
      norms: new Float32Array(norms),
      edges: new Float32Array(edges),
    };
  }

  // Unit octahedron (diamond) for keys & goal crystals
  function createOctahedronData() {
    const top = [0, 0, 0.55];
    const bot = [0, 0, -0.55];
    const ring = [[0.42, 0, 0], [0, 0.42, 0], [-0.42, 0, 0], [0, -0.42, 0]];
    const verts = [];
    const norms = [];
    function pushTri(a, b, c) {
      const ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2];
      const vx = c[0] - a[0], vy = c[1] - a[1], vz = c[2] - a[2];
      let nx = uy * vz - uz * vy;
      let ny = uz * vx - ux * vz;
      let nz = ux * vy - uy * vx;
      const l = Math.hypot(nx, ny, nz) || 1;
      nx /= l; ny /= l; nz /= l;
      verts.push(...a, ...b, ...c);
      norms.push(nx, ny, nz, nx, ny, nz, nx, ny, nz);
    }
    for (let i = 0; i < 4; i++) {
      const a = ring[i], b = ring[(i + 1) % 4];
      pushTri(top, a, b);
      pushTri(bot, b, a);
    }
    return { verts: new Float32Array(verts), norms: new Float32Array(norms) };
  }

  class Renderer3D {
    constructor(canvas) {
      this.canvas = canvas;
      const gl = canvas.getContext('webgl', { antialias: true, alpha: false });
      if (!gl) throw new Error('WebGL not supported in this browser.');
      this.gl = gl;

      // Camera state
      this.camera = {
        yaw: -0.62,      // radians around Z
        pitch: 0.58,     // elevation angle above XY plane
        distance: 18,
        ortho: true,
        target: [0, 0, 1.0],
      };

      this._initShaders();
      this._initBuffers();
    }

    _initShaders() {
      const gl = this.gl;
      const litVS = `
        attribute vec3 aPos;
        attribute vec3 aNorm;
        uniform mat4 uVP;
        uniform mat4 uModel;
        varying vec3 vNorm;
        varying vec3 vWorldPos;
        void main() {
          vec4 wp = uModel * vec4(aPos, 1.0);
          vWorldPos = wp.xyz;
          vNorm = normalize(mat3(uModel[0].xyz, uModel[1].xyz, uModel[2].xyz) * aNorm);
          gl_Position = uVP * wp;
        }
      `;
      const litFS = `
        precision mediump float;
        varying vec3 vNorm;
        varying vec3 vWorldPos;
        uniform vec4 uColor;
        uniform float uEmissive;
        void main() {
          vec3 n = normalize(vNorm);
          vec3 keyDir = normalize(vec3(0.45, -0.55, 0.85));
          vec3 fillDir = normalize(vec3(-0.6, 0.5, 0.3));
          float diff = max(dot(n, keyDir), 0.0);
          float fill = max(dot(n, fillDir), 0.0) * 0.25;
          float topBias = n.z * 0.12;
          float shade = clamp(0.46 + diff * 0.52 + fill + topBias, 0.28, 1.18);
          vec3 col = mix(uColor.rgb * shade, uColor.rgb, uEmissive);
          gl_FragColor = vec4(col, uColor.a);
        }
      `;
      this.litProg = createProgram(gl, litVS, litFS);
      this.litLoc = {
        aPos: gl.getAttribLocation(this.litProg, 'aPos'),
        aNorm: gl.getAttribLocation(this.litProg, 'aNorm'),
        uVP: gl.getUniformLocation(this.litProg, 'uVP'),
        uModel: gl.getUniformLocation(this.litProg, 'uModel'),
        uColor: gl.getUniformLocation(this.litProg, 'uColor'),
        uEmissive: gl.getUniformLocation(this.litProg, 'uEmissive'),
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

      this.cubeEdgeBuf = gl.createBuffer();
      gl.bindBuffer(gl.ARRAY_BUFFER, this.cubeEdgeBuf);
      gl.bufferData(gl.ARRAY_BUFFER, cube.edges, gl.STATIC_DRAW);

      const oct = createOctahedronData();
      this.octVertBuf = gl.createBuffer();
      gl.bindBuffer(gl.ARRAY_BUFFER, this.octVertBuf);
      gl.bufferData(gl.ARRAY_BUFFER, oct.verts, gl.STATIC_DRAW);

      this.octNormBuf = gl.createBuffer();
      gl.bindBuffer(gl.ARRAY_BUFFER, this.octNormBuf);
      gl.bufferData(gl.ARRAY_BUFFER, oct.norms, gl.STATIC_DRAW);

      // Floor reference grid lines [-12, 12] at z = -0.005
      const grid = [];
      const G = 12;
      for (let i = -G; i <= G; i++) {
        grid.push(i, -G, -0.01, i, G, -0.01);
        grid.push(-G, i, -0.01, G, i, -0.01);
      }
      this.gridCount = grid.length / 3;
      this.gridBuf = gl.createBuffer();
      gl.bindBuffer(gl.ARRAY_BUFFER, this.gridBuf);
      gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(grid), gl.STATIC_DRAW);

      // Axis lines (U, Y, Z) at origin
      this.axisBuf = gl.createBuffer();
      gl.bindBuffer(gl.ARRAY_BUFFER, this.axisBuf);
      gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([
        0, 0, 0.02, 2.2, 0, 0.02,
        0, 0, 0.02, 0, 2.2, 0.02,
        0, 0, 0.02, 0, 0, 2.22,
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

    _drawCube(vp, model, rgba, emissive = 0) {
      const gl = this.gl;
      gl.useProgram(this.litProg);
      gl.uniformMatrix4fv(this.litLoc.uVP, false, vp);
      gl.uniformMatrix4fv(this.litLoc.uModel, false, model);
      gl.uniform4f(this.litLoc.uColor, rgba[0], rgba[1], rgba[2], rgba[3]);
      gl.uniform1f(this.litLoc.uEmissive, emissive);

      gl.bindBuffer(gl.ARRAY_BUFFER, this.cubeVertBuf);
      gl.enableVertexAttribArray(this.litLoc.aPos);
      gl.vertexAttribPointer(this.litLoc.aPos, 3, gl.FLOAT, false, 0, 0);

      gl.bindBuffer(gl.ARRAY_BUFFER, this.cubeNormBuf);
      gl.enableVertexAttribArray(this.litLoc.aNorm);
      gl.vertexAttribPointer(this.litLoc.aNorm, 3, gl.FLOAT, false, 0, 0);

      gl.drawArrays(gl.TRIANGLES, 0, 36);
    }

    _drawOctahedron(vp, model, rgba, emissive = 0.25) {
      const gl = this.gl;
      gl.useProgram(this.litProg);
      gl.uniformMatrix4fv(this.litLoc.uVP, false, vp);
      gl.uniformMatrix4fv(this.litLoc.uModel, false, model);
      gl.uniform4f(this.litLoc.uColor, rgba[0], rgba[1], rgba[2], rgba[3]);
      gl.uniform1f(this.litLoc.uEmissive, emissive);

      gl.bindBuffer(gl.ARRAY_BUFFER, this.octVertBuf);
      gl.enableVertexAttribArray(this.litLoc.aPos);
      gl.vertexAttribPointer(this.litLoc.aPos, 3, gl.FLOAT, false, 0, 0);

      gl.bindBuffer(gl.ARRAY_BUFFER, this.octNormBuf);
      gl.enableVertexAttribArray(this.litLoc.aNorm);
      gl.vertexAttribPointer(this.litLoc.aNorm, 3, gl.FLOAT, false, 0, 0);

      gl.drawArrays(gl.TRIANGLES, 0, 24);
    }

    _drawBoxWireframe(vp, model, rgba) {
      const gl = this.gl;
      if (this.litLoc.aNorm >= 0 && this.litLoc.aNorm !== this.lineLoc.aPos) {
        gl.disableVertexAttribArray(this.litLoc.aNorm);
      }
      gl.useProgram(this.lineProg);
      gl.uniformMatrix4fv(this.lineLoc.uVP, false, vp);
      gl.uniformMatrix4fv(this.lineLoc.uModel, false, model);
      gl.uniform4f(this.lineLoc.uColor, rgba[0], rgba[1], rgba[2], rgba[3]);

      gl.bindBuffer(gl.ARRAY_BUFFER, this.cubeEdgeBuf);
      gl.enableVertexAttribArray(this.lineLoc.aPos);
      gl.vertexAttribPointer(this.lineLoc.aPos, 3, gl.FLOAT, false, 0, 0);

      gl.drawArrays(gl.LINES, 0, 24);
    }

    _drawGridAndAxes(vp, theta, universeInfo, discreteMode) {
      const gl = this.gl;
      if (this.litLoc.aNorm >= 0 && this.litLoc.aNorm !== this.lineLoc.aPos) {
        gl.disableVertexAttribArray(this.litLoc.aNorm);
      }
      const id = Mat4.identity();
      gl.useProgram(this.lineProg);
      gl.uniformMatrix4fv(this.lineLoc.uVP, false, vp);
      gl.uniformMatrix4fv(this.lineLoc.uModel, false, id);

      // Subtle grid tint reflects universe parity when in discrete mode
      let gridCol = [0.22, 0.27, 0.36, 0.45];
      if (discreteMode) {
        gridCol = universeInfo.isEven
          ? [0.16, 0.34, 0.46, 0.48]
          : [0.42, 0.20, 0.32, 0.48];
      }
      gl.uniform4f(this.lineLoc.uColor, gridCol[0], gridCol[1], gridCol[2], gridCol[3]);
      gl.bindBuffer(gl.ARRAY_BUFFER, this.gridBuf);
      gl.enableVertexAttribArray(this.lineLoc.aPos);
      gl.vertexAttribPointer(this.lineLoc.aPos, 3, gl.FLOAT, false, 0, 0);
      gl.drawArrays(gl.LINES, 0, this.gridCount);

      // Axes triad: U blends from X (red) to W (purple) based on sin(theta)
      const s = Math.abs(Math.sin(theta));
      gl.bindBuffer(gl.ARRAY_BUFFER, this.axisBuf);
      gl.vertexAttribPointer(this.lineLoc.aPos, 3, gl.FLOAT, false, 0, 0);

      // U axis
      gl.uniform4f(this.lineLoc.uColor, 0.95 - 0.15 * s, 0.32, 0.35 + 0.6 * s, 0.9);
      gl.drawArrays(gl.LINES, 0, 2);
      // Y axis (green)
      gl.uniform4f(this.lineLoc.uColor, 0.30, 0.88, 0.52, 0.9);
      gl.drawArrays(gl.LINES, 2, 2);
      // Z axis (blue)
      gl.uniform4f(this.lineLoc.uColor, 0.35, 0.68, 0.98, 0.9);
      gl.drawArrays(gl.LINES, 4, 2);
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

      // Subtle background color tint when jump is locked or in even/odd discrete universe
      let bg = [0.065, 0.082, 0.118];
      if (settings.wMode === 'discrete') {
        if (!universeInfo.canJump) {
          bg = [0.115, 0.068, 0.095];
        } else if (universeInfo.isEven) {
          bg = [0.058, 0.088, 0.125];
        } else {
          bg = [0.095, 0.070, 0.115];
        }
      }
      gl.clearColor(bg[0], bg[1], bg[2], 1.0);
      gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
      gl.enable(gl.DEPTH_TEST);
      gl.enable(gl.BLEND);
      gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);

      // Smooth camera target follow
      const lerpK = 0.12;
      this.camera.target[0] += (playerSlice.u - this.camera.target[0]) * lerpK;
      this.camera.target[1] += (playerSlice.y - this.camera.target[1]) * lerpK;
      this.camera.target[2] += ((playerSlice.z + 0.8) - this.camera.target[2]) * lerpK;

      const vp = this.getViewProjection();

      // 1. Floor grid & axis triad
      this._drawGridAndAxes(vp, theta, universeInfo, settings.wMode === 'discrete');

      // 2. Opaque blocks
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
          const bob = Math.sin(time * 3.5 + b.x) * 0.12;
          const m = Mat4.modelBox(cx, cy, cz + bob, 0.65, 0.65, 0.78, time * 2.1);
          let col = b.keyParity === 'even' ? [0.22, 0.78, 0.98]
                  : b.keyParity === 'odd'  ? [0.98, 0.44, 0.72]
                  : [0.98, 0.82, 0.22];
          if (!active) col = [col[0] * 0.35 + 0.2, col[1] * 0.35 + 0.2, col[2] * 0.35 + 0.2];
          this._drawOctahedron(vp, m, [col[0], col[1], col[2], active ? 0.98 : 0.45], active ? 0.45 : 0.05);
          continue;
        }

        if (b.type === 'goal') {
          // Base plinth
          const baseM = Mat4.modelBox(cx, cy, box.z0 + 0.08, sx, sy, 0.16);
          this._drawCube(vp, baseM, [0.12, 0.82, 0.62, 1.0], 0.25);
          this._drawBoxWireframe(vp, baseM, [0.55, 1.0, 0.85, 0.9]);
          // Floating beacon crystal
          const bob = Math.sin(time * 2.8) * 0.15;
          const gemM = Mat4.modelBox(cx, cy, box.z0 + 0.95 + bob, 0.72, 0.72, 0.95, time * 1.4);
          this._drawOctahedron(vp, gemM, [0.22, 0.98, 0.74, 0.95], 0.55);
          continue;
        }

        if (b.type === 'switch') {
          const h = b.pressed ? 0.08 : 0.18;
          const m = Mat4.modelBox(cx, cy, box.z0 + h * 0.5, sx, sy, h);
          const col = b.pressed ? [0.24, 0.92, 0.50, 1.0] : [0.96, 0.58, 0.22, 1.0];
          this._drawCube(vp, m, col, b.pressed ? 0.45 : 0.15);
          this._drawBoxWireframe(vp, m, [1, 1, 1, 0.45]);
          continue;
        }

        if (b.type === 'bridge' && !b.active) {
          translucentQueue.push({ box, rgba: [0.25, 0.9, 0.65, 0.12], edge: [0.3, 0.95, 0.68, 0.42] });
          continue;
        }

        if (b.type === 'door') {
          const col = b.keyParity === 'even' ? [0.18, 0.72, 0.96]
                    : b.keyParity === 'odd'  ? [0.96, 0.36, 0.68]
                    : b.switchId             ? [0.25, 0.88, 0.52]
                    : [0.96, 0.78, 0.22];
          const m = Mat4.modelBox(cx, cy, cz, sx, sy, sz);
          this._drawCube(vp, m, [col[0], col[1], col[2], 0.92], 0.2);
          this._drawBoxWireframe(vp, m, [1.0, 1.0, 1.0, 0.75]);
          continue;
        }

        // Standard solid / platform / crate / climbable / active bridge
        let rgb = hexToRgb(b.color || '#64748b');
        if (b.type === 'crate') {
          rgb = hexToRgb(b.color || '#f59e0b');
        } else if (b.type === 'bridge') {
          rgb = [0.18, 0.82, 0.58];
        } else if (settings.colorByW && b.type !== 'crate') {
          const wRange = Math.max(1, (level.wMax || 4) - (level.wMin || 0));
          const t = Math4D.clamp((b.w - (level.wMin || 0)) / wRange, 0, 1);
          rgb = hslToRgb(0.56 - t * 0.42, 0.52, 0.52);
        }

        const m = Mat4.modelBox(cx, cy, cz, sx, sy, sz);
        this._drawCube(vp, m, [rgb[0], rgb[1], rgb[2], 1.0], b.type === 'bridge' ? 0.18 : 0.0);

        // Edge highlight
        let edgeCol = [0.06, 0.08, 0.13, 0.58];
        if (b.climbable) edgeCol = [0.99, 0.82, 0.32, 0.95];
        else if (b.slantXW) edgeCol = [0.68, 0.52, 0.99, 0.85];
        else if (b.type === 'crate') edgeCol = [1.0, 0.92, 0.65, 0.95];
        this._drawBoxWireframe(vp, m, edgeCol);

        // Visual ladder rungs on climbable blocks
        if (b.climbable) {
          const rungs = Math.max(2, Math.floor(sz / 0.55));
          for (let r = 1; r <= rungs; r++) {
            const rz = box.z0 + (sz * r) / (rungs + 1);
            const rm = Mat4.modelBox(cx, cy, rz, sx + 0.03, sy + 0.03, 0.06);
            this._drawCube(vp, rm, [0.99, 0.80, 0.25, 1.0], 0.2);
          }
        }
      }

      // 3. Player Drop Shadow (for crystal-clear 3D jump depth perception)
      if (isFinite(floorZ)) {
        const distAbove = Math.max(0, playerSlice.z - floorZ);
        const sScale = Math.max(0.32, 1.0 - distAbove * 0.14);
        const shadowM = Mat4.modelBox(
          playerSlice.u,
          playerSlice.y,
          floorZ + 0.015,
          player.r * 1.9 * sScale,
          player.r * 1.9 * sScale,
          0.02
        );
        this._drawCube(vp, shadowM, [0.02, 0.03, 0.06, 0.55], 1.0);
      }

      // 4. Player Avatar
      {
        const pu = playerSlice.u;
        const py = playerSlice.y;
        const pz = playerSlice.z;
        const bodyH = player.h * 0.72;
        const bodyM = Mat4.modelBox(pu, py, pz + bodyH * 0.5, player.r * 1.65, player.r * 1.65, bodyH, player.facing || 0);
        const bodyCol = !universeInfo.canJump
          ? [0.96, 0.42, 0.48, 1.0]
          : [0.94, 0.97, 1.0, 1.0];
        this._drawCube(vp, bodyM, bodyCol, 0.12);
        this._drawBoxWireframe(vp, bodyM, [0.08, 0.12, 0.2, 0.7]);

        // Head / crown beacon indicating active universe parity
        const headM = Mat4.modelBox(pu, py, pz + bodyH + 0.2, player.r * 1.25, player.r * 1.25, 0.34, player.facing || 0);
        const crownCol = settings.wMode === 'discrete'
          ? (universeInfo.isEven ? [0.22, 0.80, 0.99, 1.0] : [0.98, 0.44, 0.72, 1.0])
          : [0.42, 0.88, 0.98, 1.0];
        this._drawCube(vp, headM, crownCol, 0.32);
        this._drawBoxWireframe(vp, headM, [0.08, 0.12, 0.2, 0.6]);

        // Visor pointing in facing direction
        const fx = Math.cos(player.facing || 0) * player.r * 0.65;
        const fy = Math.sin(player.facing || 0) * player.r * 0.65;
        const visorM = Mat4.modelBox(pu + fx, py + fy, pz + bodyH + 0.2, 0.14, 0.14, 0.14);
        this._drawCube(vp, visorM, [0.08, 0.12, 0.2, 1.0], 0.1);
      }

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
        // +W ghost (cyan)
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
          this._drawCube(vp, m, [0.15, 0.85, 0.98, op * 0.45], 0.5);
          this._drawBoxWireframe(vp, m, [0.22, 0.90, 1.0, Math.min(0.85, op * 1.4)]);
        }
        // -W ghost (magenta)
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
          this._drawCube(vp, m, [0.98, 0.28, 0.72, op * 0.45], 0.5);
          this._drawBoxWireframe(vp, m, [1.0, 0.38, 0.78, Math.min(0.85, op * 1.4)]);
        }
      }

      // Red warning flash on blocked 4D objects
      if (blockedFlash > 0 && blockedIds && blockedIds.length > 0) {
        const alpha = Math.min(1, blockedFlash);
        for (const b of blockedIds) {
          // Slice at b's own w so the player sees what blocked them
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
          this._drawCube(vp, m, [1.0, 0.18, 0.24, alpha * 0.32], 0.8);
          this._drawBoxWireframe(vp, m, [1.0, 0.25, 0.30, alpha]);
        }
      }

      gl.depthMask(true);
    }
  }

  global.Renderer3D = Renderer3D;
})(window);
