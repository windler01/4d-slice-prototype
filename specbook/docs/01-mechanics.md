# 01 · 4D Mechanics Specification

## Current Prototype Baseline (Implemented)
- **Free 3D Movement:** Smooth `(x, y)` movement with `z` jumping, ledge step-up, and climbable pillars.
- **Dual 4D Modes:**
  - **Linear W-Shift:** Scrubbing `w` continuously or stepping through `n` discrete universes (`#0 .. #(n-1)`).
  - **Miegakure Rotation (`R`):** Smooth 90° rotation in the `(x, w)` plane pivoting around the player.
- **Universe Rules (Discrete `n` Mode):**
  - Jump-locked universes (by parity or specific `w` index).
  - Per-universe gravity multipliers (`Low-G Moon Jump`, `Heavy-G`).
  - Parity-locked keys & doors (`Even Key` works only on even `w`; `Odd Key` only on odd `w`).
- **4D Objects:**
  - Static hyperboxes & slanted `X–W` prisms (gliding cross-sections).
  - Pushable 4D crates spanning multiple `w` states + 4D floor switches & holographic bridges.
- **Visual Aids:** Cyan (`+W`) / magenta (`-W`) onion-skin ghosts and live 2D `W vs X`, `W vs Y`, `W vs Z` cross-section maps.

## Open Design Questions to Decide
- [ ] Should the main game focus primarily on **Discrete `n` Universes**, **Continuous W-Shift**, **Miegakure Rotation**, or introduce them in separate chapters/worlds?
- [ ] Should W-shifting while airborne be allowed, restricted, or used as a puzzle mechanic?
- [ ] What new universe-specific rules sound fun? (Ideas: slippery ice universe, reversed gravity, wind, time-frozen objects, "prime-number" keys?)
- [ ] Should crates fall if pushed over a gap in one universe while supported in another?

## Notes & Tweaks
*(Write your thoughts here, change chapter status to `READY FOR AG`, and hit Save!)*
