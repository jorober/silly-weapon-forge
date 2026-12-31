# Silly Weapon Forge v6.2 — Sub-Plan D: Audio Overhaul (Ambient Regeneration, Battle Loops, Stingers & Sampled Foley SFX)

> **Target Repo:** `silly-weapon-forge` (Windows PowerShell 5.1 build/verify pipeline)
> **Architecture Invariants:** Zero runtime external dependencies; zero inlined `data:audio/` blobs in `index.html`; dual `.webm` (Opus) + `.m4a` (AAC) assets for Chrome/Firefox + iOS Safari; zero 404s in Playwright (`playtest_full.mjs` fails on any `requestfailed`); full Web Audio synth fallback for `file://` offline mode and `tools/verify_sfx.mjs`.
> **Parallel Execution Safety:** Can run in parallel with **Sub-Plan C** on a separate git branch/worktree (merge shared files `build.ps1`, `verify.ps1`, `playtest/playtest_full.mjs`, and disjoint regions of `src/battle.js` & `src/game.js` once both finish, then run a single `build.ps1` + verification pass).

---

## 0. Current Audio Audit & Key Findings

Measured directly from `raw_music/` and `assets/audio/`:
* **All 5 tracks in `raw_music/` are already mastered untrimmed at 100% full length:**
  * `arena_02` (`188.23s`), `boss_01` (`239.59s`), `forge_04` (`177.43s`), `forge_05` (`199.25s`), `victory_02` (`200.02s`).
* **Ambient playlist currently has 6 active tracks (`809.38s` / `13m 29.4s` total):**
  * Full-length: `forge_02` (`162.60s`), `forge_03` (`177.20s`), `forge_04` (`177.43s`), `forge_05` (`199.25s`).
  * Short legacy tracks (no raw files in repo): **`forge_01` (`41.30s`)** — noticeably short/jarring — and `shop_01` (`51.60s`).
* **Existing bugs in `src/music.js` to fix in Sub-Plan D:**
  1. `shouldLoop` (line 520) omits `targetState === "boss"`, so `boss_01` (and future `boss_02`) stops into silence instead of looping.
  2. `pruneAmbientBufferCache()` (lines 121–140) only prunes ambient tracks; keeping 7–9 long decoded stereo 48 kHz PCM battle/boss/victory buffers permanently in RAM can exceed `150–250 MB` on mobile Safari.
* **`tools/master_audio.mjs` already supports `--full` mode** AND needs to **keep** `--start`, `--duration`, and `--tail` for slicing seamless battle loops. Do **not** strip trimming from `master_audio.mjs`.

---

## 1. Audio Generation Routing

### Channel 1 — Manual in Gemini (Lyria) — `$0 API Spend` (Do NOT call paid Gemini API for music)
> **Google Drive Drop-In Rule (Unnamed Files):** The user will generate and upload these 8 files into Google Drive **without renaming them**, strictly in order **#1 → #8**. When ingesting from Google Drive (via the `gdrive` skill), sort the uploaded audio files by **`modifiedTime` ascending (oldest → newest)** and map them to the target filenames below (verify durations: `#1–#4` are ~2–3 min full tracks, `#5–#8` are short stingers/clips to trim to 2.5–4.0s):
> 1. `raw_music/forge_01.mp3` *(oldest — replacement workshop ambient, 93 BPM)*
> 2. `raw_music/arena_batch_1.mp3` *(battle track 1, 128 BPM → slice into `arena_03` & `arena_04`)*
> 3. `raw_music/arena_batch_2.mp3` *(battle track 2, 134 BPM → slice into `arena_05`)*
> 4. `raw_music/boss_02.mp3` *(boss track 2, 136 BPM → slice into `boss_02`)*
> 5. `raw_music/stinger_star_discovery.mp3` *(star discovery stinger)*
> 6. `raw_music/stinger_victory.mp3` *(victory fanfare stinger)*
> 7. `raw_music/stinger_defeat.mp3` *(defeat stinger)*
> 8. `raw_music/stinger_tier_up.mp3` *(newest — tier-up fanfare stinger)*

