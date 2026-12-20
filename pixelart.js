// 16-bit Nintendo (SNES / GBA) Pixel Art Texture Generator & 10 Scenic Backdrops
// Zero external dependencies: generates crisp 16x16 nearest-neighbor WebGL textures
// and renders animated 320x180 pixel-art horizons behind the transparent 3D canvas.

(function (global) {
  'use strict';

  // ---- 16x16 Procedural Pixel-Art Texture Atlas for WebGL ----

  function makeCanvas16(drawFn) {
    const c = document.createElement('canvas');
    c.width = 16;
    c.height = 16;
    const ctx = c.getContext('2d');
    ctx.imageSmoothingEnabled = false;
    drawFn(ctx);
    return c;
  }

  function uploadPixelTexture(gl, canvas) {
    const tex = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, tex);
    gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, canvas);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.REPEAT);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.REPEAT);
    return tex;
  }

  function createTextures(gl) {
    const px = (ctx, x, y, col, w = 1, h = 1) => {
      ctx.fillStyle = col;
      ctx.fillRect(x, y, w, h);
    };

    const defs = {
      // Neutral beveled 16-bit tile (multiplies cleanly with uColor!)
      solid: makeCanvas16((ctx) => {
        px(ctx, 0, 0, '#e2e8f0', 16, 16);
        // Subtle 16-bit dither border
        px(ctx, 0, 0, '#ffffff', 16, 1);
        px(ctx, 0, 0, '#ffffff', 1, 16);
        px(ctx, 0, 15, '#94a3b8', 16, 1);
        px(ctx, 15, 0, '#94a3b8', 1, 16);
        for (let y = 2; y < 14; y += 4) {
          for (let x = 2; x < 14; x += 4) {
            px(ctx, x, y, '#cbd5e1', 1, 1);
            px(ctx, x + 2, y + 2, '#f1f5f9', 1, 1);
          }
        }
      }),

      // Lush 16-bit Nintendo Grass (for Backyard & Dog Park)
      grass: makeCanvas16((ctx) => {
        px(ctx, 0, 0, '#48b848', 16, 16);
        // Lighter grass blades
        const light = [[1,2],[2,3],[6,1],[7,2],[11,3],[12,2],[4,8],[5,9],[9,10],[10,9],[14,7],[2,13],[3,12],[12,13]];
        light.forEach(([x, y]) => px(ctx, x, y, '#72dc58'));
        // Deeper turf tufts
        const dark = [[2,4],[7,3],[12,4],[5,10],[10,11],[14,8],[3,14],[13,14],[0,7],[8,6]];
        dark.forEach(([x, y]) => px(ctx, x, y, '#2f8c36'));
        // Tiny pixel clover / daisy accents
        px(ctx, 8, 13, '#fef08a');
        px(ctx, 13, 5, '#ffffff');
      }),

      // Striped Dog Park Turf
      turf: makeCanvas16((ctx) => {
        px(ctx, 0, 0, '#3da849', 8, 16);
        px(ctx, 8, 0, '#52c454', 8, 16);
        for (let y = 1; y < 16; y += 3) {
          px(ctx, (y * 3) % 8, y, '#2d8538');
          px(ctx, 8 + ((y * 5) % 8), y, '#7be06b');
        }
      }),

      // Warm Golden Beach Sand
      sand: makeCanvas16((ctx) => {
        px(ctx, 0, 0, '#f4d37e', 16, 16);
        const dark = [[2,3],[5,1],[9,4],[13,2],[1,9],[6,8],[11,10],[14,12],[4,14],[8,13]];
        dark.forEach(([x, y]) => px(ctx, x, y, '#d8aa54'));
        const hi = [[3,2],[10,3],[7,7],[12,11],[2,13],[15,6]];
        hi.forEach(([x, y]) => px(ctx, x, y, '#fff1b8'));
        // Tiny pink seashell
        px(ctx, 11, 6, '#fda4af', 2, 1);
      }),

      // Neighborhood Street Asphalt with Yellow Road Dash
      asphalt: makeCanvas16((ctx) => {
        px(ctx, 0, 0, '#3c4454', 16, 16);
        for (let i = 0; i < 16; i += 2) {
          px(ctx, (i * 5) % 16, (i * 3) % 16, '#2d3442');
          px(ctx, (i * 7 + 1) % 16, (i * 5 + 2) % 16, '#4d5669');
        }
        // Subtle road lane dashes
        px(ctx, 2, 7, '#facc15', 5, 2);
        px(ctx, 10, 7, '#facc15', 4, 2);
      }),

      // Pizzeria Red & White Checkered Floor
      checker: makeCanvas16((ctx) => {
        px(ctx, 0, 0, '#f8fafc', 8, 8);
        px(ctx, 8, 8, '#f8fafc', 8, 8);
        px(ctx, 8, 0, '#dc2626', 8, 8);
        px(ctx, 0, 8, '#dc2626', 8, 8);
        // Crisp grout line
        px(ctx, 7, 0, '#cbd5e1', 1, 16);
        px(ctx, 0, 7, '#cbd5e1', 16, 1);
      }),

      // 16-bit Masonry Bricks (multiplies cleanly with wall tint or warm red)
      brick: makeCanvas16((ctx) => {
        px(ctx, 0, 0, '#e5e7eb', 16, 16);
        // Mortar
        px(ctx, 0, 0, '#64748b', 16, 1);
        px(ctx, 0, 8, '#64748b', 16, 1);
        px(ctx, 0, 0, '#64748b', 1, 8);
        px(ctx, 8, 0, '#64748b', 1, 8);
        px(ctx, 4, 8, '#64748b', 1, 8);
        px(ctx, 12, 8, '#64748b', 1, 8);
        // Highlights on brick tops
        px(ctx, 1, 1, '#ffffff', 7, 1);
        px(ctx, 9, 1, '#ffffff', 7, 1);
        px(ctx, 5, 9, '#ffffff', 7, 1);
        // Subtle shading at brick bottoms
        px(ctx, 1, 7, '#cbd5e1', 7, 1);
        px(ctx, 9, 7, '#cbd5e1', 7, 1);
        px(ctx, 5, 15, '#cbd5e1', 7, 1);
      }),

      // Wooden Fence / Boardwalk Planks
      wood: makeCanvas16((ctx) => {
        px(ctx, 0, 0, '#c88a4b', 16, 16);
        for (let y = 0; y < 16; y += 4) {
          px(ctx, 0, y, '#7c4d21', 16, 1);
          px(ctx, 0, y + 1, '#dfa462', 16, 1);
          px(ctx, (y * 3 + 4) % 14, y + 2, '#a36b32', 4, 1);
          // Nails
          px(ctx, 2, y + 2, '#47301a');
          px(ctx, 13, y + 2, '#47301a');
        }
      }),

      // Stone / Rooftop / Observatory Cobble
      stone: makeCanvas16((ctx) => {
        px(ctx, 0, 0, '#cbd5e1', 16, 16);
        px(ctx, 0, 0, '#64748b', 16, 1);
        px(ctx, 0, 8, '#64748b', 16, 1);
        px(ctx, 8, 0, '#64748b', 1, 8);
        px(ctx, 3, 8, '#64748b', 1, 8);
        px(ctx, 11, 8, '#64748b', 1, 8);
        px(ctx, 2, 2, '#f8fafc', 4, 1);
        px(ctx, 10, 3, '#94a3b8', 3, 2);
        px(ctx, 5, 11, '#f8fafc', 4, 1);
      }),

      // Pushable 16-bit Delivery Crate
      crate: makeCanvas16((ctx) => {
        px(ctx, 0, 0, '#d97706', 16, 16);
        // Outer wooden frame
        px(ctx, 0, 0, '#78350f', 16, 2);
        px(ctx, 0, 14, '#78350f', 16, 2);
        px(ctx, 0, 0, '#78350f', 2, 16);
        px(ctx, 14, 0, '#78350f', 2, 16);
        // Inner planks
        px(ctx, 2, 2, '#f59e0b', 12, 12);
        px(ctx, 2, 6, '#b45309', 12, 1);
        px(ctx, 2, 10, '#b45309', 12, 1);
        // Diagonal cross-brace
        for (let i = 2; i < 14; i++) {
          px(ctx, i, i, '#92400e', 2, 1);
          px(ctx, 14 - i, i, '#b45309', 1, 1);
        }
        // Corner bolts
        px(ctx, 1, 1, '#fef3c7');
        px(ctx, 14, 1, '#fef3c7');
        px(ctx, 1, 14, '#fef3c7');
        px(ctx, 14, 14, '#fef3c7');
      }),

      // Climbable Golden Ladder Tower
      ladder: makeCanvas16((ctx) => {
        px(ctx, 0, 0, '#7c5330', 16, 16);
        px(ctx, 2, 0, '#d97706', 2, 16);
        px(ctx, 12, 0, '#d97706', 2, 16);
        for (let y = 2; y < 16; y += 4) {
          px(ctx, 2, y, '#fde047', 12, 2);
          px(ctx, 2, y + 1, '#ca8a04', 12, 1);
        }
      }),

      // Locked Gate / Door with Pixel Bars & Lock
      door: makeCanvas16((ctx) => {
        px(ctx, 0, 0, '#cbd5e1', 16, 16);
        px(ctx, 0, 0, '#1e293b', 16, 2);
        px(ctx, 0, 14, '#1e293b', 16, 2);
        for (let x = 2; x < 16; x += 4) {
          px(ctx, x, 2, '#475569', 2, 12);
        }
        // Central keyhole lock plate
        px(ctx, 5, 5, '#fef08a', 6, 6);
        px(ctx, 7, 7, '#0f172a', 2, 3);
      }),

      // Slanted 4D Prism (16-bit chevron/magical raft pattern)
      prism: makeCanvas16((ctx) => {
        px(ctx, 0, 0, '#ddd6fe', 16, 16);
        for (let y = 0; y < 16; y++) {
          for (let x = 0; x < 16; x++) {
            if (((x + y) >> 2) % 2 === 0) px(ctx, x, y, '#ffffff');
            else px(ctx, x, y, '#c4b5fd');
          }
        }
        px(ctx, 0, 0, '#7c3aed', 16, 1);
        px(ctx, 0, 15, '#7c3aed', 16, 1);
      }),

      // Holographic Bridge Energy Grid
      bridge: makeCanvas16((ctx) => {
        px(ctx, 0, 0, '#a7f3d0', 16, 16);
        px(ctx, 0, 0, '#ffffff', 16, 1);
        px(ctx, 0, 0, '#ffffff', 1, 16);
        px(ctx, 4, 4, '#34d399', 8, 8);
        px(ctx, 6, 6, '#ecfdf5', 4, 4);
      }),
    };

    const textures = {};
    Object.entries(defs).forEach(([k, c]) => {
      textures[k] = uploadPixelTexture(gl, c);
    });
    return textures;
  }

  // ---- 10 Handcrafted 16-bit Nintendo Scenic Backdrops (320x180 pixel art) ----

  class BackdropRenderer {
    constructor(canvas) {
      this.canvas = canvas;
      this.W = 320;
      this.H = 180;
      if (canvas) {
        canvas.width = this.W;
        canvas.height = this.H;
        this.ctx = canvas.getContext('2d');
        this.ctx.imageSmoothingEnabled = false;
      }
    }

    _skyBands(ctx, colors) {
      const bandH = Math.ceil(this.H / colors.length);
      colors.forEach((col, i) => {
        ctx.fillStyle = col;
        ctx.fillRect(0, i * bandH, this.W, bandH + 1);
      });
    }

    _cloud(ctx, x, y, scale = 1, col = '#ffffff', shade = '#dbeafe') {
      const s = scale;
      const cx = Math.floor(((x % (this.W + 70)) + (this.W + 70)) % (this.W + 70)) - 35;
      ctx.fillStyle = shade;
      ctx.fillRect(cx, y + 4 * s, 26 * s, 4 * s);
      ctx.fillStyle = col;
      ctx.fillRect(cx + 2 * s, y + 2 * s, 22 * s, 4 * s);
      ctx.fillRect(cx + 6 * s, y, 12 * s, 3 * s);
      ctx.fillRect(cx + 14 * s, y + 1 * s, 7 * s, 3 * s);
    }

    _tree(ctx, x, y, leaf1 = '#2f9e44', leaf2 = '#51cf66', trunk = '#7c4a21') {
      ctx.fillStyle = trunk;
      ctx.fillRect(x + 6, y + 12, 5, 14);
      ctx.fillStyle = leaf1;
      ctx.fillRect(x, y + 4, 17, 11);
      ctx.fillRect(x + 3, y, 11, 6);
      ctx.fillStyle = leaf2;
      ctx.fillRect(x + 2, y + 2, 9, 6);
      ctx.fillRect(x + 5, y + 1, 5, 3);
    }

    _palm(ctx, x, y) {
      ctx.fillStyle = '#9c6632';
      for (let i = 0; i < 6; i++) {
        ctx.fillRect(x + Math.floor(i * 0.7), y + i * 4, 4, 4);
      }
      ctx.fillStyle = '#2b9348';
      ctx.fillRect(x - 10, y - 2, 12, 3);
      ctx.fillRect(x + 2, y - 3, 13, 3);
      ctx.fillRect(x - 8, y + 1, 8, 2);
      ctx.fillRect(x + 6, y, 9, 2);
      ctx.fillStyle = '#55a630';
      ctx.fillRect(x - 6, y - 4, 14, 3);
    }

    _stars(ctx, time, count = 34) {
      for (let i = 0; i < count; i++) {
        const sx = (i * 53 + 17) % this.W;
        const sy = (i * 29 + 7) % 92;
        const tw = Math.sin(time * 2.5 + i * 1.7) > 0.3;
        ctx.fillStyle = tw ? '#fef08a' : '#94a3b8';
        ctx.fillRect(sx, sy, tw ? 2 : 1, tw ? 2 : 1);
      }
    }

    render(theme, time, universeInfo, discreteMode) {
      const ctx = this.ctx;
      if (!ctx) return;
      const W = this.W;
      const H = this.H;

      switch (theme) {
        case 'backyard': {
          this._skyBands(ctx, ['#3898ff', '#5cb4ff', '#8cd3ff', '#c7ecff', '#e0f7ff']);
          // Warm SNES Sun
          ctx.fillStyle = '#fde047';
          ctx.fillRect(264, 14, 22, 22);
          ctx.fillStyle = '#fef9c3';
          ctx.fillRect(268, 18, 14, 14);
          this._cloud(ctx, 24 + time * 4, 18, 1);
          this._cloud(ctx, 145 + time * 3, 28, 1);
          this._cloud(ctx, 230 + time * 2.2, 14, 1);
          // Distant green hills
          ctx.fillStyle = '#52b788';
          ctx.fillRect(0, 108, W, 72);
          ctx.fillStyle = '#40916c';
          ctx.fillRect(0, 118, W, 62);
          // Trees
          this._tree(ctx, 18, 86);
          this._tree(ctx, 52, 92, '#2b8a3e', '#40c057');
          this._tree(ctx, 266, 84);
          // Cute red doghouse on horizon!
          ctx.fillStyle = '#dc2626';
          ctx.fillRect(216, 104, 24, 16);
          ctx.fillStyle = '#991b1b';
          ctx.fillRect(212, 100, 32, 5);
          ctx.fillRect(218, 96, 20, 4);
          ctx.fillStyle = '#1e293b';
          ctx.fillRect(224, 110, 8, 10);
          // White backyard picket fence
          ctx.fillStyle = '#f8fafc';
          ctx.fillRect(0, 116, W, 3);
          ctx.fillRect(0, 124, W, 3);
          for (let x = 2; x < W; x += 9) {
            ctx.fillRect(x, 110, 5, 20);
            ctx.fillRect(x + 1, 108, 3, 2);
          }
          // Yard lawn base
          ctx.fillStyle = '#38a143';
          ctx.fillRect(0, 129, W, 51);
          break;
        }

        case 'beach': {
          this._skyBands(ctx, ['#0ea5e9', '#38bdf8', '#7dd3fc', '#bae6fd', '#fef3c7']);
          ctx.fillStyle = '#facc15';
          ctx.fillRect(256, 16, 20, 20);
          this._cloud(ctx, 40 + time * 4.5, 16, 1);
          this._cloud(ctx, 180 + time * 3.2, 24, 1);
          // Pixel seagulls
          ctx.fillStyle = '#ffffff';
          const gx = Math.floor((time * 12) % W);
          ctx.fillRect(gx, 38, 3, 1); ctx.fillRect(gx + 3, 39, 2, 1); ctx.fillRect(gx + 5, 38, 3, 1);
          // Turquoise ocean
          ctx.fillStyle = '#0284c7';
          ctx.fillRect(0, 96, W, 34);
          ctx.fillStyle = '#06b6d4';
          ctx.fillRect(0, 108, W, 24);
          // Animated pixel wave crests
          ctx.fillStyle = '#e0f2fe';
          for (let i = 0; i < 16; i++) {
            const wx = Math.floor((i * 24 + Math.sin(time * 2 + i) * 6 + W) % W);
            const wy = 102 + (i % 3) * 8;
            ctx.fillRect(wx, wy, 10, 2);
          }
          // Distant lighthouse
          ctx.fillStyle = '#f8fafc';
          ctx.fillRect(272, 66, 10, 32);
          ctx.fillStyle = '#ef4444';
          ctx.fillRect(272, 74, 10, 5);
          ctx.fillRect(272, 84, 10, 5);
          ctx.fillStyle = '#facc15';
          ctx.fillRect(274, 62, 6, 4);
          // Palm trees on left shore
          ctx.fillStyle = '#eab308';
          ctx.fillRect(0, 126, W, 54);
          ctx.fillStyle = '#f4d37e';
          ctx.fillRect(0, 132, W, 48);
          this._palm(ctx, 26, 94);
          this._palm(ctx, 52, 100);
          break;
        }

        case 'dogpark': {
          this._skyBands(ctx, ['#3b82f6', '#60a5fa', '#93c5fd', '#dbeafe']);
          this._cloud(ctx, 20 + time * 5, 14, 1);
          this._cloud(ctx, 170 + time * 3.5, 22, 1);
          // Rolling hills
          ctx.fillStyle = '#4ade80';
          ctx.fillRect(0, 98, W, 82);
          ctx.fillStyle = '#22c55e';
          ctx.fillRect(0, 112, W, 68);
          this._tree(ctx, 28, 76);
          this._tree(ctx, 128, 82, '#16a34a', '#4ade80');
          this._tree(ctx, 248, 78);
          // Red fire hydrant & agility hoop on horizon!
          ctx.fillStyle = '#ef4444';
          ctx.fillRect(88, 106, 6, 12);
          ctx.fillRect(86, 108, 10, 3);
          ctx.fillStyle = '#facc15';
          ctx.fillRect(192, 98, 2, 18);
          ctx.fillRect(208, 98, 2, 18);
          ctx.fillRect(192, 98, 18, 2);
          ctx.fillStyle = '#38a143';
          ctx.fillRect(0, 126, W, 54);
          break;
        }

        case 'street': {
          this._skyBands(ctx, ['#2563eb', '#60a5fa', '#a5b4fc', '#fed7aa']);
          this._cloud(ctx, 30 + time * 3, 18, 1, '#fff7ed', '#fed7aa');
          this._cloud(ctx, 190 + time * 2.5, 14, 1, '#fff7ed', '#fed7aa');
          // Cozy 16-bit townhouses along street
          const houses = [
            { x: 10, w: 46, h: 52, col: '#b45309', roof: '#7c2d12' },
            { x: 64, w: 54, h: 62, col: '#be123c', roof: '#4c0519' },
            { x: 126, w: 48, h: 48, col: '#0f766e', roof: '#134e4a' },
            { x: 184, w: 58, h: 58, col: '#4338ca', roof: '#1e1b4b' },
            { x: 250, w: 58, h: 50, col: '#c2410c', roof: '#7c2d12' },
          ];
          houses.forEach((h) => {
            const top = 118 - h.h;
            ctx.fillStyle = h.col;
            ctx.fillRect(h.x, top, h.w, h.h);
            ctx.fillStyle = h.roof;
            ctx.fillRect(h.x - 3, top - 6, h.w + 6, 7);
            // Glowing pixel windows
            ctx.fillStyle = '#fef08a';
            for (let wx = h.x + 7; wx < h.x + h.w - 10; wx += 14) {
              ctx.fillRect(wx, top + 10, 8, 10);
              ctx.fillRect(wx, top + 28, 8, 10);
            }
          });
          // Sidewalk & asphalt road
          ctx.fillStyle = '#94a3b8';
          ctx.fillRect(0, 118, W, 10);
          ctx.fillStyle = '#334155';
          ctx.fillRect(0, 128, W, 52);
          ctx.fillStyle = '#facc15';
          for (let x = 8; x < W; x += 28) ctx.fillRect(x, 148, 14, 3);
          break;
        }

        case 'pizzeria': {
          this._skyBands(ctx, ['#1e1b4b', '#312e81', '#581c87', '#7c2d12']);
          this._stars(ctx, time, 22);
          // Warm brick pizzeria facade
          ctx.fillStyle = '#7f1d1d';
          ctx.fillRect(0, 74, W, 54);
          // Striped Italian awning
          for (let x = 0; x < W; x += 16) {
            ctx.fillStyle = (x / 16) % 2 === 0 ? '#dc2626' : '#f8fafc';
            ctx.fillRect(x, 72, 16, 12);
          }
          // Glowing neon "PIZZA" sign!
          ctx.fillStyle = '#0f172a';
          ctx.fillRect(114, 36, 92, 26);
          ctx.strokeStyle = Math.sin(time * 4) > 0 ? '#ef4444' : '#facc15';
          ctx.lineWidth = 2;
          ctx.strokeRect(115, 37, 90, 24);
          ctx.fillStyle = '#fde047';
          ctx.font = 'bold 14px monospace';
          ctx.textAlign = 'center';
          ctx.fillText('PIZZA!', 160, 54);
          // Bistro string lights
          for (let x = 12; x < W; x += 22) {
            ctx.fillStyle = '#fef08a';
            ctx.fillRect(x, 88 + (x % 4), 3, 3);
          }
          // Courtyard floor
          ctx.fillStyle = '#451a03';
          ctx.fillRect(0, 124, W, 56);
          break;
        }

        case 'rooftops': {
          this._skyBands(ctx, ['#312e81', '#7e22ce', '#db2777', '#f97316', '#fde047']);
          // Setting sun
          ctx.fillStyle = '#fef08a';
          ctx.fillRect(142, 76, 36, 26);
          this._cloud(ctx, 40 + time * 3.5, 26, 1, '#fbcfe8', '#c084fc');
          this._cloud(ctx, 200 + time * 2.5, 34, 1, '#fed7aa', '#fb7185');
          // City skyline silhouettes + water towers
          ctx.fillStyle = '#1e1b4b';
          const towers = [0, 32, 60, 96, 128, 178, 210, 248, 286];
          towers.forEach((tx, i) => {
            const th = 42 + ((i * 23) % 44);
            ctx.fillRect(tx, 140 - th, 34, th + 40);
            ctx.fillStyle = '#fde047';
            for (let wy = 148 - th; wy < 130; wy += 10) {
              if ((i + wy) % 3 !== 0) ctx.fillRect(tx + 6, wy, 4, 5);
              if ((i + wy) % 2 === 0) ctx.fillRect(tx + 18, wy, 4, 5);
            }
            ctx.fillStyle = '#1e1b4b';
          });
          break;
        }

        case 'boardwalk': {
          this._skyBands(ctx, ['#1e1b4b', '#4c1d95', '#9d174d', '#f59e0b']);
          this._stars(ctx, time, 18);
          // Carnival Ferris Wheel on horizon!
          const fx = 248, fy = 74, fr = 28;
          ctx.strokeStyle = '#fde047';
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.arc(fx, fy, fr, 0, Math.PI * 2);
          ctx.stroke();
          for (let i = 0; i < 8; i++) {
            const ang = time * 0.5 + (i * Math.PI) / 4;
            const gx = Math.round(fx + Math.cos(ang) * fr);
            const gy = Math.round(fy + Math.sin(ang) * fr);
            ctx.fillStyle = i % 2 === 0 ? '#38bdf8' : '#f472b6';
            ctx.fillRect(gx - 3, gy - 2, 6, 5);
          }
          // Evening ocean + shimmering lights
          ctx.fillStyle = '#1e3a8a';
          ctx.fillRect(0, 108, W, 30);
          for (let i = 0; i < 18; i++) {
            ctx.fillStyle = i % 2 === 0 ? '#facc15' : '#f472b6';
            ctx.fillRect((i * 19 + Math.floor(time * 8)) % W, 114 + (i % 3) * 6, 7, 2);
          }
          // Wooden pier floor
          ctx.fillStyle = '#78350f';
          ctx.fillRect(0, 134, W, 46);
          break;
        }

        case 'moonpark': {
          this._skyBands(ctx, ['#020617', '#0f172a', '#1e1b4b', '#312e81']);
          this._stars(ctx, time, 54);
          // Giant glowing pixel Moon!
          ctx.fillStyle = '#fef9c3';
          ctx.fillRect(240, 18, 34, 34);
          ctx.fillStyle = '#fde047';
          ctx.fillRect(244, 22, 26, 26);
          ctx.fillStyle = '#eab308';
          ctx.fillRect(250, 28, 6, 6);
          ctx.fillRect(262, 36, 5, 5);
          // Observatory dome silhouette
          ctx.fillStyle = '#1e293b';
          ctx.fillRect(36, 98, 44, 28);
          ctx.fillRect(42, 88, 32, 12);
          ctx.fillRect(48, 82, 20, 8);
          ctx.fillStyle = '#38bdf8';
          ctx.fillRect(54, 86, 8, 12);
          // Moonlit ridge
          ctx.fillStyle = '#1e293b';
          ctx.fillRect(0, 122, W, 58);
          break;
        }

        case 'garden': {
          this._skyBands(ctx, ['#38bdf8', '#7dd3fc', '#fde68a', '#fed7aa']);
          this._cloud(ctx, 50 + time * 3, 18, 1, '#fffbeb', '#fde68a');
          // Autumn maple trees (crimson, amber, gold!)
          ctx.fillStyle = '#92400e';
          ctx.fillRect(0, 112, W, 68);
          this._tree(ctx, 20, 80, '#b91c1c', '#ef4444');
          this._tree(ctx, 74, 86, '#d97706', '#f59e0b');
          this._tree(ctx, 226, 82, '#c2410c', '#fb923c');
          this._tree(ctx, 276, 88, '#b45309', '#facc15');
          // Glass conservatory arch
          ctx.fillStyle = '#cbd5e1';
          ctx.fillRect(130, 84, 60, 32);
          ctx.fillStyle = '#bae6fd';
          ctx.fillRect(134, 88, 52, 26);
          // Falling pixel autumn leaves
          for (let i = 0; i < 12; i++) {
            const lx = (i * 29 + Math.floor(time * 14 + Math.sin(time + i) * 8)) % W;
            const ly = (i * 19 + Math.floor(time * 18)) % 140;
            ctx.fillStyle = i % 2 === 0 ? '#f97316' : '#ef4444';
            ctx.fillRect(lx, ly, 3, 2);
          }
          ctx.fillStyle = '#78350f';
          ctx.fillRect(0, 126, W, 54);
          break;
        }

        case 'plaza':
        default: {
          this._skyBands(ctx, ['#090d1f', '#1e1b4b', '#3b0764', '#581c87']);
          this._stars(ctx, time, 46);
          // Pixel fireworks bursts!
          const bursts = [
            { x: 74, y: 38, col: '#facc15', ph: 0 },
            { x: 244, y: 32, col: '#38bdf8', ph: 2.1 },
            { x: 162, y: 24, col: '#f472b6', ph: 4.2 },
          ];
          bursts.forEach((b) => {
            const t = (time * 1.4 + b.ph) % 3;
            if (t < 1.8) {
              const r = t * 14;
              ctx.fillStyle = b.col;
              for (let k = 0; k < 8; k++) {
                const a = (k * Math.PI) / 4;
                ctx.fillRect(Math.round(b.x + Math.cos(a) * r), Math.round(b.y + Math.sin(a) * r), 2, 2);
              }
            }
          });
          // Festival town square arches & warm lanterns
          ctx.fillStyle = '#1e1b4b';
          ctx.fillRect(0, 102, W, 78);
          for (let x = 14; x < W; x += 36) {
            ctx.fillStyle = '#312e81';
            ctx.fillRect(x, 86, 22, 24);
            ctx.fillStyle = '#facc15';
            ctx.fillRect(x + 9, 92, 4, 6);
          }
          break;
        }
      }

      // Subtle discrete universe atmospheric tint so parity/jump-lock reads at a glance
      if (discreteMode && universeInfo) {
        if (!universeInfo.canJump) {
          ctx.fillStyle = 'rgba(225, 29, 72, 0.14)';
          ctx.fillRect(0, 0, W, H);
        } else if (universeInfo.gravityScale < 0.75) {
          ctx.fillStyle = 'rgba(139, 92, 246, 0.14)';
          ctx.fillRect(0, 0, W, H);
        }
      }
    }
  }

  // Theme-to-default floor & wall texture mapping
  const THEME_MATERIALS = {
    backyard:  { floor: 'grass',   wall: 'wood',  accent: 'brick',  label: 'Sunny Backyard' },
    beach:     { floor: 'sand',    wall: 'wood',  accent: 'wood',   label: 'Sunny Beach' },
    dogpark:   { floor: 'turf',    wall: 'brick', accent: 'grass',  label: 'Breezy Dog Park' },
    street:    { floor: 'asphalt', wall: 'brick', accent: 'stone',  label: 'Neighborhood Street' },
    pizzeria:  { floor: 'checker', wall: 'brick', accent: 'wood',   label: 'Pizzeria Courtyard' },
    rooftops:  { floor: 'stone',   wall: 'brick', accent: 'stone',  label: 'Sunset Rooftops' },
    boardwalk: { floor: 'wood',    wall: 'brick', accent: 'wood',   label: 'Carnival Boardwalk' },
    moonpark:  { floor: 'stone',   wall: 'stone', accent: 'solid',  label: 'Starry Observatory' },
    garden:    { floor: 'grass',   wall: 'brick', accent: 'stone',  label: 'Autumn Garden' },
    plaza:     { floor: 'checker', wall: 'stone', accent: 'brick',  label: 'Pizzeria Festival' },
  };

  global.PixelArt = {
    createTextures,
    BackdropRenderer,
    THEME_MATERIALS,
  };
})(window);
