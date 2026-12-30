# Thematic SFX Improvement Plan (v6.1)

> **Audited Source:** [`src/sfx.js`](file:///c:/Users/Josh/.gemini/antigravity/scratch/silly-weapon-forge/src/sfx.js) (1,603 lines, procedural Web Audio synthesizer)  
> **Companion Bible:** [`docs/audio_and_feel_bible.md`](file:///c:/Users/Josh/.gemini/antigravity/scratch/silly-weapon-forge/docs/audio_and_feel_bible.md)  
> **Mix Constraints (PRESERVE):** Integrated loudness **`-18 LUFS`**, true-peak ceiling **`<= -1.0 dBTP`**, master bus `sfxPreGain (+1.0 dB) -> sfxComp (-14 dB, 4:1) -> sfxVolGain (slider^2) -> masterGain -> masterLimiter (-1.5 dB, 20:1)`.

---

## 1. Aesthetic Identity Shift

The current `src/sfx.js` still leans heavily on **generic retro arcade bleeps** (`square` / `triangle` pitch chirps like `tap()`, `nav()`, `slot()`, `unslot()`). v6's visual identity is **Saturday-Morning Cartoon + Backyard-DIY Junk-Drawer Workshop** (banged-up cast-iron anvil, duct tape, plastic forks, rubber chickens, heavy toggle switches, and slapstick comic impacts).

### Core Sonic Pillars
1. **Tactile & Physical First:** Every tap, slot, or switch should suggest a real physical material — cast iron, oak workbench, spring steel, stiff cardboard, rubber, or duct tape.
2. **Heavy Mechanical Weight in the Forge:** Workbench actions should feel *chunky and gratifying* — spring-loaded clamps, sliding iron detents, and solid workshop *thunks* rather than hollow sine chirps.
3. **Comedic Slapstick Contrast in Combat:** Pair crisp woody/metallic transient impacts with brief elastic cartoon accents (spring boing, hollow coconut/pan bonk, kazoo squawk, tape rip) without ever fatiguing mobile speakers.
4. **Mobile Speaker Clarity:** Focus weight in `110Hz–280Hz` (warm body that reads on phone micro-speakers via 2nd/3rd harmonics) + crisp click/snap transients in `1.8kHz–4.2kHz`, keeping sub-energy below `70Hz` tightly high-passed or short (`<= 60ms`) so headroom stays clean.

---

## 2. Featured Deep-Dive: Heavy, Thunky Mechanical Forge Slot & Unslot Switches

Currently (`src/sfx.js:513-530`):
- `slot(slotIdx)` plays a light rising `triangle` (`270 -> 540Hz`) + `square` chirp (`540 -> 760Hz`). It sounds like an old menu blip, not dropping a bowling ball or duct-tape wrench onto a heavy iron forge bench.
- `unslot()` plays a single descending `triangle` (`480 -> 240Hz`).

### Redesigned `SFX.slot(slotIdx)` — *Weighted Iron-Detent "KER-CHUNK"*
- **Character:** Heavy workshop clamp snapping shut onto a magnetic cast-iron dock. Slot 2 steps up `+2 semitones` (`pm = 1.122`) for subtle anticipatory tension ("ready to forge!"), panned slightly left (`-0.12`) for Slot 1 and right (`+0.12`) for Slot 2.
- **Layer Recipe (Total duration `~115ms`, mono-safe, haptic `14ms`):**
  1. **Transient Snap (`0ms`):** Short bandpass-filtered noise burst (`dur = 0.016s`, `freq = vary(2200 * pm, 0.04)`, `Q = 2.6`, `vol = 0.16`) — simulates physical switch lever contacting housing.
  2. **Heavy Body Thud (`0ms`):** Warm low-passed `triangle` + soft-clipped `sine` body (`f0 = vary(148 * pm, 0.03) -> f1 = vary(60 * pm, 0.03)`, `dur = 0.072s`, `vol = 0.24`, exponential ramp, low-pass `620Hz`) — delivers the satisfying **thunk**.
  3. **Magnetic Latch Lock Ping (`+28ms`):** Short inharmonic metallic detent ring via `fmBell(vary(680 * pm, 0.02), 1.53, 1.1, 0.075s, 0.095, 0.028, pan)` + crisp secondary `click` (`freq = 1040 * pm`, `dur = 0.014s`, `vol = 0.08`) — completes the tactile **`ker-CHUNK`** double-beat!
  4. **Spring-Ratchet Micro-Tail (`+46ms`):** Quiet high-passed noise tick (`dur = 0.022s`, `freq = 3600`, `Q = 2.2`, `vol = 0.038`) so the lever feels genuinely spring-loaded.

### Redesigned `SFX.unslot()` — *Spring-Release "KLACK-THWIP"*
- **Character:** Releasing a heavy spring latch that pops the part back off the bench.
- **Layer Recipe (Total duration `~95ms`, haptic `8ms`):**
  1. **Release Pawl Click (`0ms`):** Tight bandpass noise pop (`dur = 0.014s`, `freq = vary(1850, 0.05)`, `Q = 3.0`, `vol = 0.12`).
  2. **Metallic Latch Unhook (`0ms`):** Quick crisp `triangle` snap (`vary(920, 0.04) -> vary(420, 0.04)`, `dur = 0.038s`, `vol = 0.10`, low-pass `2400Hz`).
  3. **Downward Hollow Release Thump (`+18ms`):** Damped pitch drop (`vary(118, 0.04) -> vary(52, 0.04)`, `dur = 0.064s`, `vol = 0.16`, low-pass `480Hz`) — feels lifted & released rather than a flat descending beep.

---

## 3. Cue-by-Cue Audit & Redesign Matrix

| Domain | Function (`src/sfx.js`) | Current Issue | Target Saturday-Morning / Workshop Redesign |
| :--- | :--- | :--- | :--- |
| **UI** | `tap()` | Naked `square` chirp (`620->880Hz`) sounds harsh | Warm wooden peg *tok* (short LP-filtered triangle `340->190Hz` + 12ms wood transient noise `1900Hz`) |
| **UI** | `nav()` | Generic `triangle`+`sine` slide | Crisp cardboard-tab flip + subtle muted detent click (`±0.05` pitch vary) |
| **UI** | `open()` / `close()` | Clean triad chirps; lacks material | Toolbox hinge creak-pop (`open`: quick upward pneumatic pop + warm woody knock; `close`: dull padded latch thud) |
| **UI** | `denied()` | Harsh raw `sawtooth` buzz | Comedic rubber-duck / hollow wooden *bunk-bunk* (`240->140Hz`, `160->105Hz` damped low-pass) |
| **Forge** | `slot(slotIdx)` | Thin `triangle+square` chirp | **Heavy mechanical `ker-CHUNK` iron-detent switch** (recipe in §2) |
| **Forge** | `unslot()` | Flat descending `triangle` | **Spring-release `klack-thwip` latch release** (recipe in §2) |
| **Forge** | `randomize()` | 4-note `square` arp | Rapid wooden dice-cup / junk-drawer rattle (6 jittered low-pass woody clacks over `160ms` ending on a tiny bell) |
| **Forge** | `forgeWindup()` | Solid rising furnace swell | Add rhythmic leather **bellows *whoosh-puff*** pulses synced to the hearth coal breathing + rising pitch tension |
| **Forge** | `forge(isFuse)` | Strong FM clang & punch | Add crisp **duct-tape rip** (`0.09s` rising bandpass noise `1400->3800Hz`) on normal DIY crafts & sparkling brass-bell shimmer on Star/Fuse |
| **Forge** | `fusionReveal()` | Clean sci-fi FM bells | Layer cartoon cauldron *pop-bloop* + bubbling chime cascade leading into `stinger_fusion` |
| **Forge** | `tapeAttach()` | Good foundation | Emphasize real sticky **ZIIIP-thwap** vinyl tear envelope |
| **Dummy** | `dummyMaterial()` | Already differentiates materials | Boost comedic exaggeration (hollow tin *BONGG*, splashing bucket *GLORP*, toaster *DING!* on kill) |
| **Battle** | `strikeConfirm()` | Sharp arcade hit | Sync pitch/weight directly to weapon chassis (`heavy` = anvil thump, `spring` = coil boing, `silly` = squeak) |
| **Battle** | `crit()` | Good punch + sparkle | Add unmistakable `32ms` silence pre-transient pocket + cartoon brass horn/star-ping sting |
| **Battle** | `qteSelect()` | Clean differentiation | Mechanical **lever throw** click for Brace / Parry / Counter selector |
| **Battle** | `parryNode()` / `counterHit()` | Functional sine tones | Upgrade to tuned **cast-iron xylophone / wrench chimes** climbing pentatonically for combo excitement |
| **Battle** | `shatter()` | Glass break noise | Add tragic-funny **single bouncing spring coil** (`220->90Hz` damped FM wobble) after the ceramic/metal crash |
| **Battle** | `koImpact()` | Big punch | Layered comic boxing-bell **`DING-DING-DING!`** over deep bass impact + audience puff |
| **Shop** | `coin()` / `shopBuy()` | Classic chime | Brass cash-register **ka-CHING** drawer slide (noise rattle + bright dual bell harmonics `2093 + 2637Hz`) |

---

## 4. Bus Mixing, Headroom & QA Verification Spec
1. **Polyphony & Anti-Mash Guard:** Cap rapid UI/Forge `slot`/`unslot` spam at `<= 1` voice pair per `45ms` (prevent stacked `148Hz` thuds from pumping `sfxComp`).
2. **Peak & Loudness Guardrails:** Every redesigned cue MUST pass inside the existing `sfxComp (-14 dB, 4:1)` -> `masterLimiter (-1.5 dB, 20:1)` bus with:
   - Single-voice peak `<= 0.85` (`-1.4 dBFS`), combined peak `<= 0.89` (`-1.0 dBTP`).
   - Mean RMS matching current UI/Forge cues (`slot`/`tap` around `-22 dBFS` to `-18 dBFS` RMS during active burst; `forge` slam around `-14 dBFS` RMS).
3. **Implementation Rollout Phases:**
   - **Phase 1 (Immediate next pass):** Upgrade `slot()`, `unslot()`, `tap()`, `nav()`, `denied()`, and `randomize()` — highest tap frequency, instant tactile feel boost.
   - **Phase 2:** Upgrade `forgeWindup()` bellows pulses, `forge()` duct-tape rip, `shopBuy()` cash-register ka-ching, and `shatter()` cartoon spring coil.
   - **Phase 3:** Upgrade combat chassis-aware `strikeConfirm()`, tuned wrench-chime `parryNode()`/`counterHit()`, and `koImpact()` boxing-bell ring.
4. **Automated Verification Test:** Add an `OfflineAudioContext` / `AnalyserNode` check confirming zero `NaN` samples, peak `<= 0.90` on rapid 5× `slot(0)/slot(1)/unslot()` bursts, and positive `50–250Hz` body energy delta on the new `slot()` vs legacy `slot()`.
