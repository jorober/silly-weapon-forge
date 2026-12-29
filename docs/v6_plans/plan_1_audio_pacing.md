# Plan 1: Audio Mixing & Animation Pacing

> **Covers User Items:** `#1` (Shop music into general mix), `#2` (Smooth music blending), `#3` (Landing page default music), `#4` (Slow down fast forging, battle, coin & confetti animations) + coordination with `#25` (Victory screen linger / upsell).

---

## 1. Root-Cause Audit (Verified in Codebase)

### Measured Audio Assets (`assets/audio/`, 48 kHz stereo, `-16 LUFS`, `.webm` + `.m4a`)
- **Ambient pool (199.93s / ~3m 20s total):** `forge_01` (`41.30s`), `forge_02` (`62.61s`), `forge_03` (`64.00s`), `shop_01` (`32.02s`).
- **Battle / Victory:** `arena_01` (`69.81s`), `victory_01` (`62.92s`).
- **Stingers:** `stinger_battle` (`2.14s`), `stinger_shop` (`4.75s`), `stinger_fusion` (`5.05s`).

### Exact Code Root Causes
| Item | File & Line(s) | Root Cause Found |
|---|---|---|
| **#1 Shop Switching** | [music.js](file:///c:/Users/Josh/.gemini/antigravity/scratch/silly-weapon-forge/src/music.js#L12-L16), [game.js](file:///c:/Users/Josh/.gemini/antigravity/scratch/silly-weapon-forge/src/game.js#L1035-L1041) | `shop_01` is trapped in its own `shop` playlist state; `syncAmbientMusicState()` swaps between `"forge"` and `"shop"` on every tab click, causing constant churn during 2–4s Shop visits. |
| **#2 Abrupt Blending** | [music.js](file:///c:/Users/Josh/.gemini/antigravity/scratch/silly-weapon-forge/src/music.js#L25-L29), [L115-L154](file:///c:/Users/Josh/.gemini/antigravity/scratch/silly-weapon-forge/src/music.js#L115-L154), [L275-L341](file:///c:/Users/Josh/.gemini/antigravity/scratch/silly-weapon-forge/src/music.js#L275-L341), [L620-L694](file:///c:/Users/Josh/.gemini/antigravity/scratch/silly-weapon-forge/src/music.js#L620-L694) | **Seven compounding defects:**<br>1. `FADE_EXPONENT = 2.2` + `staggerSec = 1.2s` creates a **`-17.3 dB` silence trough** mid-crossfade, followed by a sudden surge.<br>2. JS `setTimeout` drifts past `buf.duration` while `src.loop = true`, replaying Beat 1 for 0.2–1.5s right before fading out.<br>3. `fadeOutOtherTracks()` waits for async decode; `stinger_battle` fires at `duckDb = 0` so 3 streams collide.<br>4. `disposeTrack` kills nodes via `setTimeout` instead of audio-clock `src.stop(fadeEnd)`, risking click pops.<br>5. `duck()` uses linear-amplitude ramps (audible pumping) and `playStinger()` truncates `holdMs` at `2200ms` (halfway through 5s stingers!).<br>6. Mid-fade reversals use estimated gain instead of `cancelAndHoldAtTime`.<br>7. Playlist always starts linearly at `forge_01` (`index 0`). |
| **#3 Landing Page Silent** | [music.js](file:///c:/Users/Josh/.gemini/antigravity/scratch/silly-weapon-forge/src/music.js#L797-L820), [game.js](file:///c:/Users/Josh/.gemini/antigravity/scratch/silly-weapon-forge/src/game.js#L4804-L4808), [L4933-L4943](file:///c:/Users/Josh/.gemini/antigravity/scratch/silly-weapon-forge/src/game.js#L4933-L4943) | `Music.init()` never probes autoplay or pre-fetches audio on boot; misses iOS `touchend`/`click` unlock events; and `#menuSoundToggleBtn` reads `"SOUND: ON"` while silent — **tapping it to start music accidentally MUTES audio**! |
| **#4 Too-Fast Animations** | [game.js](file:///c:/Users/Josh/.gemini/antigravity/scratch/silly-weapon-forge/src/game.js#L916-L1033), [L3857-L4231](file:///c:/Users/Josh/.gemini/antigravity/scratch/silly-weapon-forge/src/game.js#L3857-L4231), [battle.js](file:///c:/Users/Josh/.gemini/antigravity/scratch/silly-weapon-forge/src/battle.js#L2441-L3427), [styles.css](file:///c:/Users/Josh/.gemini/antigravity/scratch/silly-weapon-forge/src/styles.css#L5751-L5830) | • Forging lasts only `980ms` (`1260ms` special) with 0ms hit-stop.<br>• Battle swings last `480ms`, KO beat `580ms` (teleports weapon to static pose), popups fade in `930ms`.<br>• **Hit-stop bug:** `playerFlash`/`rivalFlash` decay *before* hit-stop return, and particles/popups step inside `drawArenaFrame()` even while paused.<br>• **Coin desync bug:** `renderHUD()` finishes rolling up the coin counter at `t=0ms` *before* flying coins reach `#coinPill`.<br>• Victory confetti wipes at `2.2s`, and `CONTINUE` has `0ms` accidental-tap guard (cutting `victory_01` short). |

