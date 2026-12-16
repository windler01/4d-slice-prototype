// 4D Geometry, Hyperplane Slicing, and 3D-Slice Physics Engine
// Coordinate convention:
//   x, y : horizontal ground plane
//   z    : vertical height (jump / climb)
//   w    : 4th spatial dimension
//
// Active 3D hyperplane H is parameterized by pivot (ox, ow) and angle theta in the (x, w) plane:
//   e_u = (cos(theta), 0, 0, sin(theta))   -- slice horizontal X-like axis
//   e_y = (0, 1, 0, 0)                     -- slice horizontal Y axis
//   e_z = (0, 0, 1, 0)                     -- slice vertical Z axis
//   n   = (-sin(theta), 0, 0, cos(theta))  -- hyperplane normal in 4D
//
// Point P(u, y, z) in slice corresponds to 4D point:
//   x = ox + u * cos(theta)
//   y = y
//   z = z
//   w = ow + u * sin(theta)

(function (global) {
  'use strict';

  const EPS = 1e-6;

  function clamp(v, lo, hi) {
    return v < lo ? lo : v > hi ? hi : v;
  }

  function lerp(a, b, t) {
    return a + (b - a) * t;
  }

  // Convert a 4D point (x, y, z, w) into slice coordinates (u, y, z, d)
  // where d is signed perpendicular distance from the hyperplane along normal n.
  function world4DToSlice(x, y, z, w, ox, ow, theta) {
    const c = Math.cos(theta);
    const s = Math.sin(theta);
    const dx = x - ox;
    const dw = w - ow;
    const u = dx * c + dw * s;
    const d = -dx * s + dw * c;
    return { u, y, z, d };
  }

  // Convert slice coordinates (u, y, z) with optional normal offset d back to 4D (x, y, z, w)
  function sliceToWorld4D(u, y, z, ox, ow, theta, d = 0) {
    const c = Math.cos(theta);
    const s = Math.sin(theta);
    return {
      x: ox + u * c - d * s,
      y,
      z,
      w: ow + u * s + d * c,
    };
  }

  // Return the 4 corners of a block's (x, w) footprint polygon (counter-clockwise)
  // Block properties:
  //   x, y, z, w : center coordinates in 4D
  //   dx, dy, dz, dw : full extents along each axis
  //   slantXW : optional shear dx/dw (so x_center(w) = x + slantXW * (w - block.w))
  function getBlockXWPolygon(b) {
    const hx = b.dx * 0.5;
    const hw = b.dw * 0.5;
    const sl = b.slantXW || 0;
    const w0 = b.w - hw;
    const w1 = b.w + hw;
    const cx0 = b.x + sl * (w0 - b.w);
    const cx1 = b.x + sl * (w1 - b.w);
    return [
      { x: cx0 - hx, w: w0 },
      { x: cx0 + hx, w: w0 },
      { x: cx1 + hx, w: w1 },
      { x: cx1 - hx, w: w1 },
    ];
  }

  // Exact intersection of a 4D block (parallelogram in X-W extruded along Y and Z)
  // with hyperplane H(ox, ow, theta) shifted by normalOffset along normal n.
  // Returns null if no intersection, or { u0, u1, y0, y1, z0, z1, thickness }.
  function sliceBlock(b, ox, ow, theta, normalOffset = 0) {
    const c = Math.cos(theta);
    const s = Math.sin(theta);
    // Shifted origin along normal n = (-s, c)
    const sox = ox - normalOffset * s;
    const sow = ow + normalOffset * c;

    const hx = b.dx * 0.5;
    const hw = b.dw * 0.5;
    const sl = b.slantXW || 0;

    // The 4 half-space constraints in (x, w):
    // 1)  w <= b.w + hw
    // 2) -w <= -(b.w - hw)
    // 3)  (x - sl * w) <= (b.x - sl * b.w) + hx
    // 4) -(x - sl * w) <= -(b.x - sl * b.w) + hx
    const cX = b.x - sl * b.w;
    const constraints = [
      { a: 0, b: 1, rhs: b.w + hw },
      { a: 0, b: -1, rhs: -(b.w - hw) },
      { a: 1, b: -sl, rhs: cX + hx },
      { a: -1, b: sl, rhs: -cX + hx },
    ];

    let uMin = -Infinity;
    let uMax = Infinity;

    for (let i = 0; i < constraints.length; i++) {
      const { a, b: bw, rhs } = constraints[i];
      // a*(sox + u*c) + bw*(sow + u*s) <= rhs
      // (a*c + bw*s)*u <= rhs - (a*sox + bw*sow)
      const coeff = a * c + bw * s;
      const rem = rhs - (a * sox + bw * sow);

      if (Math.abs(coeff) < EPS) {
        if (rem < -EPS) return null;
      } else if (coeff > 0) {
        const bound = rem / coeff;
        if (bound < uMax) uMax = bound;
      } else {
        const bound = rem / coeff;
        if (bound > uMin) uMin = bound;
      }
      if (uMin > uMax - 1e-5) return null;
    }

    if (!isFinite(uMin) || !isFinite(uMax) || uMax - uMin < 1e-4) return null;

    return {
      u0: uMin,
      u1: uMax,
      y0: b.y - b.dy * 0.5,
      y1: b.y + b.dy * 0.5,
      z0: b.z - b.dz * 0.5,
      z1: b.z + b.dz * 0.5,
    };
  }

  // Test if a 3D AABB (center u,y, bottom z, half-width r, height h) overlaps a slice box
  function aabbOverlap(u, y, z, r, h, box, margin = 0) {
    return (
      u + r > box.u0 + margin &&
      u - r < box.u1 - margin &&
      y + r > box.y0 + margin &&
      y - r < box.y1 - margin &&
      z + h > box.z0 + margin &&
      z < box.z1 - margin
    );
  }

  // Check if a player at 4D position (px, py, pz, pw) would collide with any solid block
  // under a candidate hyperplane (ox, ow, theta).
  // Returns list of colliding blocks (empty if clear).
  function checkHyperplaneCollision(blocks, player, ox, ow, theta) {
    const pSlice = world4DToSlice(player.x, player.y, player.z, player.w, ox, ow, theta);
    const hits = [];
    for (let i = 0; i < blocks.length; i++) {
      const b = blocks[i];
      if (!isBlockSolid(b)) continue;
      const sb = sliceBlock(b, ox, ow, theta, 0);
      if (!sb) continue;
      if (aabbOverlap(pSlice.u, pSlice.y, pSlice.z, player.r - 0.02, player.h - 0.04, sb)) {
        hits.push(b);
      }
    }
    return hits;
  }

  function isBlockSolid(b) {
    if (b.removed || b.unlocked) return false;
    if (b.type === 'goal' || b.type === 'key' || b.type === 'switch') return false;
    if (b.type === 'bridge' && !b.active) return false;
    return true;
  }

  // Compute the highest solid surface Z directly below a footprint (u, y, r) at or below maxZ
  function getFloorBelow(slicedSolids, u, y, r, maxZ) {
    let bestZ = -Infinity;
    for (let i = 0; i < slicedSolids.length; i++) {
      const sb = slicedSolids[i].box;
      if (u + r > sb.u0 + 0.01 && u - r < sb.u1 - 0.01 && y + r > sb.y0 + 0.01 && y - r < sb.y1 - 0.01) {
        if (sb.z1 <= maxZ + 0.05 && sb.z1 > bestZ) {
          bestZ = sb.z1;
        }
      }
    }
    return bestZ;
  }

  // Get active universe rules for a given w value and level config
  function getUniverseInfo(w, level) {
    const wStates = Math.max(2, Math.round(level.wStates || 5));
    const idx = Math.round(w);
    const parity = ((idx % 2) + 2) % 2 === 0 ? 'even' : 'odd';
    const rules = level.universeRules || {};
    const noJumpStates = rules.noJumpStates || [];
    const noJumpParity = rules.noJumpParity || null; // 'odd' | 'even' | null
    const gravityMap = rules.gravityByState || {};

    let canJump = true;
    if (noJumpStates.includes(idx)) canJump = false;
    if (noJumpParity && noJumpParity === parity) canJump = false;

    const gravityScale = gravityMap[idx] !== undefined ? gravityMap[idx] : 1.0;

    return {
      index: idx,
      wStates,
      parity,
      isEven: parity === 'even',
      canJump,
      gravityScale,
    };
  }

  // Check if a key of keyParity ('any' | 'even' | 'odd') works in the current universe
  function isKeyActiveInUniverse(keyParity, universeInfo) {
    if (!keyParity || keyParity === 'any') return true;
    return keyParity === universeInfo.parity;
  }

  global.Math4D = {
    EPS,
    clamp,
    lerp,
    world4DToSlice,
    sliceToWorld4D,
    getBlockXWPolygon,
    sliceBlock,
    aabbOverlap,
    checkHyperplaneCollision,
    isBlockSolid,
    getFloorBelow,
    getUniverseInfo,
    isKeyActiveInUniverse,
  };
})(window);