Drop raw MP3/WAV exports into `raw_music/`:
1. **Replace `forge_01` (Cut the 41.30s track & regenerate full-length):**
   * Generate 1 full-length (`~2m 30s – 3m 15s`) quirky cozy-workshop instrumental track (`raw_music/forge_01.mp3`) matching the playful DIY vibe of `forge_02`–`forge_05`.
   * Delete the old short `41.30s` `assets/audio/forge_01.{webm,m4a}` and re-master from `raw_music/forge_01.mp3` with `--full` (`-16 LUFS`, 48 kHz stereo).
   * *Result:* Ambient cycle grows from `13m 29s` to **`~15m 45s – 16m 00s`** with cohesive full-length workshop tracks.
2. **New Battle & Boss Loops (4 loops):**
   * Generate 1–2 high-energy cartoon battle tracks (`2–3 min`) and 1 intense boss track.
   * Slice at clean musical bar boundaries with `tools/master_audio.mjs --start <sec> --duration <45..60> --tail 0.6` into seamless loops:
     * `arena_03`, `arena_04`, `arena_05` (`45–60s` each)
     * `boss_02` (`50–65s`)
3. **4 Musical Stingers (`2.0–4.5s`, `-14.5 LUFS`, `--tail 0`):**
   * `stinger_star_discovery` (bright triumphant brass/bell sparkle for first-time Star Recipe / Easter Egg)
   * `stinger_victory` (punchy 2.5s cartoon fanfare leading into `victory_01`/`victory_02`)
   * `stinger_defeat` (playful descending tuba/horn wah-wah for shatter/defeat)
   * `stinger_tier_up` (heroic workshop fanfare for Tier unlock / Rank up)

#### Copy-Pasteable Manual Gemini (Lyria) Prompts — Locked to Soundtrack Sonic DNA (`docs/wave3_gemini_prompt_pack.md`)
> **Canonical Sonic DNA:** **1998 Japanese PlayStation / Sega Saturn menu & arcade music**, *Gran Turismo 2* / *SimCity 4* lounge, and **Shibuya-kei acid jazz / jazz-funk fusion** — muted/slap electric bass, dusty Fender Rhodes & Wurlitzer 9th chords, brushed/rimshot jazzy drums or tight funk breakbeats, vibraphone shimmer, punchy retro funk brass (battle/stingers), warm analog vinyl texture.
> **Updated Solo Policy (v6.2):** Because full 2.5–3 min tracks play continuously in the background, **tasteful solos (Rhodes, vibraphone, muted brass, sax, or warm jazz organ) are welcome** for musical variety.
> **Mandatory Negatives:** `purely instrumental, no vocals, no rock guitars` (plus `no heavy metal drums` on battle/boss, and `no dramatic drops` on ambient).

* **1. `raw_music/forge_01.mp3` (Replacement Workshop Ambient, 93 BPM, ~2.5–3 min full track):**
  > `1998 Japanese PlayStation workshop menu music, Gran Turismo 2 lounge and Shibuya-kei acid jazz groove, 93 BPM, warm rounded muted electric bassline with subtle slap accents, mellow dusty Fender Rhodes electric piano major-9th chords, soft acoustic brush snare with crisp jazzy rimshots and light hi-hats, gentle vibraphone shimmer and playful melodic Rhodes or mellow jazz solo phrases in the middle section, cozy sunlit inventive tinkerer workshop vibe, warm analog vinyl texture, seamless steady 3-minute groove with no dramatic drops, purely instrumental, no vocals, no rock guitars`
* **2. `raw_music/arena_batch_1.mp3` (Slice into `arena_03` & `arena_04`, 128 BPM):**
  > `1998 Sega Saturn and Japanese PlayStation arcade fighting-game battle music, high-energy Shibuya-kei acid jazz-funk fusion, 128 BPM, punchy slap electric bassline, bright percussive Fender Rhodes and Wurlitzer electric piano stabs, tight crisp breakbeat funk drums with snappy snare and funky hi-hat work, playful retro funk brass horn hits and lively jazz-funk solo trade-offs, goofy upbeat slapstick showdown energy, warm late-90s arcade synth sparkle, distinct high-energy groove sections at a steady constant tempo with no long quiet intros, purely instrumental, no vocals, no rock guitars, no heavy metal drums`
* **3. `raw_music/arena_batch_2.mp3` (Slice into `arena_05`, 134 BPM):**
  > `1998 Japanese PlayStation and Dreamcast arcade showroom showdown theme, upbeat Shibuya-kei funk-fusion and acid jazz breakbeat, 134 BPM, nimble slap-and-pop electric bassline, sparkling Rhodes electric piano chord stabs, crisp tight funk drum break with lively snare ghost notes and tambourine shimmer, punchy synchronized retro brass stabs and playful vibraphone or horn solo runs, cheeky high-stakes neon arcade energy, warm analog console mix, steady driving loopable rhythm with no long ambient intros, purely instrumental, no vocals, no rock guitars, no heavy metal drums`
