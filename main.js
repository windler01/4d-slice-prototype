// Main 4D Puzzle Prototype Controller
// Handles input, 4D hyperplane shifting & Miegakure rotation, free-movement 3D physics,
// discrete N-universe rules, pushable 4D crates, keys/doors, live tweaker HUD, and JSON editor.

(function () {
  'use strict';

  // ---- DOM Elements ----
  const backdropCanvas = document.getElementById('backdrop2d');
  const glCanvas = document.getElementById('viewport3d');
  const mapWX = document.getElementById('mapWX');
  const mapWY = document.getElementById('mapWY');
  const mapWZ = document.getElementById('mapWZ');

  const stageSelect = document.getElementById('stageSelect');
  const stageDesc = document.getElementById('stageDesc');
  const hudCoords = document.getElementById('hudCoords');
  const hudUniverseBadge = document.getElementById('hudUniverseBadge');
  const hudRuleBadge = document.getElementById('hudRuleBadge');
  const hudModeBadge = document.getElementById('hudModeBadge');
  const hudInventory = document.getElementById('hudInventory');
  const toastEl = document.getElementById('toast');
  const winBanner = document.getElementById('winBanner');
  const winNextBtn = document.getElementById('winNextBtn');

  // W-Lever controls
  const wSlider = document.getElementById('wSlider');
  const wValueLabel = document.getElementById('wValueLabel');
  const universePills = document.getElementById('universePills');
  const btnWMinus = document.getElementById('btnWMinus');
  const btnWPlus = document.getElementById('btnWPlus');
  const btnRotate4D = document.getElementById('btnRotate4D');
  const btnReset = document.getElementById('btnReset');

  // Tweaker controls
  const optTheme = document.getElementById('optTheme');
  const optWMode = document.getElementById('optWMode');
  const optWStates = document.getElementById('optWStates');
  const optNoJumpParity = document.getElementById('optNoJumpParity');
  const optGhostOpacity = document.getElementById('optGhostOpacity');
  const optGhostDelta = document.getElementById('optGhostDelta');
  const optJumpVel = document.getElementById('optJumpVel');
  const optGravity = document.getElementById('optGravity');
  const optColorByW = document.getElementById('optColorByW');
  const optOrtho = document.getElementById('optOrtho');
  const optTouchUI = document.getElementById('optTouchUI');

  // Touch controls
  const touchControls = document.getElementById('touchControls');
  const touchStick = document.getElementById('touchStick');
  const touchKnob = document.getElementById('touchKnob');
  const btnTouchJump = document.getElementById('btnTouchJump');
  const btnZoomIn = document.getElementById('btnZoomIn');
  const btnZoomOut = document.getElementById('btnZoomOut');

  // Live JSON editor
  const jsonEditor = document.getElementById('jsonEditor');
  const btnApplyJson = document.getElementById('btnApplyJson');
  const btnAddBlock = document.getElementById('btnAddBlock');
  const jsonError = document.getElementById('jsonError');

  // ---- Core Engines ----
  const backdrop = new PixelArt.BackdropRenderer(backdropCanvas);
  const renderer = new Renderer3D(glCanvas);
  const minimaps = new MiniMaps({ wx: mapWX, wy: mapWY, wz: mapWZ }, (wVal) => {
    requestWTarget(wVal);
  });

  // ---- State ----
  const settings = {
    wMode: 'continuous', // 'continuous' | 'discrete'
    ghostOpacity: 0.22,
    ghostDelta: 1.0,
    jumpVel: 7.4,
    gravity: 19.0,
    moveSpeed: 5.2,
    wShiftSpeed: 2.4,
    colorByW: false,
  };

  let currentLevelIdx = 0;
  let currentLevel = null;
  let blocks = [];
  let won = false;

  // Player 4D state
  const player = {
    x: 0, y: 0, z: 0.5, w: 0,
    vu: 0, vy: 0, vz: 0,
    r: 0.30,
    h: 1.12,
    grounded: false,
    coyoteTimer: 0,
    jumpBufTimer: 0,
    facing: 0,
    keys: [], // array of { id, keyParity, label }
  };

  // Hyperplane state (ox, ow, theta)
  const plane = {
    ox: 0,
    ow: 0,
    theta: 0,
    targetTheta: 0,
    rotated: false, // false = 0 deg (X-Y-Z slice), true = 90 deg (W-Y-Z slice)
    targetW: 0,     // used for smooth discrete transitions
    animatingW: false,
  };

  let blockedIds = [];
  let blockedFlash = 0;
  let toastTimer = 0;
  let simTime = 0;

  // Input state
  const keysDown = new Set();
  const touchInput = {
    right: 0,
    fwd: 0,
    jumpHeld: false,
    wHoldDir: 0,
    stickPointerId: null,
  };

  function showToast(msg, tone = 'info') {
    toastEl.textContent = msg;
    toastEl.dataset.tone = tone;
    toastEl.classList.add('visible');
    toastTimer = 2.4;
  }

  function cloneLevel(lvl) {
    return JSON.parse(JSON.stringify(lvl));
  }

  function loadLevelData(lvlObj, preserveEditor = false) {
    currentLevel = cloneLevel(lvlObj);
    blocks = (currentLevel.blocks || []).map((b, i) => ({
      id: b.id || 'blk-' + i,
      type: b.type || 'solid',
      x: b.x || 0,
      y: b.y || 0,
      z: b.z || 0,
      w: b.w || 0,
      dx: b.dx || 1,
      dy: b.dy || 1,
      dz: b.dz || 1,
      dw: b.dw || 1,
      slantXW: b.slantXW || 0,
      climbable: !!b.climbable,
      color: b.color || '#64748b',
      keyParity: b.keyParity || 'any',
      label: b.label || '',
      switchId: b.switchId || null,
      removed: false,
      unlocked: false,
      pressed: false,
      active: b.type === 'bridge' ? false : true,
    }));

    // Sync settings from level defaults
    currentLevel.theme = currentLevel.theme || 'backyard';
    if (optTheme) optTheme.value = currentLevel.theme;
    settings.wMode = currentLevel.wMode || 'continuous';
    optWMode.value = settings.wMode;
    optWStates.value = String(currentLevel.wStates || 4);
    const rules = currentLevel.universeRules || {};
    optNoJumpParity.value = rules.noJumpParity || 'none';

    const sp = currentLevel.spawn || { x: 0, y: 0, z: 0.5, w: 0 };
    player.x = sp.x;
    player.y = sp.y;
    player.z = sp.z;
    player.w = sp.w;
    player.vu = player.vy = player.vz = 0;
    player.grounded = false;
    player.keys = [];

    plane.ox = 0;
    plane.ow = sp.w;
    plane.theta = 0;
    plane.targetTheta = 0;
    plane.rotated = false;
    plane.targetW = sp.w;
    plane.animatingW = false;

    won = false;
    winBanner.classList.remove('visible');
    blockedIds = [];
    blockedFlash = 0;

    stageDesc.textContent = currentLevel.subtitle || '';
    syncWControlsUI();
    if (!preserveEditor) {
      jsonEditor.value = JSON.stringify(currentLevel, null, 2);
      jsonError.textContent = '';
    }
    updateInventoryUI();
  }

  function loadStage(idx) {
    currentLevelIdx = ((idx % LEVELS_4D.length) + LEVELS_4D.length) % LEVELS_4D.length;
    stageSelect.value = String(currentLevelIdx);
    loadLevelData(LEVELS_4D[currentLevelIdx]);
  }

  function getWBounds() {
    if (settings.wMode === 'discrete') {
      const n = Math.max(2, Math.round(currentLevel.wStates || 4));
      return { min: 0, max: n - 1, n };
    }
    const min = currentLevel.wMin !== undefined ? currentLevel.wMin : -1;
    const max = currentLevel.wMax !== undefined ? currentLevel.wMax : 4;
    return { min, max, n: Math.max(2, Math.round(currentLevel.wStates || 5)) };
  }

  function syncWControlsUI() {
    const wb = getWBounds();
    wSlider.min = String(wb.min);
    wSlider.max = String(wb.max);
    wSlider.step = settings.wMode === 'discrete' ? '1' : '0.02';
    wSlider.value = String(Math4D.clamp(player.w, wb.min, wb.max));

    // Build discrete universe pills
    universePills.innerHTML = '';
    if (settings.wMode === 'discrete') {
      universePills.style.display = 'flex';
      const rules = currentLevel.universeRules || {};
      for (let i = 0; i < wb.n; i++) {
        const btn = document.createElement('button');
        const parity = i % 2 === 0 ? 'even' : 'odd';
        const noJump =
          (rules.noJumpStates && rules.noJumpStates.includes(i)) ||
          rules.noJumpParity === parity;
        btn.className = `u-pill ${parity}${noJump ? ' no-jump' : ''}`;
        btn.dataset.w = String(i);
        btn.textContent = `#${i}`;
        btn.title = `Universe #${i} (${parity.toUpperCase()}${noJump ? ', Jump Locked' : ''})`;
        btn.addEventListener('click', () => requestDiscreteW(i));
        universePills.appendChild(btn);
      }
    } else {
      universePills.style.display = 'none';
    }
  }

  function updateInventoryUI() {
    const uInfo = Math4D.getUniverseInfo(player.w, currentLevel);
    if (player.keys.length === 0) {
      hudInventory.innerHTML = '<span class="inv-empty">Keys: none</span>';
      return;
    }
    hudInventory.innerHTML = player.keys
      .map((k) => {
        const active = Math4D.isKeyActiveInUniverse(k.keyParity, uInfo);
        const cls = `key-chip ${k.keyParity} ${active ? 'active' : 'dormant'}`;
        return `<span class="${cls}" title="${active ? 'Active in this universe' : 'Dormant in this universe'}">🔑 ${k.label || k.keyParity + ' Key'} ${active ? '✓' : '✕'}</span>`;
      })
      .join('');
  }

  // ---- 4D Shift & Miegakure Rotation ----

  function findStandingSlant() {
    if (!player.grounded) return 0;
    const pS = Math4D.world4DToSlice(player.x, player.y, player.z, player.w, plane.ox, plane.ow, plane.theta);
    for (const b of blocks) {
      if (!b.slantXW || !Math4D.isBlockSolid(b)) continue;
      const sb = Math4D.sliceBlock(b, plane.ox, plane.ow, plane.theta, 0);
      if (!sb) continue;
      if (
        pS.u + player.r > sb.u0 && pS.u - player.r < sb.u1 &&
        pS.y + player.r > sb.y0 && pS.y - player.r < sb.y1 &&
        Math.abs(player.z - sb.z1) < 0.16
      ) {
        return b.slantXW;
      }
    }
    return 0;
  }

  function tryShiftWTo(newW, silent = false) {
    const wb = getWBounds();
    const clampedW = Math4D.clamp(newW, wb.min, wb.max);
    if (Math.abs(clampedW - player.w) < 1e-5) return true;

    // If rotated (theta ~ pi/2), shifting along hyperplane normal moves X instead,
    // so only allow direct W-lever when near theta = 0.
    if (plane.rotated || Math.abs(plane.theta) > 0.05) {
      if (!silent) showToast('Press R to exit X↔W Rotation before using the W-Lever.', 'warn');
      return false;
    }

    const slant = findStandingSlant();
    const candX = player.x + slant * (clampedW - player.w);
    const candidatePlayer = { ...player, x: candX, w: clampedW };
    const hits = Math4D.checkHyperplaneCollision(blocks, candidatePlayer, plane.ox, clampedW, plane.theta);
    if (hits.length > 0) {
      blockedIds = hits;
      blockedFlash = 1.0;
      if (!silent) showToast('Blocked by solid 4D geometry in that W slice!', 'warn');
      return false;
    }

    player.x = candX;
    player.w = clampedW;
    plane.ow = clampedW;
    return true;
  }

  function requestDiscreteW(targetIndex) {
    const wb = getWBounds();
    const idx = Math4D.clamp(Math.round(targetIndex), 0, wb.n - 1);
    if (plane.rotated || Math.abs(plane.theta) > 0.05) {
      showToast('Press R to return to standard slice before switching universes.', 'warn');
      return;
    }
    const candidatePlayer = { ...player, w: idx };
    const hits = Math4D.checkHyperplaneCollision(blocks, candidatePlayer, plane.ox, idx, 0);
    if (hits.length > 0) {
      blockedIds = hits;
      blockedFlash = 1.0;
      showToast(`Cannot shift to Universe #${idx}: solid obstacle occupies your spot!`, 'warn');
      return;
    }
    plane.targetW = idx;
    plane.animatingW = true;
  }

  function requestWTarget(wVal) {
    if (settings.wMode === 'discrete') {
      requestDiscreteW(Math.round(wVal));
    } else {
      // Smooth continuous scrub with fine collision stepping
      const steps = Math.max(1, Math.ceil(Math.abs(wVal - player.w) / 0.08));
      const startW = player.w;
      for (let i = 1; i <= steps; i++) {
        const nextW = Math4D.lerp(startW, wVal, i / steps);
        if (!tryShiftWTo(nextW, i > 1)) break;
      }
    }
  }

  function toggleMiegakureRotation() {
    const nextRot = !plane.rotated;
    const nextTheta = nextRot ? Math.PI * 0.5 : 0;

    // Pivot right at the player's current 4D (x, w) position!
    let targetW = player.w;
    if (!nextRot && settings.wMode === 'discrete') {
      const wb = getWBounds();
      targetW = Math4D.clamp(Math.round(player.w), 0, wb.n - 1);
    }

    const candPlayer = { ...player, w: targetW };
    const hits = Math4D.checkHyperplaneCollision(blocks, candPlayer, player.x, targetW, nextTheta);
    if (hits.length > 0) {
      blockedIds = hits;
      blockedFlash = 1.0;
      showToast('Cannot rotate 4D slice here: solid block intersects rotated slice!', 'warn');
      return;
    }

    // Set hyperplane pivot to player's 4D point so player stays fixed at u = 0 during rotation!
    const oldSliceU = Math4D.world4DToSlice(player.x, player.y, player.z, player.w, plane.ox, plane.ow, plane.theta).u;
    plane.ox = player.x;
    plane.ow = targetW;
    player.w = targetW;
    // Keep camera target locked to the player across the coordinate-origin re-centering
    renderer.camera.target[0] += (0 - oldSliceU);
    plane.rotated = nextRot;
    plane.targetTheta = nextTheta;
    plane.animatingW = false;
    showToast(
      nextRot
        ? 'Miegakure Rotation ON (90°): A/D now walks along the W axis!'
        : 'Standard Slice (0°): A/D walks along the X axis.',
      'info'
    );
  }

  // ---- Input Bindings ----
  window.addEventListener('keydown', (e) => {
    // Ignore hotkeys when typing in JSON editor or inputs
    const tag = document.activeElement && document.activeElement.tagName;
    if (tag === 'TEXTAREA' || tag === 'INPUT' || tag === 'SELECT') return;

    const code = e.code;
    keysDown.add(code);

    if (code === 'Space') {
      e.preventDefault();
      player.jumpBufTimer = 0.14;
    } else if (code === 'KeyR') {
      e.preventDefault();
      toggleMiegakureRotation();
    } else if (code === 'Backspace') {
      loadLevelData(currentLevel, true);
    } else if (settings.wMode === 'discrete') {
      if (code === 'KeyQ' || code === 'BracketLeft') {
        requestDiscreteW(Math.round(plane.animatingW ? plane.targetW : player.w) - 1);
      } else if (code === 'KeyE' || code === 'BracketRight') {
        requestDiscreteW(Math.round(plane.animatingW ? plane.targetW : player.w) + 1);
      } else if (code.startsWith('Digit')) {
        const d = parseInt(code.slice(5), 10);
        if (!isNaN(d)) {
          // Digit 1 -> Universe #0, or 0 -> Universe #0
          if (d === 0) requestDiscreteW(0);
          else requestDiscreteW(d - 1);
        }
      }
    }
  });

  window.addEventListener('keyup', (e) => {
    keysDown.delete(e.code);
  });

  // Mouse Orbit & Zoom on 3D Canvas
  let orbitDragging = false;
  let lastMouseX = 0;
  let lastMouseY = 0;
  glCanvas.addEventListener('contextmenu', (e) => e.preventDefault());
  glCanvas.addEventListener('pointerdown', (e) => {
    orbitDragging = true;
    lastMouseX = e.clientX;
    lastMouseY = e.clientY;
    glCanvas.setPointerCapture(e.pointerId);
  });
  glCanvas.addEventListener('pointermove', (e) => {
    if (!orbitDragging) return;
    const dx = e.clientX - lastMouseX;
    const dy = e.clientY - lastMouseY;
    lastMouseX = e.clientX;
    lastMouseY = e.clientY;
    renderer.camera.yaw -= dx * 0.008;
    renderer.camera.pitch = Math4D.clamp(renderer.camera.pitch + dy * 0.007, 0.18, 1.38);
  });
  glCanvas.addEventListener('pointerup', () => { orbitDragging = false; });
  glCanvas.addEventListener('wheel', (e) => {
    e.preventDefault();
    if (e.shiftKey) {
      // Shift + scroll zooms camera
      renderer.camera.distance = Math4D.clamp(renderer.camera.distance + e.deltaY * 0.015, 7, 34);
    } else {
      // Scroll wheel scrubs the W-lever!
      if (settings.wMode === 'discrete') {
        const dir = e.deltaY < 0 ? 1 : -1;
        requestDiscreteW(Math.round(plane.animatingW ? plane.targetW : player.w) + dir);
      } else {
        requestWTarget(player.w + (e.deltaY < 0 ? 0.16 : -0.16));
      }
    }
  }, { passive: false });

  // UI Buttons & Sliders
  stageSelect.addEventListener('change', () => loadStage(parseInt(stageSelect.value, 10)));
  btnReset.addEventListener('click', () => loadLevelData(currentLevel, true));
  btnRotate4D.addEventListener('click', () => toggleMiegakureRotation());
  winNextBtn.addEventListener('click', () => loadStage(currentLevelIdx + 1));

  btnWMinus.addEventListener('pointerdown', (e) => {
    e.preventDefault();
    if (settings.wMode === 'discrete') requestDiscreteW(Math.round(player.w) - 1);
    else touchInput.wHoldDir = -1;
  });
  btnWPlus.addEventListener('pointerdown', (e) => {
    e.preventDefault();
    if (settings.wMode === 'discrete') requestDiscreteW(Math.round(player.w) + 1);
    else touchInput.wHoldDir = 1;
  });
  const stopWHold = () => { touchInput.wHoldDir = 0; };
  btnWMinus.addEventListener('pointerup', stopWHold);
  btnWMinus.addEventListener('pointercancel', stopWHold);
  btnWMinus.addEventListener('pointerleave', stopWHold);
  btnWPlus.addEventListener('pointerup', stopWHold);
  btnWPlus.addEventListener('pointercancel', stopWHold);
  btnWPlus.addEventListener('pointerleave', stopWHold);

  wSlider.addEventListener('input', () => {
    requestWTarget(parseFloat(wSlider.value));
  });

  // Virtual Touch Joystick (iPad / Tablet)
  const updateTouchStick = (clientX, clientY) => {
    const rect = touchStick.getBoundingClientRect();
    const cx = rect.left + rect.width * 0.5;
    const cy = rect.top + rect.height * 0.5;
    const maxR = rect.width * 0.36;
    let dx = clientX - cx;
    let dy = clientY - cy;
    const dist = Math.hypot(dx, dy);
    if (dist > maxR) {
      dx = (dx / dist) * maxR;
      dy = (dy / dist) * maxR;
    }
    touchKnob.style.transform = `translate(${dx}px, ${dy}px)`;
    touchInput.right = dx / maxR;
    touchInput.fwd = -dy / maxR;
  };
  const resetTouchStick = () => {
    touchInput.stickPointerId = null;
    touchInput.right = 0;
    touchInput.fwd = 0;
    touchKnob.style.transform = 'translate(0px, 0px)';
  };
  touchStick.addEventListener('pointerdown', (e) => {
    e.preventDefault();
    e.stopPropagation();
    touchInput.stickPointerId = e.pointerId;
    touchStick.setPointerCapture(e.pointerId);
    updateTouchStick(e.clientX, e.clientY);
  });
  touchStick.addEventListener('pointermove', (e) => {
    if (e.pointerId !== touchInput.stickPointerId) return;
    e.preventDefault();
    updateTouchStick(e.clientX, e.clientY);
  });
  touchStick.addEventListener('pointerup', (e) => {
    if (e.pointerId === touchInput.stickPointerId) resetTouchStick();
  });
  touchStick.addEventListener('pointercancel', resetTouchStick);

  // Touch Jump / Climb Button
  btnTouchJump.addEventListener('pointerdown', (e) => {
    e.preventDefault();
    e.stopPropagation();
    touchInput.jumpHeld = true;
    player.jumpBufTimer = 0.14;
    btnTouchJump.classList.add('pressed');
  });
  const releaseTouchJump = () => {
    touchInput.jumpHeld = false;
    btnTouchJump.classList.remove('pressed');
  };
  btnTouchJump.addEventListener('pointerup', releaseTouchJump);
  btnTouchJump.addEventListener('pointercancel', releaseTouchJump);
  btnTouchJump.addEventListener('pointerleave', releaseTouchJump);

  // Camera Zoom Buttons
  btnZoomIn.addEventListener('click', () => {
    renderer.camera.distance = Math4D.clamp(renderer.camera.distance - 2.4, 7, 34);
  });
  btnZoomOut.addEventListener('click', () => {
    renderer.camera.distance = Math4D.clamp(renderer.camera.distance + 2.4, 7, 34);
  });

  // Toggle On-Screen Touch Pad
  optTouchUI.addEventListener('change', () => {
    touchControls.classList.toggle('hidden', !optTouchUI.checked);
  });

  // Tweaker bindings
  if (optTheme) {
    optTheme.addEventListener('change', () => {
      currentLevel.theme = optTheme.value;
      jsonEditor.value = JSON.stringify(currentLevel, null, 2);
    });
  }
  optWMode.addEventListener('change', () => {
    settings.wMode = optWMode.value;
    currentLevel.wMode = settings.wMode;
    if (settings.wMode === 'discrete') {
      requestDiscreteW(Math.round(player.w));
    }
    syncWControlsUI();
    jsonEditor.value = JSON.stringify(currentLevel, null, 2);
  });

  optWStates.addEventListener('change', () => {
    const n = Math4D.clamp(parseInt(optWStates.value, 10) || 4, 2, 10);
    optWStates.value = String(n);
    currentLevel.wStates = n;
    syncWControlsUI();
    jsonEditor.value = JSON.stringify(currentLevel, null, 2);
  });

  optNoJumpParity.addEventListener('change', () => {
    currentLevel.universeRules = currentLevel.universeRules || {};
    currentLevel.universeRules.noJumpParity = optNoJumpParity.value === 'none' ? null : optNoJumpParity.value;
    syncWControlsUI();
    jsonEditor.value = JSON.stringify(currentLevel, null, 2);
  });

  optGhostOpacity.addEventListener('input', () => {
    settings.ghostOpacity = parseFloat(optGhostOpacity.value);
  });
  optGhostDelta.addEventListener('input', () => {
    settings.ghostDelta = parseFloat(optGhostDelta.value);
  });
  optJumpVel.addEventListener('input', () => {
    settings.jumpVel = parseFloat(optJumpVel.value);
  });
  optGravity.addEventListener('input', () => {
    settings.gravity = parseFloat(optGravity.value);
  });
  optColorByW.addEventListener('change', () => {
    settings.colorByW = optColorByW.checked;
  });
  optOrtho.addEventListener('change', () => {
    renderer.camera.ortho = optOrtho.checked;
  });

  // JSON Editor
  btnApplyJson.addEventListener('click', () => {
    try {
      const parsed = JSON.parse(jsonEditor.value);
      jsonError.textContent = '';
      loadLevelData(parsed, true);
      showToast('Custom 4D level loaded!', 'info');
    } catch (err) {
      jsonError.textContent = 'JSON Error: ' + err.message;
    }
  });

  btnAddBlock.addEventListener('click', () => {
    try {
      const parsed = JSON.parse(jsonEditor.value);
      parsed.blocks = parsed.blocks || [];
      parsed.blocks.push({
        id: 'custom-' + (parsed.blocks.length + 1),
        type: 'solid',
        x: Number((player.x + 1.5).toFixed(1)),
        y: Number(player.y.toFixed(1)),
        z: Number((player.z + 0.3).toFixed(1)),
        w: Number(player.w.toFixed(1)),
        dx: 1.5, dy: 1.5, dz: 0.8, dw: 1.5,
        slantXW: 0,
        color: '#38bdf8',
      });
      jsonEditor.value = JSON.stringify(parsed, null, 2);
      jsonError.textContent = '';
      loadLevelData(parsed, true);
      showToast('Added new 4D block near player!', 'info');
    } catch (err) {
      jsonError.textContent = 'Fix JSON first: ' + err.message;
    }
  });

  // ---- Physics & 4D Interaction Step ----

  function updateSwitchesAndBridges() {
    // A switch is pressed if the player OR any crate overlaps its 4D hyperbox!
    // (This lets pushing a 4D crate in Universe #1 press a switch in Universe #2!)
    const activeSwitchIds = new Set();
    for (const sw of blocks) {
      if (sw.type !== 'switch' || sw.removed) continue;
      let pressed = false;

      // Check player 4D overlap
      if (
        Math.abs(player.x - sw.x) < sw.dx * 0.5 + player.r &&
        Math.abs(player.y - sw.y) < sw.dy * 0.5 + player.r &&
        player.z <= sw.z + sw.dz * 0.5 + 0.35 &&
        player.z + player.h >= sw.z - sw.dz * 0.5 &&
        Math.abs(player.w - sw.w) <= sw.dw * 0.5 + 0.25
      ) {
        pressed = true;
      }

      // Check all crates 4D overlap
      if (!pressed) {
        for (const c of blocks) {
          if (c.type !== 'crate' || c.removed) continue;
          const overlapX = Math.abs(c.x - sw.x) < (c.dx + sw.dx) * 0.48;
          const overlapY = Math.abs(c.y - sw.y) < (c.dy + sw.dy) * 0.48;
          const overlapZ = c.z - c.dz * 0.5 <= sw.z + sw.dz * 0.5 + 0.3 && c.z + c.dz * 0.5 >= sw.z - sw.dz * 0.5;
          const overlapW = Math.abs(c.w - sw.w) <= (c.dw + sw.dw) * 0.5;
          if (overlapX && overlapY && overlapZ && overlapW) {
            pressed = true;
            break;
          }
        }
      }

      if (pressed && !sw.pressed) {
        showToast('4D Switch activated! Linked bridge/gate powered.', 'success');
      }
      sw.pressed = pressed;
      if (pressed) activeSwitchIds.add(sw.id);
    }

    for (const b of blocks) {
      if (b.type === 'bridge' && b.switchId) {
        b.active = activeSwitchIds.has(b.switchId);
      }
      if (b.type === 'door' && b.switchId) {
        b.unlocked = activeSwitchIds.has(b.switchId);
      }
    }
  }

  function tryPushCrate(crateItem, du, dy, slicedSolids) {
    // Move crate in slice coordinates -> translate back to 4D delta!
    const crate = crateItem.block;
    const c = Math.cos(plane.theta);
    const s = Math.sin(plane.theta);
    const origX = crate.x, origY = crate.y, origW = crate.w;
    crate.x += du * c;
    crate.y += dy;
    crate.w += du * s;

    const newSlice = Math4D.sliceBlock(crate, plane.ox, plane.ow, plane.theta, 0);
    if (!newSlice) {
      crate.x = origX; crate.y = origY; crate.w = origW;
      return false;
    }

    // Check against all other solid blocks in the current slice (walls/obstacles)
    const cx = (newSlice.u0 + newSlice.u1) * 0.5;
    const cy = (newSlice.y0 + newSlice.y1) * 0.5;
    let hasFloor = false;
    for (const item of slicedSolids) {
      if (item.block === crate) continue;
      const b = item.box;
      // Floor support under crate center so it doesn't slide off islands into void
      if (
        cx >= b.u0 && cx <= b.u1 &&
        cy >= b.y0 && cy <= b.y1 &&
        Math.abs(newSlice.z0 - b.z1) < 0.22
      ) {
        hasFloor = true;
      }
      const overlap =
        newSlice.u1 > b.u0 + 0.02 && newSlice.u0 < b.u1 - 0.02 &&
        newSlice.y1 > b.y0 + 0.02 && newSlice.y0 < b.y1 - 0.02 &&
        newSlice.z1 > b.z0 + 0.05 && newSlice.z0 < b.z1 - 0.05;
      if (overlap) {
        crate.x = origX; crate.y = origY; crate.w = origW;
        return false;
      }
    }
    if (!hasFloor) {
      crate.x = origX; crate.y = origY; crate.w = origW;
      return false;
    }

    // Update cached slice box immediately so player resolution stays flush!
    crateItem.box = newSlice;
    return true;
  }

  function tryUnlockDoor(door, uInfo) {
    if (door.unlocked || !door.keyParity) return false;
    const keyIdx = player.keys.findIndex(
      (k) => k.keyParity === door.keyParity || door.keyParity === 'any' || k.keyParity === 'any'
    );
    if (keyIdx === -1) {
      showToast(`Locked! Requires ${door.keyParity.toUpperCase()} Key.`, 'warn');
      return false;
    }
    const key = player.keys[keyIdx];
    if (!Math4D.isKeyActiveInUniverse(key.keyParity, uInfo)) {
      showToast(
        `${key.label || key.keyParity + ' Key'} is DORMANT in ${uInfo.parity.toUpperCase()} Universe #${uInfo.index}! Shift W to an ${key.keyParity.toUpperCase()} universe.`,
        'warn'
      );
      return false;
    }
    door.unlocked = true;
    showToast(`Unlocked ${door.keyParity.toUpperCase()} Door in Universe #${uInfo.index}!`, 'success');
    return true;
  }

  function stepSimulation(dt) {
    simTime += dt;
    if (blockedFlash > 0) blockedFlash = Math.max(0, blockedFlash - dt * 2.2);
    if (toastTimer > 0) {
      toastTimer -= dt;
      if (toastTimer <= 0) toastEl.classList.remove('visible');
    }

    // 1. Animate Miegakure rotation theta
    if (Math.abs(plane.targetTheta - plane.theta) > 1e-4) {
      const rate = 6.5;
      plane.theta = Math4D.lerp(plane.theta, plane.targetTheta, 1 - Math.exp(-rate * dt));
      if (Math.abs(plane.targetTheta - plane.theta) < 0.002) {
        plane.theta = plane.targetTheta;
      }
    }

    // 2. Animate Discrete W transition OR Continuous Q/E W-shifting
    if (plane.animatingW) {
      const nextW = Math4D.lerp(player.w, plane.targetW, 1 - Math.exp(-14 * dt));
      if (Math.abs(plane.targetW - nextW) < 0.01) {
        player.w = plane.targetW;
        plane.ow = plane.targetW;
        plane.animatingW = false;
      } else {
        player.w = nextW;
        plane.ow = nextW;
      }
    } else if (settings.wMode === 'continuous' && !plane.rotated && Math.abs(plane.theta) < 0.05) {
      let dwDir = touchInput.wHoldDir;
      if (keysDown.has('KeyE') || keysDown.has('BracketRight')) dwDir += 1;
      if (keysDown.has('KeyQ') || keysDown.has('BracketLeft')) dwDir -= 1;
      dwDir = Math4D.clamp(dwDir, -1, 1);
      if (dwDir !== 0) {
        const deltaW = dwDir * settings.wShiftSpeed * dt;
        tryShiftWTo(player.w + deltaW, false);
      }
    }

    // 3. Slice all blocks into current 3D hyperplane
    updateSwitchesAndBridges();
    const slicedItems = [];
    const slicedSolids = [];
    for (const b of blocks) {
      if (b.removed) continue;
      const box = Math4D.sliceBlock(b, plane.ox, plane.ow, plane.theta, 0);
      if (!box) continue;
      const item = { block: b, box };
      slicedItems.push(item);
      if (Math4D.isBlockSolid(b)) slicedSolids.push(item);
    }

    const uInfo = Math4D.getUniverseInfo(player.w, currentLevel);

    // 4. Camera-relative horizontal movement input (Keyboard + iPad Touch Stick)
    let inRight = touchInput.right;
    let inFwd = touchInput.fwd;
    if (keysDown.has('KeyD') || keysDown.has('ArrowRight')) inRight += 1;
    if (keysDown.has('KeyA') || keysDown.has('ArrowLeft')) inRight -= 1;
    if (keysDown.has('KeyW') || keysDown.has('ArrowUp')) inFwd += 1;
    if (keysDown.has('KeyS') || keysDown.has('ArrowDown')) inFwd -= 1;

    // Project camera forward/right onto the (u, y) plane
    const yaw = renderer.camera.yaw;
    const camRightU = Math.cos(yaw);
    const camRightY = Math.sin(yaw);
    const camFwdU = -Math.sin(yaw);
    const camFwdY = Math.cos(yaw);

    let moveU = inRight * camRightU + inFwd * camFwdU;
    let moveY = inRight * camRightY + inFwd * camFwdY;
    const mag = Math.hypot(moveU, moveY);
    const speedScale = Math.min(1, mag);
    if (mag > 0.01) {
      moveU = (moveU / mag) * speedScale;
      moveY = (moveY / mag) * speedScale;
      player.facing = Math.atan2(moveY, moveU);
    }

    const targetVU = moveU * settings.moveSpeed;
    const targetVY = moveY * settings.moveSpeed;
    const accel = player.grounded ? 18 : 10;
    player.vu = Math4D.lerp(player.vu, targetVU, 1 - Math.exp(-accel * dt));
    player.vy = Math4D.lerp(player.vy, targetVY, 1 - Math.exp(-accel * dt));

    // Current player position in slice coordinates
    const pSlice = Math4D.world4DToSlice(player.x, player.y, player.z, player.w, plane.ox, plane.ow, plane.theta);
    let pu = pSlice.u;
    let py = pSlice.y;
    let pz = pSlice.z;

    // Check if player is adjacent to a climbable block
    let nearClimbable = false;
    for (const item of slicedSolids) {
      if (!item.block.climbable) continue;
      const b = item.box;
      if (
        pu + player.r + 0.14 > b.u0 && pu - player.r - 0.14 < b.u1 &&
        py + player.r + 0.14 > b.y0 && py - player.r - 0.14 < b.y1 &&
        pz + player.h > b.z0 && pz < b.z1 - 0.08
      ) {
        nearClimbable = true;
        break;
      }
    }

    // 5. Jump & Climbing in Z
    if (player.grounded) player.coyoteTimer = 0.12;
    else player.coyoteTimer = Math.max(0, player.coyoteTimer - dt);
    player.jumpBufTimer = Math.max(0, player.jumpBufTimer - dt);

    if (nearClimbable && (keysDown.has('Space') || touchInput.jumpHeld)) {
      player.vz = 4.2;
      player.grounded = false;
      player.jumpBufTimer = 0;
    } else if (player.jumpBufTimer > 0 && player.coyoteTimer > 0) {
      if (!uInfo.canJump && settings.wMode === 'discrete') {
        showToast(`Jump is LOCKED in Universe #${uInfo.index} (${uInfo.parity.toUpperCase()})!`, 'warn');
        player.jumpBufTimer = 0;
      } else {
        player.vz = settings.jumpVel;
        player.grounded = false;
        player.coyoteTimer = 0;
        player.jumpBufTimer = 0;
      }
    }

    // Gravity
    const grav = settings.gravity * (settings.wMode === 'discrete' ? uInfo.gravityScale : 1.0);
    player.vz -= grav * dt;
    player.vz = Math.max(player.vz, -22);

    // 6. Resolve U axis (with step-up, crate pushing, and door unlocking)
    const stepMax = 0.42;
    const du = player.vu * dt;
    pu += du;
    for (const item of slicedSolids) {
      let sb = item.box;
      const blk = item.block;
      if (blk.unlocked || blk.removed) continue;
      if (Math4D.aabbOverlap(pu, py, pz, player.r, player.h, sb)) {
        if (blk.type === 'door') {
          if (tryUnlockDoor(blk, uInfo)) continue;
        }
        if (blk.type === 'crate' && Math.abs(du) > 1e-4) {
          const pushed = tryPushCrate(item, du * 0.85, 0, slicedSolids);
          sb = item.box;
          if (du > 0) pu = sb.u0 - player.r - 0.001;
          else if (du < 0) pu = sb.u1 + player.r + 0.001;
          if (!pushed) player.vu = 0;
          continue;
        }
        // Try smooth step-up for low ledges
        if (sb.z1 - pz > 0 && sb.z1 - pz <= stepMax && player.vz <= 0.5) {
          pz = sb.z1;
        } else {
          if (du > 0) pu = sb.u0 - player.r;
          else if (du < 0) pu = sb.u1 + player.r;
          player.vu = 0;
        }
      }
    }

    // 7. Resolve Y axis
    const dy = player.vy * dt;
    py += dy;
    for (const item of slicedSolids) {
      let sb = item.box;
      const blk = item.block;
      if (blk.unlocked || blk.removed) continue;
      if (Math4D.aabbOverlap(pu, py, pz, player.r, player.h, sb)) {
        if (blk.type === 'door') {
          if (tryUnlockDoor(blk, uInfo)) continue;
        }
        if (blk.type === 'crate' && Math.abs(dy) > 1e-4) {
          const pushed = tryPushCrate(item, 0, dy * 0.85, slicedSolids);
          sb = item.box;
          if (dy > 0) py = sb.y0 - player.r - 0.001;
          else if (dy < 0) py = sb.y1 + player.r + 0.001;
          if (!pushed) player.vy = 0;
          continue;
        }
        if (sb.z1 - pz > 0 && sb.z1 - pz <= stepMax && player.vz <= 0.5) {
          pz = sb.z1;
        } else {
          if (dy > 0) py = sb.y0 - player.r;
          else if (dy < 0) py = sb.y1 + player.r;
          player.vy = 0;
        }
      }
    }

    // 8. Resolve Z axis
    const dz = player.vz * dt;
    pz += dz;
    player.grounded = false;
    for (const item of slicedSolids) {
      if (item.block.unlocked || item.block.removed) continue;
      const sb = item.box;
      if (Math4D.aabbOverlap(pu, py, pz, player.r - 0.01, player.h, sb)) {
        if (dz <= 0) {
          pz = sb.z1;
          player.vz = 0;
          player.grounded = true;
        } else {
          pz = sb.z0 - player.h;
          player.vz = 0;
        }
      }
    }

    // Write back 4D position from resolved slice position!
    const w4 = Math4D.sliceToWorld4D(pu, py, pz, plane.ox, plane.ow, plane.theta, 0);
    player.x = w4.x;
    player.y = w4.y;
    player.z = w4.z;
    player.w = w4.w;

    // Keep player inside level W bounds when walking along W in Miegakure rotation mode
    if (plane.rotated) {
      const wb = getWBounds();
      const clampedW = Math4D.clamp(player.w, wb.min - 0.5, wb.max + 0.5);
      if (clampedW !== player.w) {
        player.w = clampedW;
        player.vu = 0;
      }
    }

    // Respawn if fallen into the void
    if (player.z < -6) {
      showToast('Fell into the 4D void — respawning!', 'warn');
      loadLevelData(currentLevel, true);
      return;
    }

    // 9. Collectibles (Keys) & Goal
    const finalSlice = Math4D.world4DToSlice(player.x, player.y, player.z, player.w, plane.ox, plane.ow, plane.theta);
    for (const item of slicedItems) {
      const b = item.block;
      if (b.removed) continue;
      if (b.type === 'key' && Math4D.aabbOverlap(finalSlice.u, finalSlice.y, finalSlice.z, player.r + 0.15, player.h, item.box)) {
        b.removed = true;
        player.keys.push({ id: b.id, keyParity: b.keyParity, label: b.label });
        updateInventoryUI();
        showToast(
          `Picked up ${b.label || b.keyParity + ' Key'}! ${
            b.keyParity === 'even'
              ? '(Works only in EVEN universes!)'
              : b.keyParity === 'odd'
              ? '(Works only in ODD universes!)'
              : ''
          }`,
          'success'
        );
      } else if (b.type === 'goal' && !won && Math4D.aabbOverlap(finalSlice.u, finalSlice.y, finalSlice.z, player.r + 0.1, player.h, item.box)) {
        won = true;
        winBanner.classList.add('visible');
        showToast('🍕 Pizza secured! Good dog!', 'success');
      }
    }

    // 10. Compute Ghost (+W / -W) slices & Floor shadow
    const ghostPlus = [];
    const ghostMinus = [];
    if (settings.ghostOpacity > 0.01) {
      const d = settings.ghostDelta;
      for (const b of blocks) {
        if (b.removed || b.unlocked) continue;
        const bp = Math4D.sliceBlock(b, plane.ox, plane.ow, plane.theta, d);
        if (bp) ghostPlus.push({ block: b, box: bp });
        const bm = Math4D.sliceBlock(b, plane.ox, plane.ow, plane.theta, -d);
        if (bm) ghostMinus.push({ block: b, box: bm });
      }
    }

    const activeSolids = slicedSolids.filter((item) => !item.block.unlocked && !item.block.removed);
    const floorZ = Math4D.getFloorBelow(activeSolids, finalSlice.u, finalSlice.y, player.r, finalSlice.z);

    // 11. Render 3D Viewport & 3 Mini-Maps
    const renderState = {
      blocks,
      slicedItems,
      ghostPlus,
      ghostMinus,
      playerSlice: finalSlice,
      player,
      floorZ,
      ox: plane.ox,
      ow: plane.ow,
      theta: plane.theta,
      time: simTime,
      settings,
      universeInfo: uInfo,
      blockedIds,
      blockedFlash,
      level: currentLevel,
    };

    backdrop.render(currentLevel.theme || 'backyard', simTime, uInfo, settings.wMode === 'discrete');
    renderer.render(renderState);
    minimaps.render(renderState);

    // 12. Update HUD Readouts
    hudCoords.textContent = `X:${player.x.toFixed(2)}  Y:${player.y.toFixed(2)}  Z:${player.z.toFixed(2)}  W:${player.w.toFixed(2)}`;
    wValueLabel.textContent = settings.wMode === 'discrete'
      ? `W = #${uInfo.index} (${uInfo.parity.toUpperCase()})`
      : `W = ${player.w.toFixed(2)}`;
    wSlider.value = String(Math4D.clamp(player.w, parseFloat(wSlider.min), parseFloat(wSlider.max)));

    if (settings.wMode === 'discrete') {
      hudUniverseBadge.textContent = `UNIVERSE #${uInfo.index} / ${uInfo.wStates - 1} · ${uInfo.parity.toUpperCase()}`;
      hudUniverseBadge.className = `badge ${uInfo.isEven ? 'even' : 'odd'}`;
      if (!uInfo.canJump) {
        hudRuleBadge.textContent = 'JUMP: LOCKED';
        hudRuleBadge.className = 'badge danger';
      } else if (uInfo.gravityScale < 0.75) {
        hudRuleBadge.textContent = `LOW-G (${uInfo.gravityScale.toFixed(1)}× MOON JUMP)`;
        hudRuleBadge.className = 'badge rot';
      } else if (uInfo.gravityScale > 1.35) {
        hudRuleBadge.textContent = `HEAVY-G (${uInfo.gravityScale.toFixed(1)}×)`;
        hudRuleBadge.className = 'badge neutral';
      } else {
        hudRuleBadge.textContent = 'JUMP: ON';
        hudRuleBadge.className = 'badge ok';
      }
      hudRuleBadge.style.display = 'inline-flex';
      // Highlight active pill
      const pills = universePills.querySelectorAll('.u-pill');
      pills.forEach((p) => {
        p.classList.toggle('current', parseInt(p.dataset.w, 10) === uInfo.index);
      });
    } else {
      hudUniverseBadge.textContent = `CONTINUOUS W = ${player.w.toFixed(2)}`;
      hudUniverseBadge.className = 'badge neutral';
      hudRuleBadge.style.display = 'none';
    }

    const deg = Math.round((plane.theta * 180) / Math.PI);
    hudModeBadge.textContent = deg > 45 ? `MIEGAKURE ROT (${deg}° · A/D = W)` : `SLICE (${deg}° · A/D = X)`;
    hudModeBadge.className = `badge ${deg > 45 ? 'rot' : 'neutral'}`;
    btnRotate4D.classList.toggle('active', plane.rotated);

    updateInventoryUI();
  }

  // ---- Init & Loop ----
  LEVELS_4D.forEach((lvl, idx) => {
    const opt = document.createElement('option');
    opt.value = String(idx);
    opt.textContent = lvl.name;
    stageSelect.appendChild(opt);
  });

  loadStage(0);

  let lastTs = performance.now();
  function frame(ts) {
    const dt = Math.min(0.05, Math.max(0.001, (ts - lastTs) / 1000));
    lastTs = ts;
    stepSimulation(dt);
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);
})();