---

## 2. New Audio Engine & Playlist Architecture

### 2.1 Unified 3-State Playlist (`src/music.js`)
Collapse `"forge"` and `"shop"` into a single **`ambient`** state (aliasing legacy `"forge"` / `"shop"` calls for zero-breakage safety):

| State | Active Contexts | Track Pool | Mode |
|---|---|---|---|
| **`ambient`** | Main Menu, Forge, Arena Browsing, Arsenal, Shop, Weapon Modal, Dex, Settings | `["forge_01", "forge_02", "forge_03", "shop_01"]` | Non-repeating Fisher-Yates shuffled bag (`nextBag[0] !== lastPlayed`); zero track switches on tab navigation |
| **`battle`** | Active combat inside `#battleModal` | `["arena_01"]` | Seamless Web Audio buffer loop (`src.loop = true`) |
| **`victory`** | Battle Victory, Stepped Unlocks, and **LOCKED Victory→Sell carry-over (`#25`)** | `["victory_01"]` | **`src.loop = true`**; continues seamlessly if the player taps Sell Weapon straight from Victory, then fades back to `ambient` (`2.2s` warm S-curve) once the sale finishes or closes |

### 2.2 Equal-Power Mixing, Audio-Clock Scheduler & Transition Matrix
1. **128-Sample `setValueCurveAtTime` Curves:**
   - **Equal-Power (`sin/cos`):** `g_in = sin(u·π/2)`, `g_out = cos(u·π/2)` → **0.0 dB midpoint dip** (fixes the old `-17.3 dB` hole!).
   - **Warm Glued S-Curve (`pow 1.25`):** Used across tempo/key jumps (Ambient↔Battle, Victory→Ambient) → gentle `-1.5 dB` pocket with zero harmonic clash.
   - **Click-Free Reversals & Teardown:** Use `cancelAndHoldAtTime(now)` (with fallback) on interrupted fades, schedule `outSrc.stop(fadeEnd + 0.04)` on the **Web Audio clock**, and disconnect in `src.onended`.
2. **Dual-Stage Audio-Clock Lookahead (`250ms` heartbeat reading `ctx.currentTime`):**
   - At `remaining <= 12.0s`: pre-decode `nextTrackId` into `bufferCache`.
   - At `remaining <= 3.75s`: schedule `nextSrc.start(blendStartTime, 0)`, equal-power curves on both tracks at identical `blendStartTime`, and `outSrc.stop(trackEndTime + 0.04)` (`src.loop = false` on ambient tracks → zero Beat-1 wrap glitch!).
   - **Resume Guard:** If saved `ambientResumeOffset` has `< 8.0s` remaining when leaving Battle, advance cleanly to the next track at `0:00` instead of triggering a jarring 0.2s double crossfade.

| Transition | Curve | Fade Out | Stagger | Fade In | Stinger & Ducking |
|---|---|---:|---:|---:|---|
| **Boot / Unlock → Ambient** | Equal-power `sin` | — | `0ms` | `900ms` | 0ms network delay via boot pre-fetch |
| **Ambient → Ambient** | Equal-power `sin/cos` | `3600ms` | `0ms` | `3600ms` | Pre-decoded 12s ahead; DJ-smooth overlap |
| **Any Non-Battle Tab Switch** | **NO-OP** | — | — | — | Continuous uninterrupted flow |
| **Ambient → Battle** | Warm S-curve | `1200ms` *(immediate!)* | `450ms` | `1400ms` | `stinger_battle` at `t=0`, ambient ducks `-5 dB` immediately |
| **Battle → Victory** | Equal-power `sin/cos` | `1100ms` | `150ms` | `850ms` | Pre-decode `victory_01` during `KO_BEAT`; shorten `SFX.victoryFanfare` duck to `-3 dB / 320ms` |
| **Victory → Ambient** | Warm S-curve | `2200ms` | `300ms` | `2400ms` | Unhurried cooldown back to ambient mix |
| **Fusion / Shop Stingers** | Exp `setTargetAtTime` | — | — | — | Dynamic hold `min(4200, dur*780)` (`3600ms` Fusion / `3200ms` Shop) + `750–850ms` exp release |

