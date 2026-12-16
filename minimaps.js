// Three 2D Cross-Section Mini-Maps: W vs X, W vs Y, W vs Z
// Each map displays W on the vertical axis (consistent across all 3 maps)
// and X, Y, or Z on the horizontal axis.
// Objects intersecting the player's current other two coordinates are bright;
// all other objects in the level are drawn faintly for full 4D spatial context.
// Dragging vertically on any map scrubs the W-lever interactively!

(function (global) {
  'use strict';

  class MiniMaps {
    constructor(canvases, onScrubW) {
      this.canvases = canvases; // { wx, wy, wz }
      this.onScrubW = onScrubW;
      this.dragging = null;
      this.lastBounds = { wMin: -1, wMax: 5 };

      Object.entries(canvases).forEach(([key, canvas]) => {
        if (!canvas) return;
        const handlePointer = (e) => {
          const rect = canvas.getBoundingClientRect();
          const py = e.clientY - rect.top;
          const padTop = 18;
          const padBot = 20;
          const h = Math.max(1, rect.height - padTop - padBot);
          const frac = 1 - Math4D.clamp((py - padTop) / h, 0, 1);
          const wVal = this.lastBounds.wMin + frac * (this.lastBounds.wMax - this.lastBounds.wMin);
          if (this.onScrubW) this.onScrubW(wVal);
        };
        canvas.addEventListener('pointerdown', (e) => {
          this.dragging = key;
          canvas.setPointerCapture(e.pointerId);
          handlePointer(e);
        });
        canvas.addEventListener('pointermove', (e) => {
          if (this.dragging === key) handlePointer(e);
        });
        canvas.addEventListener('pointerup', () => {
          this.dragging = null;
        });
        canvas.addEventListener('pointercancel', () => {
          this.dragging = null;
        });
      });
    }

    _computeBounds(blocks, player, level) {
      let xMin = -5, xMax = 5;
      let yMin = -4, yMax = 4;
      let zMin = -0.5, zMax = 4.5;
      let wMin = level.wMin !== undefined ? level.wMin - 0.8 : -1;
      let wMax = level.wMax !== undefined ? level.wMax + 0.8 : 4.8;

      for (const b of blocks) {
        if (b.removed) continue;
        const poly = Math4D.getBlockXWPolygon(b);
        for (const pt of poly) {
          if (pt.x < xMin) xMin = pt.x;
          if (pt.x > xMax) xMax = pt.x;
          if (pt.w < wMin) wMin = pt.w;
          if (pt.w > wMax) wMax = pt.w;
        }
        if (b.y - b.dy * 0.5 < yMin) yMin = b.y - b.dy * 0.5;
        if (b.y + b.dy * 0.5 > yMax) yMax = b.y + b.dy * 0.5;
        if (b.z - b.dz * 0.5 < zMin) zMin = b.z - b.dz * 0.5;
        if (b.z + b.dz * 0.5 > zMax) zMax = b.z + b.dz * 0.5;
      }
      xMin = Math.min(xMin, player.x) - 0.8;
      xMax = Math.max(xMax, player.x) + 0.8;
      yMin = Math.min(yMin, player.y) - 0.8;
      yMax = Math.max(yMax, player.y) + 0.8;
      zMin = Math.min(zMin, player.z) - 0.5;
      zMax = Math.max(zMax, player.z + player.h) + 0.8;

      this.lastBounds = { xMin, xMax, yMin, yMax, zMin, zMax, wMin, wMax };
      return this.lastBounds;
    }

    _prepCanvas(canvas) {
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const cw = Math.max(10, canvas.clientWidth);
      const ch = Math.max(10, canvas.clientHeight);
      if (canvas.width !== Math.floor(cw * dpr) || canvas.height !== Math.floor(ch * dpr)) {
        canvas.width = Math.floor(cw * dpr);
        canvas.height = Math.floor(ch * dpr);
      }
      const ctx = canvas.getContext('2d');
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      return { ctx, w: cw, h: ch };
    }

    _blockFillColor(b, isCut) {
      const a = isCut ? 0.78 : 0.14;
      if (b.type === 'goal') return `rgba(34, 211, 153, ${isCut ? 0.92 : 0.35})`;
      if (b.type === 'key') {
        if (b.keyParity === 'even') return `rgba(56, 189, 248, ${isCut ? 0.95 : 0.4})`;
        if (b.keyParity === 'odd') return `rgba(244, 114, 182, ${isCut ? 0.95 : 0.4})`;
        return `rgba(250, 204, 21, ${isCut ? 0.95 : 0.4})`;
      }
      if (b.type === 'door') {
        if (b.unlocked) return 'rgba(100,116,139,0.08)';
        if (b.keyParity === 'even') return `rgba(56, 189, 248, ${a})`;
        if (b.keyParity === 'odd') return `rgba(244, 114, 182, ${a})`;
        return `rgba(74, 222, 128, ${a})`;
      }
      if (b.type === 'crate') return `rgba(245, 158, 11, ${isCut ? 0.88 : 0.25})`;
      if (b.type === 'switch') return `rgba(251, 146, 60, ${isCut ? 0.9 : 0.28})`;
      if (b.type === 'bridge') return `rgba(52, 211, 153, ${b.active ? a : 0.12})`;
      if (b.slantXW) return `rgba(167, 139, 250, ${a})`;
      if (b.climbable) return `rgba(251, 191, 36, ${a})`;
      return `rgba(148, 163, 184, ${a})`;
    }

    _drawMap(canvas, axisName, axisColor, state, bounds) {
      if (!canvas) return;
      const { ctx, w, h } = this._prepCanvas(canvas);
      const { blocks, player, ox, ow, theta, settings, level } = state;

      const padL = 26, padR = 10, padT = 18, padB = 20;
      const pw = Math.max(10, w - padL - padR);
      const ph = Math.max(10, h - padT - padB);

      const aMin = bounds[axisName + 'Min'];
      const aMax = bounds[axisName + 'Max'];
      const wMin = bounds.wMin;
      const wMax = bounds.wMax;

      const toSX = (val) => padL + ((val - aMin) / Math.max(0.01, aMax - aMin)) * pw;
      const toSY = (wVal) => padT + (1 - (wVal - wMin) / Math.max(0.01, wMax - wMin)) * ph;

      // Background
      ctx.fillStyle = '#0d121c';
      ctx.fillRect(0, 0, w, h);

      // Plot frame
      ctx.fillStyle = '#111827';
      ctx.fillRect(padL, padT, pw, ph);

      // Discrete W universe horizontal bands & guide lines
      const nStates = Math.max(2, Math.round(level.wStates || 5));
      const rules = level.universeRules || {};
      const noJumpStates = rules.noJumpStates || [];
      const noJumpParity = rules.noJumpParity || null;

      for (let wi = Math.ceil(wMin); wi <= Math.floor(wMax); wi++) {
        const sy = toSY(wi);
        const isState = settings.wMode === 'discrete' && wi >= 0 && wi < nStates;
        const parity = ((wi % 2) + 2) % 2 === 0 ? 'even' : 'odd';
        const isNoJump = isState && (noJumpStates.includes(wi) || noJumpParity === parity);

        if (isNoJump) {
          const bandH = Math.abs(toSY(wi + 0.45) - toSY(wi - 0.45));
          ctx.fillStyle = 'rgba(244, 63, 94, 0.08)';
          ctx.fillRect(padL, sy - bandH * 0.5, pw, bandH);
        }

        ctx.strokeStyle = isState
          ? (parity === 'even' ? 'rgba(56, 189, 248, 0.25)' : 'rgba(244, 114, 182, 0.25)')
          : 'rgba(148, 163, 184, 0.10)';
        ctx.lineWidth = isState ? 1 : 0.7;
        ctx.setLineDash(isState ? [3, 3] : []);
        ctx.beginPath();
        ctx.moveTo(padL, sy);
        ctx.lineTo(padL + pw, sy);
        ctx.stroke();
        ctx.setLineDash([]);

        // W tick label
        ctx.fillStyle = isState ? '#cbd5e1' : '#64748b';
        ctx.font = '10px ui-monospace, monospace';
        ctx.textAlign = 'right';
        ctx.textBaseline = 'middle';
        ctx.fillText(String(wi), padL - 5, sy);
      }

      // Draw blocks in two passes: background context first, then player-intersecting slice
      ctx.save();
      ctx.beginPath();
      ctx.rect(padL, padT, pw, ph);
      ctx.clip();

      const pzMid = player.z + player.h * 0.5;

      for (let pass = 0; pass < 2; pass++) {
        for (const b of blocks) {
          if (b.removed || b.unlocked) continue;
          // Determine whether block intersects the player's current other two axes
          const inX = Math.abs(player.x - (b.x + (b.slantXW || 0) * (player.w - b.w))) <= b.dx * 0.5 + player.r;
          const inY = Math.abs(player.y - b.y) <= b.dy * 0.5 + player.r;
          const inZ = pzMid >= b.z - b.dz * 0.5 - player.h * 0.5 && pzMid <= b.z + b.dz * 0.5 + player.h * 0.5;

          let isCut = false;
          if (axisName === 'x') isCut = inY && inZ;
          else if (axisName === 'y') isCut = inX && inZ;
          else if (axisName === 'z') isCut = inX && inY;

          if ((pass === 0 && isCut) || (pass === 1 && !isCut)) continue;

          ctx.fillStyle = this._blockFillColor(b, isCut);
          ctx.strokeStyle = isCut ? 'rgba(255,255,255,0.45)' : 'rgba(148,163,184,0.16)';
          ctx.lineWidth = isCut ? 1.1 : 0.6;

          if (axisName === 'x') {
            const poly = Math4D.getBlockXWPolygon(b);
            ctx.beginPath();
            poly.forEach((pt, idx) => {
              const sx = toSX(pt.x);
              const sy = toSY(pt.w);
              if (idx === 0) ctx.moveTo(sx, sy);
              else ctx.lineTo(sx, sy);
            });
            ctx.closePath();
            ctx.fill();
            ctx.stroke();
          } else {
            const c = b[axisName];
            const d = b['d' + axisName];
            const x0 = toSX(c - d * 0.5);
            const x1 = toSX(c + d * 0.5);
            const y0 = toSY(b.w + b.dw * 0.5);
            const y1 = toSY(b.w - b.dw * 0.5);
            ctx.fillRect(x0, y0, Math.max(2, x1 - x0), Math.max(2, y1 - y0));
            ctx.strokeRect(x0, y0, Math.max(2, x1 - x0), Math.max(2, y1 - y0));
          }
        }
      }

      // Draw ghost slice lines (+Delta and -Delta) & active hyperplane slice line!
      const c = Math.cos(theta);
      const s = Math.sin(theta);

      if (axisName === 'x') {
        // In W-vs-X, the hyperplane is an actual line: (x, w) = (ox + u*c, ow + u*s)!
        // As you trigger Miegakure rotation, this line rotates right around the player!
        const drawHyperLine = (offset, color, width, dash = []) => {
          const sox = ox - offset * s;
          const sow = ow + offset * c;
          const span = 40;
          const xA = sox - span * c, wA = sow - span * s;
          const xB = sox + span * c, wB = sow + span * s;
          ctx.strokeStyle = color;
          ctx.lineWidth = width;
          ctx.setLineDash(dash);
          ctx.beginPath();
          ctx.moveTo(toSX(xA), toSY(wA));
          ctx.lineTo(toSX(xB), toSY(wB));
          ctx.stroke();
          ctx.setLineDash([]);
        };

        if (settings.ghostOpacity > 0.01) {
          drawHyperLine(settings.ghostDelta, 'rgba(34, 211, 238, 0.55)', 1, [4, 3]);
          drawHyperLine(-settings.ghostDelta, 'rgba(244, 114, 182, 0.55)', 1, [4, 3]);
        }
        drawHyperLine(0, '#facc15', 1.8);
      } else {
        // On W-vs-Y and W-vs-Z, show player's active W level & ghost offsets
        const drawWLine = (wVal, color, width, dash = []) => {
          const sy = toSY(wVal);
          ctx.strokeStyle = color;
          ctx.lineWidth = width;
          ctx.setLineDash(dash);
          ctx.beginPath();
          ctx.moveTo(padL, sy);
          ctx.lineTo(padL + pw, sy);
          ctx.stroke();
          ctx.setLineDash([]);
        };
        if (settings.ghostOpacity > 0.01) {
          drawWLine(player.w + settings.ghostDelta, 'rgba(34, 211, 238, 0.5)', 1, [4, 3]);
          drawWLine(player.w - settings.ghostDelta, 'rgba(244, 114, 182, 0.5)', 1, [4, 3]);
        }
        drawWLine(player.w, '#facc15', 1.6);
      }

      // Draw Player Marker
      const pCoord = axisName === 'z' ? player.z + player.h * 0.5 : player[axisName];
      const px = toSX(pCoord);
      const py = toSY(player.w);

      // Subtle crosshair for player
      ctx.strokeStyle = 'rgba(250, 204, 21, 0.25)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(px, padT);
      ctx.lineTo(px, padT + ph);
      ctx.stroke();

      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.arc(px, py, 4.2, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#0f172a';
      ctx.lineWidth = 1.5;
      ctx.stroke();

      ctx.restore();

      // Border
      ctx.strokeStyle = '#243044';
      ctx.lineWidth = 1;
      ctx.strokeRect(padL, padT, pw, ph);

      // Header / Axis Labels
      ctx.font = 'bold 11px system-ui, sans-serif';
      ctx.textAlign = 'left';
      ctx.textBaseline = 'top';
      ctx.fillStyle = '#c084fc';
      ctx.fillText('W', 6, 3);
      ctx.fillStyle = '#94a3b8';
      ctx.fillText('vs', 20, 3);
      ctx.fillStyle = axisColor;
      ctx.fillText(axisName.toUpperCase(), 36, 3);

      // Coordinate readout on top-right
      ctx.font = '10px ui-monospace, monospace';
      ctx.textAlign = 'right';
      ctx.fillStyle = '#94a3b8';
      const valDisplay = axisName === 'z' ? player.z : player[axisName];
      ctx.fillText(`${axisName}:${valDisplay.toFixed(1)} w:${player.w.toFixed(2)}`, w - 8, 4);

      // Bottom horizontal axis ticks
      ctx.fillStyle = '#64748b';
      ctx.font = '9px ui-monospace, monospace';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'bottom';
      const step = Math.max(1, Math.ceil((aMax - aMin) / 6));
      for (let v = Math.ceil(aMin); v <= Math.floor(aMax); v += step) {
        ctx.fillText(String(v), toSX(v), h - 3);
      }
    }

    render(state) {
      const bounds = this._computeBounds(state.blocks, state.player, state.level);
      this._drawMap(this.canvases.wx, 'x', '#f87171', state, bounds);
      this._drawMap(this.canvases.wy, 'y', '#4ade80', state, bounds);
      this._drawMap(this.canvases.wz, 'z', '#60a5fa', state, bounds);
    }
  }

  global.MiniMaps = MiniMaps;
})(window);
