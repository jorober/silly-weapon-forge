# Silly Weapon Forge — Audio & Game-Feel Bible (v6)

> **Status:** Canonical specification for Web Audio loudness, bus routing, adaptive music mixing, autoplay unlocking, animation pacing, hit-stop choreography, coin/confetti timing, and Reduced-Motion parity.
>
> **Source Plans:** [plan_1_audio_pacing.md](file:///c:/Users/Josh/.gemini/antigravity/scratch/silly-weapon-forge/docs/v6_plans/plan_1_audio_pacing.md) + [plan_2_combat_stats.md](file:///c:/Users/Josh/.gemini/antigravity/scratch/silly-weapon-forge/docs/v6_plans/plan_2_combat_stats.md)

---

## 1. Loudness Targets & Web Audio Bus Graph

### Source Asset Standards (`assets/audio/`, external only — ZERO `data:audio/` inlines)
- **Format:** 48 kHz stereo dual-encoded `.webm` (Opus primary) + `.m4a` (Safari/iOS fallback), mastered at `-16 LUFS` source level.
- **Measured Catalog:**
  - **Ambient Pool (`432.70s` / ~`7m 13s`):** `forge_01` (`41.30s`), `forge_02` (`162.60s`), `forge_03` (`177.20s`), `shop_01` (`51.60s`).
  - **Battle / Victory:** `arena_01` (`69.81s`), `victory_01` (`62.92s`).
  - **Stingers:** `stinger_battle` (`2.14s`), `stinger_shop` (`4.75s`), `stinger_fusion` (`5.05s`).

### Mobile Mix Targets
- **Integrated Loudness:** **`-18 LUFS`** (music trimmed `-2.0 dB` underneath active SFX punch).
- **True Peak Ceiling:** **`<= -1.0 dBTP`** (enforced by master safety limiter).

### Canonical Bus Graph (Shared `AudioContext` Owned by `SFX`)
```text
Music Sources   -> trackGain -> musicDuckGain (exp) -> musicTrimGain (-2.0 dB) -> musicVolGain (slider^2) ──┐
Stinger Sources -> stingerBusGain (-1.5 dB, bypasses musicDuckGain) ──────────────────────────────────────┼─> masterGain -> masterLimiter (-1.5 dB, 20:1) -> destination
SFX Voices      -> sfxPreGain (+1.0 dB) -> sfxComp (-14 dB, 4:1) -> sfxVolGain (slider^2) ────────────────┘
```

---

## 2. Unified 3-State Playlist (`src/music.js`)

Collapse legacy `"forge"` and `"shop"` into one **`ambient`** state (keeping aliases for `"forge"` / `"shop"` callers so zero legacy calls break):

| State | Active Contexts | Track Pool | Loop / Shuffle Mode |
| :--- | :--- | :--- | :--- |
| **`ambient`** | Main Menu, Forge, Arena browsing, Arsenal, Shop, Weapon Modal, Dex, Settings | `["forge_01", "forge_02", "forge_03", "shop_01"]` | Non-repeating **Fisher-Yates shuffled bag** (`nextBag[0] !== lastPlayed`); `src.loop = false`; **zero track switches** on non-battle tab navigation |
| **`battle`** | Active combat inside `#battleModal` | `["arena_01"]` | Seamless Web Audio buffer loop (`src.loop = true`) |
| **`victory`** | Battle Victory, Stepped Unlocks, & **LOCKED Victory→Sell carry-over** (`{ keepVictoryMusic: true }`) | `["victory_01"]` | `src.loop = true`; keeps playing when tapping **SELL WEAPON** from Victory, then fades back to `ambient` (`2.2s` warm S-curve) on sale finish or close |

---

## 3. Equal-Power Curves, Audio-Clock Scheduler & Transition Matrix

### Mixing Rules (Eliminating the `-17.3 dB` Silence Trough & Click Pops)
1. **128-Sample `setValueCurveAtTime` Curves:**
   - **Equal-Power (`sin/cos`):** `g_in = sin(u * PI/2)`, `g_out = cos(u * PI/2)` → **`0.0 dB` midpoint dip** for same-energy crossfades.
   - **Warm Glued S-Curve (`pow 1.25`):** Used across tempo/key jumps (`ambient ↔ battle`, `victory → ambient`) → gentle `-1.5 dB` pocket with zero harmonic clash.
2. **Click-Free Reversals & Teardown:** Use `cancelAndHoldAtTime(now)` (with safe fallback) when reversing mid-fade; stop sources strictly on the **Web Audio clock** (`outSrc.stop(fadeEnd + 0.04)`) and disconnect inside `src.onended` — never `setTimeout` kills.
3. **Dual-Stage Audio-Clock Lookahead (`250ms` heartbeat reading `ctx.currentTime`):**
   - At `remaining <= 12.0s`: pre-decode `nextTrackId` into `bufferCache`.
   - At `remaining <= 3.75s`: schedule `nextSrc.start(blendStartTime, 0)` with equal-power curves at identical `blendStartTime` and `outSrc.stop(trackEndTime + 0.04)`.
   - **Mobile RAM Pruning:** Because full ambient tracks run up to ~3 minutes (`~69 MB` decoded Float32 PCM each), `pruneAmbientBufferCache()` keeps only live/pending/resumable ambient tracks decoded in `bufferCache` while keeping `battle`, `victory`, and `stingers` permanently hot for 0ms transitions.
   - **Resume Guard:** If saved `ambientResumeOffset` has `< 8.0s` remaining when exiting Battle, advance cleanly to the next shuffled track at `0:00` instead of firing a double crossfade.
4. **Exponential Ducking:** Use `setTargetAtTime` (never linear ramps that pump audibly).

### Transition Matrix
| Transition | Curve | Fade Out | Stagger | Fade In | Stinger & Ducking Notes |
| :--- | :--- | ---: | ---: | ---: | :--- |
| **Boot / Unlock → Ambient** | Equal-power `sin` | -- | `0ms` | `900ms` | Instant playback via boot raw-byte pre-fetch |
| **Ambient → Ambient** | Equal-power `sin/cos` | `3600ms` | `0ms` | `3600ms` | Pre-decoded 12s ahead; smooth DJ overlap |
| **Non-Battle Tab Switch** | **NO-OP** | -- | -- | -- | Continuous uninterrupted flow (`transitionCount === 0`) |
| **Ambient → Battle** | Warm S-curve (`1.25`) | `1200ms` | `450ms` | `1400ms` | `stinger_battle` at `t = 0`; ambient ducks `-5 dB` immediately |
| **Battle → Victory** | Equal-power `sin/cos` | `1100ms` | `150ms` | `850ms` | Pre-decode `victory_01` during `KO_BEAT`; shorten `SFX.victoryFanfare` duck to `-3 dB / 320ms` |
| **Victory → Ambient** | Warm S-curve (`1.25`) | `2200ms` | `300ms` | `2400ms` | Relaxed cooldown back into shuffled ambient pool |
| **Fusion / Shop Stingers** | Exp `setTargetAtTime` | -- | -- | -- | Dynamic hold `min(4200, dur * 780)` (`3600ms` Fusion / `3200ms` Shop) + `750–850ms` exp release |

---

## 4. Default-ON Autoplay & Mobile Unlock Spec

1. **Default ON:** `muted` defaults to `false` unless explicitly stored as muted in `localStorage`.
2. **Boot Pre-Fetch + Autoplay Probe (`Music.init()`):**
   - Pick the first shuffled ambient track, immediately `fetch()` its raw `ArrayBuffer` (no gesture required), and probe `ctx.resume()` with a `150ms` timeout.
   - If autoplay is permitted (`ctx.state === "running"`): fade in immediately over `900ms` on `#mainMenuScreen`.
   - If autoplay is blocked (`ctx.state === "suspended"`): attach capture-phase unlock listeners on `pointerdown`, `pointerup`, `touchend`, `click`, and `keydown` (iOS Safari fix). First gesture starts audio within `< 25ms` from cached bytes.
3. **Smart `#menuSoundToggleBtn` Label:** While `!muted && autoplayBlocked && !isFileProtocol`, display **`♪ TAP FOR MUSIC`** with warm gold pulse; tapping **unlocks & plays** instead of muting! Switch to `SOUND: ON` once playing.
4. **Menu → Forge Continuity:** Both share `"ambient"` — tapping `PLAY` never restarts or interrupts the song.
5. **Lifecycle & Offline Safety:** Suspend cleanly on `visibilitychange` (`document.hidden`) and `pagehide`, resume on foreground, and stay a clean no-op for network fetches under `file://`.

---

## 5. Animation Pacing, Hit-Stop & Game-Feel Spec

Every action follows clear **Anticipation → Impact / Hit-Stop → Linger / Follow-Through** rhythm so hits feel weighty and readable on mobile phones.

| Sequence | Target Duration | Choreography & Engineering Rules |
| :--- | :--- | :--- |
| **Forging (Normal)** | **`2150ms`** | Act 1 (`0–620ms` merge + stretched `SFX.forgeWindup`) → Act 2 (`620–980ms` wind-up, `80ms` slam, **`100ms` true hit-stop**, `160ms` sparks) → Act 3 (`1320–2150ms` elastic pop + `530ms` hold). Tap-to-skip unlocked at **`380ms`**. |
| **Forging (Star / Egg / Fusion)** | **`2750ms`** | Double-slam ceremony: Slam 1 (`80ms` freeze) → Supercharge Slam 2 (`120ms` freeze + `stinger_fusion`) → `930ms` hero showcase hold. |
| **Post-Forge Modal & Dummy Auto-Hit** | Stagger **`60–360ms`**; hit **`560ms` (`1100ms` spec)** | Prevents dummy swing from colliding with card entrance. |
| **Dummy Arena Swings (`arena.js`)** | **`633–800ms`**, floaters **`1150ms`** | Hit-stop `83–150ms` on fixed 60Hz accumulator (120Hz-safe). |
| **Battle: Player Strike** | **`840ms`** | `180ms` wind-up → `200ms` lunge → hit at `380ms` → `460ms` recoil. |
| **Battle: Mutation Blast** | **`1120ms`** | `280ms` charge → `220ms` surge → **`120ms` freeze** → `620ms` linger. |
| **Battle: Rival Telegraph / Attack** | **`580ms` / `820ms`** (`920ms` parry, **`1060ms`** 2-beat counter) | Includes visible **player counter-slash lunge** on Sharp/Godlike Counter. |
| **Battle: Hit-Stop (`hitStopSec`)** | **`55 / 115 / 150ms`** (real `dt` sec) | Step `rings`, `particles`, and `popups` **strictly inside `loop(dt)`** (never `drawArenaFrame()`). **Hold** flashes & squash-stretch during freeze while decaying camera trauma in real time. |
| **Battle: Popups, Banners & HP Trail** | Popups **`1500ms`**, Banners **`1350ms`**, HP Trail **`300 / 680ms`** | Readable damage + `"SUPER EFFECTIVE!"` + trait callouts. |
| **Battle: KO Beat (`KO_BEAT`)** | **`1350ms`** | `150ms` freeze + `700ms` tumble knock-away + `500ms` linger; pre-warm `victory_01` during KO. |
| **Battle Cut-In Overlays** | **`580–820ms`** | Non-Boss Crit `580ms`, Boss Special `620ms`, Mutation `650ms`, Dual-Split KO `820ms` (`0–110ms` ease-out-back banner + `45ms` rim flash + damped spring recoil). |
| **Coin Flight & HUD Roll-Up** | **`85ms` stagger, `880–1080ms` arc** | 2-phase burst + bezier arc; elevate `#coinPill` (`z-index: 97`); **HUD counter rolls up ONLY on 1st coin arrival**, synced with rising-pitch `SFX.coinTick` + `#bResultReward` roll-up. |
| **Victory Confetti & Tap Guard** | **Multi-wave + trickle**; **`750ms`** tap guard | Wave 1 (`36–48` pcs, `3.2–4.8s`) + Wave 2 (`900ms`, `22–30` pcs) + gentle trickle until close with 3D paper tumble (`rotateX/Y`) & sine sway. `750ms` guard stops accidental taps killing `victory_01`. |

### Timing Floors (Combat Fairness)
- **Crit Strike Bar:** Extrapolate `markerPos` sub-frame via `performance.now() - lastFrameTs` so crisp endgame gold windows never vanish at 60Hz (floor `>= 16ms`).
- **Brace Dial (5 Hits):** Enforce `>= 42ms` 60Hz floor on Hit 5 even at T20 Boss.

---

## 6. Reduced-Motion Parity

When `@media (prefers-reduced-motion: reduce)` or the in-game *Reduce Shake & Flash* toggle is active:
- **Forging:** Resolves in a clean `420ms` crossfade (zero slam shake/strobe).
- **Battle:** Preserves readable `720ms` pacing and `1500ms` popups while suppressing screen shake, camera zoom, pendulum/drift crit twists, and strobe flashes; Counter Rhythm keeps top beat ticks visible for accessibility.
- **Cut-Ins:** Simplify to a crisp static diagonal badge (no high-speed slide/flash).
- **Coins & Confetti:** Replace flying particle bursts with clean numeric roll-up + static golden victory frame.

---

## 7. Automated Verification Gates

1. `verify.ps1` confirms all `9` `MANIFEST` audio tracks exist (`.webm` + `.m4a`) in both `assets/audio/` and `dist/assets/audio/`, with zero `data:audio/` blobs in `index.html`.
2. Playwright + Web Audio `AnalyserNode` smoke checks (Wave 1A / Wave 5):
   - Autoplay-allowed boot starts `ambient` on `#mainMenuScreen` and keeps identical `activeTrackId` & `startedAt` across `PLAY` → `FORGE` → `SHOP` → `ARENA` → `ARSENAL` → `DEX` (`transitionCount === 0`).
   - Autoplay-blocked boot displays `♪ TAP FOR MUSIC` and unlocks without muting on click.
   - `ambient → ambient` crossfade RMS dip `<= 4 dB`, peak `<= 0.95`, `liveTrackCount` returns to `1`.
   - Unskipped Forge lasts `>= 1900ms` (`< 500ms` when skipped after `380ms`); coin HUD waits for coin arrival; confetti remains live at `t = 4000ms`; battle `paused === true` freezes particles & flashes.