* **4. `raw_music/boss_02.mp3` (Slice into `boss_02`, 136 BPM):**
  > `1998 Japanese PlayStation and Sega Saturn arcade boss-battle theme, urgent playful Shibuya-kei jazz-funk fusion, 136 BPM, driving syncopated slap electric bass riff, dramatic punchy retro funk brass section stabs, bright staccato Fender Rhodes and clavinet chords, fiery jazz-funk brass or electric piano solo flourishes, crisp energetic funk-fusion drum fills with tight snare and subtle cowbell accents, mischievous late-90s cartoon supervillain showdown intensity, warm analog arcade punch, tight loopable groove without long ambient intros, purely instrumental, no vocals, no rock guitars, no heavy metal drums`
* **5. Four Short Stingers (matching `stinger_fusion`'s 1998 Sega Saturn / PlayStation arcade DNA):**
  * `raw_music/stinger_star_discovery.mp3`: `Short 3-second 1998 Sega Saturn and Japanese PlayStation arcade rare-item discovery fanfare, sparkling vibraphone and bright Fender Rhodes electric piano ascending cascade with crisp retro funk brass accent resolving on a shimmering warm major-9th chime, joyful and crisp, purely instrumental, no vocals, no rock guitars`
  * `raw_music/stinger_victory.mp3`: `Short 3-second 1998 Japanese PlayStation and Gran Turismo arcade win fanfare, crisp snare drum fill into punchy celebratory retro funk brass horn chord and sunny Fender Rhodes major-9th flourish with bright ride cymbal shimmer, upbeat and victorious, purely instrumental, no vocals, no rock guitars`
  * `raw_music/stinger_defeat.mp3`: `Short 3-second 1998 Japanese PlayStation arcade try-again defeat jingle, playful comedic descending muted retro brass and warm muted electric bass motif over dusty Fender Rhodes minor-9th chord with a soft brushed snare tap, cheeky and goofy rather than sad, purely instrumental, no vocals, no rock guitars`
  * `raw_music/stinger_tier_up.mp3`: `Short 3.5-second 1998 Sega Saturn and PlayStation arcade rank-up fanfare, bouncy slap-bass pickup into ascending bright Fender Rhodes chords, triumphant punchy retro funk brass stabs, and sparkling vibraphone resolve on a warm major-9th chord, satisfying and upbeat, purely instrumental, no vocals, no rock guitars`

### Channel 2 — CC0 Foley Pack / Paid Audio API (~24 Dry Cartoon Foley One-Shots)
Place raw WAV/MP3 one-shots in `raw_sfx/` and batch-master into `assets/audio/sfx/` (`< 1.0s`, `-14 LUFS`, dual `.webm` + `.m4a`, `0–1ms` fade-in to preserve crisp transients):
* **UI (8):** `ui_tap`, `ui_nav`, `ui_slot`, `ui_unslot`, `ui_denied`, `ui_coin`, `ui_buy`, `ui_tape_rip`
* **Forge (3):** `forge_bellows`, `forge_anvil_clang`, `forge_anvil_star`
* **Combat (13):** `hit_whack`, `hit_crit`, `hit_boom`, `hit_zap`, `hit_splash`, `hit_slime`, `hit_freeze`, `hit_honk`, `hit_laser`, `parry_clang`, `shield_block`, `shatter_crash`, `ko_bell`

---

## 2. Implementation Tasks

### D1. Mastering Tool Upgrade, `forge_01` Replacement, New Loops, Stingers & `src/music.js` Fixes
* **Files:** `tools/master_audio.mjs`, `src/music.js`, `src/game.js`, `src/battle.js`, `verify.ps1`, `playtest/playtest_full.mjs`
* **Changes:**
  1. **`tools/master_audio.mjs`:**
     * **Keep** `--full`, `--start`, `--duration`, and `--tail` intact (required for both full-length ambient tracks and bar-sliced battle loops).
     * Add an `--sfx` mode/preset: defaults to `--lufs -14`, `--tp -1.0`, `--tail 0`, `--fade-in 0.001`, `--fade-out 0.012`, optional `--mono` flag (mono 64k Opus / 96k AAC cuts SFX size in half with crisp mono-safe transients), and full duration probe without requiring `--duration`.
  2. **Master Audio Tracks:**
     * Re-master `raw_music/forge_01.*` (`--full`) to replace `assets/audio/forge_01.{webm,m4a}`.
     * Master `arena_03`, `arena_04`, `arena_05`, `boss_02` (bar-aligned seamless loops) into `assets/audio/`.
     * Master `stinger_star_discovery`, `stinger_victory`, `stinger_defeat`, `stinger_tier_up` into `assets/audio/`.
  3. **`src/music.js`:**
     * **Fix Boss Looping Bug (line 520):** Change `shouldLoop` to `targetState === "battle" || targetState === "boss" || targetState === "victory"`.
     * **Generalize PCM RAM Pruning (`pruneBufferCache`):** Replace ambient-only pruning so *all* music pools (`ambient`, `battle`, `boss`, `victory`) evict decoded `AudioBuffer`s not currently playing, pending, queued as `nextId`, or saved in `ambientResume` (keep tiny stingers permanently cached).
     * **Register New Loops:** Update `OPTIONAL_SLOTS` to:
       * `battle: ["arena_02", "arena_03", "arena_04", "arena_05"]`
       * `boss: ["boss_01", "boss_02"]`
     * **Register New Stingers Safely:** Add `OPTIONAL_STINGERS = { starDiscovery: "stinger_star_discovery", victory: "stinger_victory", defeat: "stinger_defeat", tierUp: "stinger_tier_up" }` auto-registered into `MANIFEST.stingers` when present in `window.__SWF_BUILD__.audioFiles` (prevents `verify.ps1` failures before all 4 files land, and pre-decodes them in `prefetchSecondaryAssets()`).
     * **Crossfade Test Helper:** Expose a tiny `debugSeekNearEnd(secRemaining)` method on `Music` (used only by `playtest_full.mjs`) so `ambientCrossfadeRMS` doesn't stall for 3 minutes once `forge_01` is full-length.
  4. **Stinger Wiring (`src/game.js` & `src/battle.js`):**
     * **Victory coordination (`src/battle.js` ~line 3304):** When `stinger_victory` is available, play `Music.playStinger("victory", -5)` instead of `SFX.victoryFanfare()` and pass a slightly longer stagger (`~1.2s`) into `Music.setState("victory")` so the fanfare and victory loop hand off cleanly without clashing. Fall back to `SFX.victoryFanfare()` offline/when missing.
     * **Defeat (`src/battle.js` ~lines 3330, 3364):** Play `Music.playStinger("defeat", -6)` when available, falling back to `SFX.defeat()`.
     * **Star Discovery (`src/game.js` ~line 4328) & Tier Up (`src/game.js` ~lines 1539, 2309, 3124, 4031, 5473):** Play `Music.playStinger("starDiscovery", -5)` / `Music.playStinger("tierUp", -5)` when available, falling back to `SFX.starDiscovery()` / `SFX.tierUp()`.
  5. **`playtest/playtest_full.mjs`:** Update `ambientCrossfadeRMS` to call `Music.debugSeekNearEnd(6.5)` if remaining time exceeds `20s`, keeping Playwright runtime fast even with all ~3-minute ambient tracks.

### D2. Sampled Foley Loader in `src/sfx.js` + Build & Verification Wiring
* **Files:** `src/sfx.js`, `build.ps1`, `verify.ps1`, `tools/verify_sfx.mjs`
* **Changes:**
  1. **`build.ps1`:**
     * Scan `assets\audio\sfx\` for `.webm`/`.m4a` files and emit `sfxFiles: [...]` inside `window.__SWF_BUILD__` (alongside `audioFiles`).
     * Copy `assets\audio\sfx\*.webm` and `*.m4a` into `dist\assets\audio\sfx\`.
     * *(Note: `Get-DirectoryContentHash` is already `-Recurse` and `sw.js` already caches `/assets/audio/`, so PWA cache-busting and cache-first serving work automatically.)*
  2. **`src/sfx.js` — Sample Cache & Playback Engine:**
     * Reuse the Opus/AAC codec probe (`canPlayType('audio/webm; codecs="opus"') ? ".webm" : ".m4a"`).
     * Gate all fetches on `window.__SWF_BUILD__.sfxFiles` (and skip on `file:` protocol or when `typeof fetch !== "function"`) so missing samples **never trigger a 404** and `tools/verify_sfx.mjs` runs cleanly against the synth fallback.
     * Preload/decode SFX lazily in small batches after `unlockAudio()` (prioritizing UI + Forge samples first, then Combat samples) so boot time is unaffected.
     * Add `playSample(id, opts)` returning `true` if played from decoded `AudioBuffer`, `false` if unavailable (triggering the existing synth fallback):
       * Supports `vol` (default `0.75`), `pitch` (default `1.0`), `jitter` (default `0.04` → ±4% `playbackRate`), `pan`, `delay`, `lowpassHz` (respects `voiceMod.pan`, `voiceMod.pitchMult`, `voiceMod.volMult`, `voiceMod.lowpassHz` for muffled/distant hits).
       * Routes `BufferSource → optional BiquadFilter → GainNode → connectOut(c, gain, pan)` through `sfxPreGain → sfxComp → sfxGain → masterGain → masterLimiter`.
  3. **`src/sfx.js` — Cue Mapping & DSP Guardrails:**
     * **UI:** `tap → ui_tap`, `nav → ui_nav`, `slot → ui_slot` (**keep `allowSlotSwitch(c)` 45ms anti-mash guard + `vibrate(14)` + slot pitch `1.0 / 1.122` and pan `-0.12 / +0.12`**), `unslot → ui_unslot` (**keep `allowSlotSwitch(c)` + `vibrate(8)`**), `denied → ui_denied`, `coin → ui_coin`, `shopBuy → ui_buy`, `tapeAttach → ui_tape_rip`.
     * **Forge:** `forgeWindup → forge_bellows` (register handle in `forgeWindupHandles` so `stopForgeWindup()` fades it cleanly on skip!), `forge(false) → forge_anvil_clang` + `ui_tape_rip`, `forge(true) → forge_anvil_star`.
     * **Combat & Weapon Effects (`SFX.effect(kind)` — all 16 explicitly mapped):**
       * Direct samples (8): `whack → hit_whack`, `boom → hit_boom`, `zap → hit_zap`, `water → hit_splash`, `slime → hit_slime`, `freeze → hit_freeze`, `honk → hit_honk`, `laser → hit_laser`.
       * Sample + pitch/filter or synth hybrid (8): `sticky → hit_slime` (pitch `1.18`), `ink → hit_splash` (pitch `1.22`); keep expressive bespoke synth for `poof`, `twang`, `slip`, `glitter`, `sonic`, `void` (so none lose personality).
       * **Crit & Special Impacts:** `crit → hit_crit` scheduled at `delay = 0.032` (preserving the 32ms anticipation pocket + `duckMusic(-7.5)` + `vibrate` + optional bouncy/stagger/superEffective accents), `parry / deflect → parry_clang`, `shieldBlock / ironBrace → shield_block`, `shatter → shatter_crash`, `koImpact("WIN") → ko_bell` + `duckMusic(-7)`.
  4. **`verify.ps1` & `tools/verify_sfx.mjs`:**
     * Add a check in `verify.ps1` ensuring every file in `assets/audio/sfx/` has both `.webm` and `.m4a` and is synced to `dist/assets/audio/sfx/` (and verifying `forge_01` + any added loops/stingers).
     * Keep `tools/verify_sfx.mjs` green on the offline synth fallback, and add a sanity check verifying `SFX.hasSample` / `playSample` gracefully returns `false` without throwing when `fetch` is unavailable.

---

## 3. Verification Gates (Sub-Plan D)

```powershell
powershell -ExecutionPolicy Bypass -File .\build.ps1
powershell -ExecutionPolicy Bypass -File .\verify.ps1
node tools/verify_sfx.mjs
node playtest/playtest_full.mjs
```

**Additional Acceptance Checks:**
* `assets/audio/forge_01.{webm,m4a}` duration is `>= 140s` (replacing the `41.30s` track).
* `boss_01` / `boss_02` have `src.loop === true` when entering a boss fight.
* Zero `404` / `requestfailed` errors in `playtest_full.mjs` for `/assets/audio/` and `/assets/audio/sfx/`.
* Both `index.html` (`file://` synth fallback) and `dist/index.html` (`http://` sampled foley + music) play cleanly without clipping or console errors.