### 2.3 Audio Bus Graph (Mobile Target `-18 LUFS`, True Peak `<= -1.0 dBTP`)
```text
Music Sources -> trackGain -> musicDuckGain (exp) -> musicTrimGain (-2.0 dB) -> musicVolGain (slider^2) ──┐
Stinger Sources -> stingerBusGain (-1.5 dB, bypasses musicDuckGain) ──────────────────────────────────────┼─> masterGain -> masterLimiter (-1.5 dB, 20:1) -> destination
SFX Voices -> sfxPreGain (+1.0 dB) -> sfxComp (-14 dB, 4:1) -> sfxVolGain (slider^2) ────────────────────┘
```

### 2.4 Landing Page Default Music & Autoplay Fix (`#3`)
1. **Default ON:** `muted` defaults to `false` unless explicitly muted in `localStorage`.
2. **Boot Pre-Fetch + Autoplay Probe (`Music.init()`):** Pick first shuffled ambient track, immediately `fetch()` raw `ArrayBuffer` (no gesture needed), and probe `ctx.resume()` (150ms timeout).
   - If browser allows autoplay (`ctx.state === "running"`): fade in immediately on `#mainMenuScreen` over `900ms`!
   - If browser blocks autoplay (`ctx.state === "suspended"`): attach capture-phase unlock listeners on `pointerdown`, `pointerup`, `touchend`, `click`, `keydown` (fixes iOS Safari!). First touch anywhere starts music within `<25ms` from cached bytes.
3. **Fix `#menuSoundToggleBtn` Mute Bug:** While `!muted && autoplayBlocked && !isFileProtocol`, label shows **`♪ TAP FOR MUSIC`** with warm gold pulse; tapping it **unlocks & plays music** instead of muting! Once playing, switches to `SOUND: ON`.
4. **Menu → Forge Continuity:** Both share `"ambient"` — tapping `PLAY` never restarts or interrupts the song.

---

## 3. Animation & Pacing Tuning Table (`#4` + `#25`)

| Sequence | Current (Before) | Proposed (After) | Choreography & Engineering Notes |
|---|---|---|---|
| **Forging (Normal)** | `980ms` (`0ms` freeze) | **`2150ms`** | Act 1 (`0–620ms` merge + stretched `SFX.forgeWindup`) → Act 2 (`620–980ms` wind-up, `80ms` slam, **`100ms` true hit-stop**, `160ms` sparks) → Act 3 (`1320–2150ms` elastic pop + `530ms` hold). Tap-to-skip at `380ms`. |
| **Forging (Star / Egg / Fusion)** | `1260ms` | **`2750ms`** | Double-slam ceremony: Slam 1 (`80ms` freeze) → Supercharge Slam 2 (`120ms` freeze + `stinger_fusion`) → `930ms` hero showcase hold. |
| **Post-Forge Modal & Dummy Auto-Hit** | Stagger `30–170ms`; hit `240ms` (`760ms` spec) | Stagger **`60–360ms`**; hit **`560ms` (`1100ms` spec)** | Prevents dummy swing colliding with card entrance. |
| **Dummy Arena Swings (`arena.js`)** | `433–600ms`, floaters `700ms` | **`633–800ms`**, hit-stop `83–150ms`, floaters **`1150ms`** | Fixed 60Hz accumulator already 120Hz-safe. |
| **Battle: Player Strike (`PLAYER_ANIM`)** | `480ms` (`220ms` hit) | **`840ms`** (`180ms` wind-up, `200ms` lunge, hit@`380ms`, `460ms` recoil) | Clear anticipation → whip lunge → impact freeze → recovery. |
| **Battle: Mutation Blast** | `620ms` | **`1120ms`** (`280ms` charge, `220ms` surge, `120ms` freeze, `620ms` linger) | Worthy of finite-charge signature power. |
| **Battle: Rival Telegraph / Attack** | `420ms` / `480ms` | **`580ms`** / **`820ms`** (`920ms` parry, **`1060ms`** 2-beat counter) | Adds dedicated visible **player counter-slash lunge** on Sharp/Godlike Counter! |
| **Battle: Hit-Stop (`hitStopSec`)** | `33 / 83 / 117ms` *(frame-based, decayed flashes!)* | **`55 / 115 / 150ms`** *(real `dt` seconds)* | **Fix:** Move `rings`/`particles`/`popups` out of `drawArenaFrame()` into `loop(dt)`; **hold** flashes & squash during freeze while decaying camera trauma in real time! |
| **Battle: Popups, Banners & HP Trail** | Popups `930ms`, Banners `780–950ms`, Trail `180ms/460ms` | Popups **`1500ms`**, Banners **`1350ms`**, Trail **`300ms / 680ms`** | Enough time to read damage + `"SUPER EFFECTIVE!"` + trait pops. |
| **Battle: KO Beat (`KO_BEAT`)** | `580ms` *(static pose teleport)* | **`1350ms`** (`150ms` freeze + `700ms` tumble knock-away + `500ms` linger) | Pre-warms `victory_01` during KO for zero-latency celebration! |
| **Coin Flight & HUD Roll-Up** | `42ms` stagger, `430–540ms` flight; HUD ticks at `t=0ms` | **`85ms`** stagger, **`880–1080ms`** 2-phase burst+arc; **HUD ticks on 1st coin arrival!** | Synced `SFX.coinTick` rising pitch; elevates `#coinPill` (`z-index: 97`) during victory deposit + rolls up `#bResultReward`. |
| **Victory Confetti & Card Tap Guard** | 1 wave (`20–30` pcs), wiped at `2.2s`; `0ms` guard | **Wave 1** (`36–48` pcs, `3.2–4.8s`) + **Wave 2** (`900ms`, `22–30` pcs) + **gentle trickle** until close; **`750ms` tap guard** | 3D paper tumble (`rotateX/Y`) + sine sway; prevents accidental tap-through killing `victory_01`. |

