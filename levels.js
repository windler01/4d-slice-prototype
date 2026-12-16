// 5 Sandbox Stages exploring 4D W-Shift, Miegakure Rotation, Slanted Prisms,
// Discrete N-Universe Rules (No-Jump / Even & Odd Keys), and 4D Crates.

(function (global) {
  'use strict';

  const LEVELS = [
    {
      id: 'stage-1',
      name: '1. The Impossible Wall',
      subtitle: 'Continuous W-Shift OR press R for Miegakure X↔W rotation to walk around sealed walls.',
      wMode: 'continuous',
      wMin: -0.5,
      wMax: 3.5,
      wStates: 4,
      spawn: { x: -3.8, y: 0, z: 0.5, w: 0 },
      universeRules: {},
      blocks: [
        // Main floor across all W
        { id: 'floor', type: 'solid', x: 0, y: 0, z: 0, w: 1.5, dx: 11, dy: 7, dz: 1.0, dw: 5.0, color: '#334155' },
        // Outer boundary rails (optional aesthetic)
        { id: 'wall-n', type: 'solid', x: 0, y: 3.5, z: 1.0, w: 1.5, dx: 11, dy: 0.4, dz: 1.0, dw: 5.0, color: '#1e293b' },
        { id: 'wall-s', type: 'solid', x: 0, y: -3.5, z: 1.0, w: 1.5, dx: 11, dy: 0.4, dz: 1.0, dw: 5.0, color: '#1e293b' },
        // Wall A: completely blocks X=0 for w in [-1, 1.3]
        { id: 'wall-a', type: 'solid', x: -0.6, y: 0, z: 2.0, w: 0.15, dx: 0.9, dy: 6.8, dz: 3.0, dw: 2.3, color: '#6366f1' },
        // Wall B: blocks X=1.8 for w in [1.9, 4.0] -> forces weaving in W!
        { id: 'wall-b', type: 'solid', x: 1.8, y: 0, z: 2.0, w: 2.95, dx: 0.9, dy: 6.8, dz: 3.0, dw: 2.1, color: '#ec4899' },
        // Goal exists only near w = 0
        { id: 'goal', type: 'goal', x: 4.0, y: 0, z: 0.9, w: 0.0, dx: 1.2, dy: 1.2, dz: 0.8, dw: 1.0 },
      ],
    },
    {
      id: 'stage-2',
      name: '2. The 4D Staircase',
      subtitle: 'Jump & climb golden Z-pillars, then shift W while standing on 4D anchor towers.',
      wMode: 'continuous',
      wMin: 0,
      wMax: 3.5,
      wStates: 4,
      spawn: { x: -4.2, y: 0, z: 0.5, w: 0.2 },
      universeRules: {},
      blocks: [
        // Start floor (w: -0.4..1.4)
        { id: 'start-pad', type: 'solid', x: -3.6, y: 0, z: 0, w: 0.5, dx: 3.2, dy: 3.6, dz: 1.0, dw: 1.8, color: '#334155' },
        // Anchor 1: climbable tower spanning w: -0.4..2.4, top at z = 2.0
        { id: 'anchor-1', type: 'solid', climbable: true, x: -1.6, y: 0, z: 1.0, w: 1.0, dx: 1.5, dy: 1.8, dz: 2.0, dw: 2.8, color: '#475569' },
        // Mid sky-bridge: only exists in w: 1.4..2.6 at z = 2.0
        { id: 'mid-bridge', type: 'solid', x: 0.7, y: 0, z: 1.75, w: 2.0, dx: 3.4, dy: 2.0, dz: 0.5, dw: 1.2, color: '#0ea5e9' },
        // Anchor 2: taller climbable pillar spanning w: 1.4..3.6, top at z = 3.4
        { id: 'anchor-2', type: 'solid', climbable: true, x: 2.9, y: 0, z: 1.7, w: 2.5, dx: 1.5, dy: 2.0, dz: 3.4, dw: 2.2, color: '#475569' },
        // High goal platform: only exists in w: 2.6..3.8 at z = 3.4
        { id: 'high-pad', type: 'solid', x: 5.0, y: 0, z: 3.15, w: 3.2, dx: 2.8, dy: 2.8, dz: 0.5, dw: 1.2, color: '#14b8a6' },
        { id: 'goal', type: 'goal', x: 5.2, y: 0, z: 3.8, w: 3.2, dx: 1.1, dy: 1.1, dz: 0.8, dw: 1.0 },
      ],
    },
    {
      id: 'stage-3',
      name: '3. Sliding Hyper-Bridge',
      subtitle: 'A static 4D prism slanted in X-W glides across the chasm as you scrub the W-lever. Watch the W vs X map!',
      wMode: 'continuous',
      wMin: 0,
      wMax: 4.0,
      wStates: 5,
      spawn: { x: -4.8, y: 0, z: 0.5, w: 0.2 },
      universeRules: {},
      blocks: [
        // Start island
        { id: 'left-island', type: 'solid', x: -4.8, y: 0, z: 0, w: 2.0, dx: 2.8, dy: 4.4, dz: 1.0, dw: 5.0, color: '#334155' },
        // Slanted 4D prism: static in 4D, moves across X as W changes!
        { id: 'hyper-raft', type: 'solid', x: 0.0, y: 0, z: 0.15, w: 2.0, dx: 2.6, dy: 2.8, dz: 0.7, dw: 4.4, slantXW: 1.75, color: '#8b5cf6' },
        // Mid-air hurdle on the raft path at w=2 to jump over while riding!
        { id: 'mid-hurdle', type: 'solid', x: 0.0, y: 0, z: 0.95, w: 2.0, dx: 0.5, dy: 2.8, dz: 0.9, dw: 0.9, color: '#f43f5e' },
        // Goal island
        { id: 'right-island', type: 'solid', x: 5.0, y: 0, z: 0, w: 2.0, dx: 2.8, dy: 4.4, dz: 1.0, dw: 5.0, color: '#334155' },
        { id: 'goal', type: 'goal', x: 5.2, y: 0, z: 0.9, w: 3.8, dx: 1.2, dy: 1.2, dz: 0.8, dw: 1.2 },
      ],
    },
    {
      id: 'stage-4',
      name: '4. Even & Odd Universes',
      subtitle: 'Discrete n=4 states (0..3). Odd universes LOCK JUMPING. Grab the Even Key in #1, then unlock the Even Door in #0 or #2!',
      wMode: 'discrete',
      wMin: 0,
      wMax: 3,
      wStates: 4,
      spawn: { x: -4.2, y: -1.0, z: 0.5, w: 0 },
      universeRules: {
        noJumpParity: 'odd',
      },
      blocks: [
        // Main floor across all 4 discrete universes (0, 1, 2, 3)
        { id: 'floor', type: 'solid', x: 0, y: 0, z: 0, w: 1.5, dx: 11.5, dy: 6.4, dz: 1.0, dw: 4.2, color: '#334155' },
        // Elevated pedestal on left: exists in #0 and #1 (jump onto it in #0, shift to #1 for key!)
        { id: 'pedestal', type: 'solid', x: -3.2, y: 1.6, z: 1.05, w: 0.5, dx: 2.2, dy: 2.0, dz: 1.1, dw: 1.8, color: '#475569' },
        // Even Key: only exists in Universe #1 (Odd!), only WORKS in Even Universes (#0, #2)!
        { id: 'even-key', type: 'key', keyParity: 'even', label: 'Even Key', x: -3.2, y: 1.6, z: 2.1, w: 1.0, dx: 0.8, dy: 0.8, dz: 0.8, dw: 0.7 },
        // Dividing walls flanking the Even Door across all universes
        { id: 'div-n', type: 'solid', x: 0.2, y: 2.1, z: 1.8, w: 1.5, dx: 0.8, dy: 2.2, dz: 2.6, dw: 4.2, color: '#1e293b' },
        { id: 'div-s', type: 'solid', x: 0.2, y: -2.1, z: 1.8, w: 1.5, dx: 0.8, dy: 2.2, dz: 2.6, dw: 4.2, color: '#1e293b' },
        // Even Door: requires Even Key AND must be unlocked on an Even universe!
        { id: 'even-door', type: 'door', keyParity: 'even', x: 0.2, y: 0, z: 1.6, w: 1.5, dx: 0.65, dy: 2.0, dz: 2.2, dw: 4.2 },
        // Low hurdle on the right side in Universe #2 (jump over it since #2 is Even!)
        { id: 'hurdle', type: 'solid', x: 2.4, y: 0, z: 0.95, w: 2.0, dx: 0.6, dy: 6.2, dz: 0.9, dw: 0.8, color: '#38bdf8' },
        // Tall blocker in #0 and #3 on right side so you must go through #2
        { id: 'right-block-0', type: 'solid', x: 2.4, y: 0, z: 2.0, w: 0.0, dx: 0.6, dy: 6.2, dz: 3.0, dw: 0.8, color: '#64748b' },
        { id: 'right-block-3', type: 'solid', x: 2.4, y: 0, z: 2.0, w: 3.0, dx: 0.6, dy: 6.2, dz: 3.0, dw: 0.8, color: '#64748b' },
        // Goal in Universe #2 (Even)
        { id: 'goal', type: 'goal', x: 4.4, y: 0, z: 0.9, w: 2.0, dx: 1.2, dy: 1.2, dz: 0.8, dw: 0.8 },
      ],
    },
    {
      id: 'stage-5',
      name: '5. Hyper-Crate & 5-State Sandbox',
      subtitle: 'Discrete n=5 (0..4). Push the 4D crate in #1 onto the #2 switch to power the #3 bridge; use the Odd Key in #3 (no-jump) to reach #4!',
      wMode: 'discrete',
      wMin: 0,
      wMax: 4,
      wStates: 5,
      spawn: { x: -4.2, y: -1.4, z: 0.5, w: 0 },
      universeRules: {
        noJumpStates: [3],
      },
      blocks: [
        // Left island (all 5 universes)
        { id: 'left-floor', type: 'solid', x: -2.0, y: 0, z: 0, w: 2.0, dx: 6.8, dy: 5.8, dz: 1.0, dw: 5.2, color: '#334155' },
        // Pushable 4D Crate: spans universes #0, #1, #2!
        { id: 'crate-1', type: 'crate', x: -2.4, y: -0.2, z: 1.0, w: 1.0, dx: 1.05, dy: 1.05, dz: 1.0, dw: 2.8, color: '#f59e0b' },
        // Obstacle blocking the crate in Universe #0 only (shift to #1 to push freely!)
        { id: 'wall-u0', type: 'solid', x: -1.0, y: 0.6, z: 1.4, w: 0.0, dx: 0.6, dy: 4.0, dz: 1.8, dw: 0.7, color: '#6366f1' },
        // Switch exists ONLY in Universe #2 — pushing crate in #1 aligns its 4D body onto it!
        { id: 'sw-bridge', type: 'switch', x: 0.2, y: 1.4, z: 0.6, w: 2.0, dx: 1.2, dy: 1.2, dz: 0.2, dw: 0.7 },
        // Odd Key located on left island in Universe #0 (active ONLY in Odd Universes #1, #3!)
        { id: 'odd-key', type: 'key', keyParity: 'odd', label: 'Odd Key', x: -4.2, y: 1.8, z: 1.0, w: 0.0, dx: 0.8, dy: 0.8, dz: 0.8, dw: 0.7 },
        // Holographic Bridge powered by sw-bridge, spans chasm in #3 and #4
        { id: 'holo-bridge', type: 'bridge', switchId: 'sw-bridge', x: 2.6, y: 0, z: 0.25, w: 3.5, dx: 2.6, dy: 2.2, dz: 0.5, dw: 1.8 },
        // Right island (all 5 universes)
        { id: 'right-floor', type: 'solid', x: 5.4, y: 0, z: 0, w: 2.0, dx: 3.2, dy: 5.2, dz: 1.0, dw: 5.2, color: '#334155' },
        // Odd Door guarding the right island in #2, #3, #4 (unlock while in #3!)
        { id: 'odd-door', type: 'door', keyParity: 'odd', x: 4.1, y: 0, z: 1.6, w: 3.0, dx: 0.6, dy: 5.0, dz: 2.2, dw: 2.8 },
        // Goal in Universe #4
        { id: 'goal', type: 'goal', x: 5.8, y: 0, z: 0.9, w: 4.0, dx: 1.2, dy: 1.2, dz: 0.8, dw: 0.8 },
      ],
    },
  ];

  global.LEVELS_4D = LEVELS;
})(window);
