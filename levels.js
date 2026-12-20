// 5 Sandbox Stages exploring 4D W-Shift, Miegakure Rotation, Slanted Prisms,
// Discrete N-Universe Rules (No-Jump / Even & Odd Keys), and 4D Crates.

(function (global) {
  'use strict';

  const LEVELS = [
    {
      id: 'stage-1',
      name: '1. Backyard — The Impossible Fence',
      theme: 'backyard',
      subtitle: 'Sunny Backyard: Shift W (or tap Rotate X↔W) to sneak around the 4D yard fences and grab the pizza slice!',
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
      name: '2. Sunny Beach — 4D Pier Staircase',
      theme: 'beach',
      subtitle: 'Sunny Beach: Climb the golden dock ladders and shift W while perched on 4D pier pilings to reach the beach pizza!',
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
      name: '3. Dog Park — Sliding Agility Bridge',
      theme: 'dogpark',
      subtitle: 'Breezy Dog Park: Pull the W-lever to glide the slanted 4D agility plank across the gap — hop the hurdle on the way!',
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
      name: '4. City Street — Even & Odd Universes',
      theme: 'street',
      subtitle: 'Neighborhood Street (n=4): Odd universes lock jumping! Hop onto the curb in #0, snag the Even Key in #1, unlock in #0/#2!',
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
      name: '5. Pizzeria Alley — Hyper-Crate Delivery',
      theme: 'pizzeria',
      subtitle: 'Pizzeria Courtyard (n=5): Push the 4D delivery crate in #1 onto the #2 cyan ghost switch to power the #3 bridge; use Odd Key in #3!',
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
    {
      id: 'stage-6',
      name: '6. Sunset Rooftops — 90° 4D Corridor',
      theme: 'rooftops',
      subtitle: 'Sunset Rooftops: Walk to the corner, tap Rotate X↔W, trot down the W-rooftop to grab the gold key, then rotate back for pizza!',
      wMode: 'continuous',
      wMin: 0,
      wMax: 4.6,
      wStates: 5,
      spawn: { x: -4.0, y: 0, z: 0.5, w: 0.4 },
      universeRules: {},
      blocks: [
        // Leg 1: runs along X at w = 0.4
        { id: 'leg-x1', type: 'solid', x: -2.0, y: 0, z: 0, w: 0.4, dx: 5.4, dy: 2.6, dz: 1.0, dw: 1.4, color: '#334155' },
        // Leg 2: runs along W at x = 0.0 (visible as a full bridge when rotated 90°!)
        { id: 'leg-w', type: 'solid', x: 0.0, y: 0, z: 0, w: 2.2, dx: 1.8, dy: 2.6, dz: 1.0, dw: 4.4, color: '#7c3aed' },
        // Hurdle halfway along the W corridor
        { id: 'w-hurdle', type: 'solid', x: 0.0, y: 0, z: 0.9, w: 2.2, dx: 1.8, dy: 2.6, dz: 0.8, dw: 0.55, color: '#f43f5e' },
        // Key floating above the W-hurdle
        { id: 'corridor-key', type: 'key', keyParity: 'any', label: 'Gold Key', x: 0.0, y: 0, z: 1.9, w: 2.2, dx: 0.8, dy: 0.8, dz: 0.8, dw: 0.8 },
        // Leg 3: runs along X at w = 4.0
        { id: 'leg-x2', type: 'solid', x: 2.2, y: 0, z: 0, w: 4.0, dx: 6.0, dy: 2.6, dz: 1.0, dw: 1.4, color: '#0f766e' },
        // Gold Door guarding the exit
        { id: 'gold-door', type: 'door', keyParity: 'any', x: 2.8, y: 0, z: 1.6, w: 4.0, dx: 0.55, dy: 2.6, dz: 2.2, dw: 1.4 },
        // Goal at the end of Leg 3
        { id: 'goal', type: 'goal', x: 4.4, y: 0, z: 0.9, w: 4.0, dx: 1.1, dy: 1.1, dz: 0.8, dw: 1.0 },
      ],
    },
    {
      id: 'stage-7',
      name: '7. Carnival Boardwalk — Twin Elevators',
      theme: 'boardwalk',
      subtitle: 'Carnival Pier: Ride the purple raft to the center (W=2), hop up onto cyan, then reverse W back to 0 to dock at the pizza stand!',
      wMode: 'continuous',
      wMin: 0,
      wMax: 4.0,
      wStates: 5,
      spawn: { x: -4.6, y: -1.1, z: 0.5, w: 0.2 },
      universeRules: {},
      blocks: [
        // Left start island (low, z_top = 0.5)
        { id: 'left-pad', type: 'solid', x: -4.6, y: -1.0, z: 0, w: 2.0, dx: 2.6, dy: 3.4, dz: 1.0, dw: 4.8, color: '#334155' },
        // Prism A (+slantXW): moves Left -> Right as W goes 0 -> 4 (front lane, z_top = 0.5)
        { id: 'prism-a', type: 'solid', x: 0.0, y: -1.3, z: 0.2, w: 2.0, dx: 2.5, dy: 2.2, dz: 0.6, dw: 4.4, slantXW: 1.4, color: '#8b5cf6' },
        // Prism B (-slantXW): moves Right -> Left as W goes 0 -> 4 (back lane, higher z_top = 1.65)
        { id: 'prism-b', type: 'solid', x: 0.0, y: 1.3, z: 1.35, w: 2.0, dx: 2.5, dy: 2.2, dz: 0.6, dw: 4.4, slantXW: -1.4, color: '#06b6d4' },
        // Right goal island (high, z_top = 1.65, docks with Prism B near W = 0!)
        { id: 'right-pad', type: 'solid', x: 4.6, y: 1.0, z: 1.15, w: 0.5, dx: 2.6, dy: 3.6, dz: 1.0, dw: 2.0, color: '#334155' },
        { id: 'goal', type: 'goal', x: 4.8, y: 1.0, z: 2.05, w: 0.2, dx: 1.1, dy: 1.1, dz: 0.8, dw: 1.0 },
      ],
    },
    {
      id: 'stage-8',
      name: '8. Starry Observatory — Gravity Worlds',
      theme: 'moonpark',
      subtitle: 'Starry Night (n=4): #1 is Low-G Moon Jump, #2 is Heavy-G, #3 locks jump! Moon-jump in #1, cross #2, get Even Key in #3, unlock in #2!',
      wMode: 'discrete',
      wMin: 0,
      wMax: 3,
      wStates: 4,
      spawn: { x: -4.2, y: 0, z: 0.5, w: 0 },
      universeRules: {
        noJumpStates: [3],
        gravityByState: { 1: 0.42, 2: 2.2 },
      },
      blocks: [
        // Ground floor across all 4 universes
        { id: 'floor', type: 'solid', x: -1.5, y: 0, z: 0, w: 1.5, dx: 8.6, dy: 5.6, dz: 1.0, dw: 4.2, color: '#334155' },
        // High anchor pad (z_top = 2.6 -> only reachable via #1 Low-G moon jump!) exists in #1 & #2
        { id: 'sky-anchor', type: 'solid', x: -1.5, y: 0, z: 2.35, w: 1.5, dx: 2.4, dy: 2.8, dz: 0.5, dw: 1.8, color: '#a855f7' },
        // Heavy-G bridge ONLY in Universe #2 connecting to the far sky platform
        { id: 'heavy-bridge', type: 'solid', x: 1.1, y: 0, z: 2.35, w: 2.0, dx: 3.0, dy: 2.2, dz: 0.5, dw: 0.8, color: '#0ea5e9' },
        // Far sky platform exists in #2 & #3
        { id: 'far-sky', type: 'solid', x: 4.0, y: 0, z: 2.35, w: 2.5, dx: 3.2, dy: 4.4, dz: 0.5, dw: 1.8, color: '#475569' },
        // Even Key sits in Universe #3 on the far sky platform
        { id: 'even-key-8', type: 'key', keyParity: 'even', label: 'Even Key', x: 3.0, y: 1.5, z: 3.1, w: 3.0, dx: 0.8, dy: 0.8, dz: 0.8, dw: 0.7 },
        // Even Door splits the far sky platform in #2 & #3 (shift to #2 to unlock!)
        { id: 'even-door-8', type: 'door', keyParity: 'even', x: 3.9, y: 0, z: 3.6, w: 2.5, dx: 0.55, dy: 4.4, dz: 2.0, dw: 1.8 },
        // Goal in Universe #3 behind the door
        { id: 'goal', type: 'goal', x: 4.9, y: 0, z: 3.0, w: 3.0, dx: 1.1, dy: 1.1, dz: 0.8, dw: 0.8 },
      ],
    },
    {
      id: 'stage-9',
      name: '9. Autumn Garden — Double Crate Relay',
      theme: 'garden',
      subtitle: 'Autumn Garden (n=4): Push Crate A (#0) onto the #1 switch and Crate B (#1) onto the #2 switch to open both gates to the pizza!',
      wMode: 'discrete',
      wMin: 0,
      wMax: 3,
      wStates: 4,
      spawn: { x: -4.4, y: 0, z: 0.5, w: 0 },
      universeRules: {},
      blocks: [
        // Arena floor across all 4 universes
        { id: 'floor', type: 'solid', x: 0, y: 0, z: 0, w: 1.5, dx: 11.4, dy: 6.6, dz: 1.0, dw: 4.2, color: '#334155' },
        // Crate A spans #0 and #1 (push in #0 onto Switch A in #1!)
        { id: 'crate-a', type: 'crate', x: -2.8, y: 1.5, z: 1.0, w: 0.5, dx: 1.05, dy: 1.05, dz: 1.0, dw: 1.8, color: '#f59e0b' },
        // Wall blocking Crate A in #1 only
        { id: 'wall-a1', type: 'solid', x: -1.4, y: 1.6, z: 1.4, w: 1.0, dx: 0.5, dy: 2.8, dz: 1.8, dw: 0.7, color: '#6366f1' },
        // Switch A in #1
        { id: 'sw-a', type: 'switch', x: -0.2, y: 1.6, z: 0.6, w: 1.0, dx: 1.2, dy: 1.2, dz: 0.2, dw: 0.7 },
        // Crate B spans #1 and #2 (push in #1 onto Switch B in #2!)
        { id: 'crate-b', type: 'crate', x: -2.8, y: -1.5, z: 1.0, w: 1.5, dx: 1.05, dy: 1.05, dz: 1.0, dw: 1.8, color: '#fb7185' },
        // Wall blocking Crate B in #2 only
        { id: 'wall-b2', type: 'solid', x: -1.4, y: -1.6, z: 1.4, w: 2.0, dx: 0.5, dy: 2.8, dz: 1.8, dw: 0.7, color: '#ec4899' },
        // Switch B in #2
        { id: 'sw-b', type: 'switch', x: -0.2, y: -1.6, z: 0.6, w: 2.0, dx: 1.2, dy: 1.2, dz: 0.2, dw: 0.7 },
        // Dual Switch Gates guarding the right side across all universes
        { id: 'gate-a', type: 'door', switchId: 'sw-a', x: 1.8, y: 0, z: 1.6, w: 1.5, dx: 0.55, dy: 6.4, dz: 2.2, dw: 4.2 },
        { id: 'gate-b', type: 'door', switchId: 'sw-b', x: 3.1, y: 0, z: 1.6, w: 1.5, dx: 0.55, dy: 6.4, dz: 2.2, dw: 4.2 },
        // Goal in Universe #3
        { id: 'goal', type: 'goal', x: 4.6, y: 0, z: 0.9, w: 3.0, dx: 1.2, dy: 1.2, dz: 0.8, dw: 0.8 },
      ],
    },
    {
      id: 'stage-10',
      name: '10. Pizzeria Festival — 6-Universe Finale',
      theme: 'plaza',
      subtitle: 'Grand Pizza Festival (n=6): Odd = No-Jump, #2 = Low-G! Grab Odd Key (#0) & Even Key (tower in #1), moon-jump in #2, unlock #3 & #4 to #5!',
      wMode: 'discrete',
      wMin: 0,
      wMax: 5,
      wStates: 6,
      spawn: { x: -4.6, y: 0, z: 0.5, w: 0 },
      universeRules: {
        noJumpParity: 'odd',
        gravityByState: { 2: 0.45 },
      },
      blocks: [
        // Left starting deck (all 6 universes)
        { id: 'left-deck', type: 'solid', x: -3.1, y: 0, z: 0, w: 2.5, dx: 5.4, dy: 5.8, dz: 1.0, dw: 6.2, color: '#334155' },
        // Odd Key in Universe #0
        { id: 'odd-key-10', type: 'key', keyParity: 'odd', label: 'Odd Key', x: -4.6, y: 1.8, z: 1.0, w: 0.0, dx: 0.8, dy: 0.8, dz: 0.8, dw: 0.7 },
        // Climbable golden pillar spanning #0, #1, #2 (climb in #0, shift to #1 to grab Even Key!)
        { id: 'pillar-10', type: 'solid', climbable: true, x: -2.0, y: -1.4, z: 1.35, w: 1.0, dx: 1.6, dy: 1.6, dz: 1.7, dw: 2.8, color: '#475569' },
        // Even Key on top of the pillar in Universe #1
        { id: 'even-key-10', type: 'key', keyParity: 'even', label: 'Even Key', x: -2.0, y: -1.4, z: 2.7, w: 1.0, dx: 0.8, dy: 0.8, dz: 0.8, dw: 0.7 },
        // Mid sky landing pad (z_top = 2.3) in #2, #3, #4 (reach via #2 Low-G Moon Jump!)
        { id: 'mid-sky', type: 'solid', x: 1.3, y: 0, z: 2.05, w: 3.0, dx: 2.2, dy: 4.4, dz: 0.5, dw: 2.8, color: '#8b5cf6' },
        // Right sky deck (z_top = 2.3) in #2..#5
        { id: 'right-sky', type: 'solid', x: 4.3, y: 0, z: 2.05, w: 3.5, dx: 3.8, dy: 4.6, dz: 0.5, dw: 3.8, color: '#334155' },
        // Odd Door (unlock in #3!)
        { id: 'odd-door-10', type: 'door', keyParity: 'odd', x: 2.9, y: 0, z: 3.4, w: 3.5, dx: 0.5, dy: 4.6, dz: 2.2, dw: 3.8 },
        // Even Door (unlock in #4!)
        { id: 'even-door-10', type: 'door', keyParity: 'even', x: 4.3, y: 0, z: 3.4, w: 3.5, dx: 0.5, dy: 4.6, dz: 2.2, dw: 3.8 },
        // Finale Goal in Universe #5!
        { id: 'goal', type: 'goal', x: 5.5, y: 0, z: 2.7, w: 5.0, dx: 1.1, dy: 1.1, dz: 0.8, dw: 0.8 },
      ],
    },
  ];

  global.LEVELS_4D = LEVELS;
})(window);