*Reduced-Motion compliance:* Forging resolves in a clean `420ms` fade; battle preserves readable `720ms` pacing and `1.5s` popups while suppressing shake, zoom, and strobe flashes; coins/confetti swap to crisp numeric roll-up + static golden frame.

---

## 4. Bible Alignment & Verification Gates
- **Wave 0 Bible Output (`docs/audio_and_feel_bible.md`):** Codify the `-18 LUFS` / `-1.0 dBTP` bus mix, 3-state playlist (`ambient` / `battle` / `victory`), equal-power `3.6s` crossfade & warm S-curve specs, `55/115/150ms` hit-stop tiers, anticipation/linger pacing ratios, and Reduced-Motion parity rules so future tracks, SFX, and animations never regress.
1. `.\build.ps1; .\verify.ps1` passes all 9 audio `MANIFEST` assertions.
2. Playwright + Web Audio `AnalyserNode` tests:
   - Autoplay-allowed boot starts ambient music on `#mainMenuScreen` and keeps identical `activeTrackId` & `startedAt` across `PLAY` → `FORGE` → `SHOP` → `ARENA` → `ARSENAL` → `DEX` (`transitionCount === 0`).
   - Autoplay-blocked boot shows `♪ TAP FOR MUSIC` and unlocks without muting on click.
   - Ambient→ambient crossfade RMS dip stays `<= 4 dB` (eliminating old `-17.3 dB` trough), peak `<= 0.95`, and `liveTrackCount` returns to `1`.
   - Forge lasts `>= 1900ms` unskipped (`< 500ms` tapped after `380ms`); coin HUD waits for coin flight arrival; confetti active at `t = 4000ms`; battle `paused === true` freezes particles.

---

## 5. Locked Decisions & Remaining Open Choices
- ✅ **Victory Music Carry-Over (`#1`, `#25`) — LOCKED:** Keep `victory_01` playing continuously when the player taps **SELL WEAPON** from the Victory screen (`{ keepVictoryMusic: true }`), crossfading smoothly (`2.2s` warm S-curve) back to `ambient` once the sale completes or the modal closes.

### Remaining Optional Tuning Knobs
1. **Ambient Crossfade Feel:** Pure **3.6s equal-power `sin/cos`** (0 dB dip, seamless radio DJ flow) vs subtle **-2 dB warm S-curve** over `3.2s` so tempo changes between `shop_01` and `forge_01..03` breathe slightly? *(Recommended: 3.6s equal-power.)*
2. **Repeat-Crafter Forge Speed:** Is `2.15s` normal / `2.75s` special with instant `380ms` tap-to-skip enough, or also add a Settings `"Quick Forge"` toggle?
