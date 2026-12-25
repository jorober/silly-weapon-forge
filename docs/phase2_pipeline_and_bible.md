# Silly Weapon Forge — Phase 2 Pipeline, Live HD Integration & 90-Recipe Art Bible

> [!IMPORTANT]
> **Nano Banana 3 Quota Hit (HTTP 429):** When launching Wave 1 Batch A (`bat+pen`), Nano Banana 3 returned `ResourceExhausted (HTTP 429)` with a quota reset timer of **`4h39m0s`**. No retries were burned. Rather than waiting idle, the entire **64-bit HD cutout pipeline, live game integration, Art Lightbox, and full 90-recipe Comedy Art Bible** are now built, verified, and live with the first **2 HD weapons** today so the remaining 88 Star Recipes can drop straight in once quota resets.

---

## Dark-UI Transparent Cutout QA (LIVE in `index.html`)

Both verified **Lush 64-Bit Neo-Arcade HD Pixel Art** sprites were processed through [pack_hd_weapons.ps1](file:///C:/Users/Josh/.gemini/antigravity/scratch/silly-weapon-forge/tools/pack_hd_weapons.ps1) — removing the flat `#F6F3EC` backdrop, clearing enclosed cream pockets (nunchuck chain links & leaf blower handle loop), stripping disconnected dark floor shadows (`shadowPxRemoved=9283` and `7358`), snapping crisp `128×128` pixel-art alpha edges, and rendering zero halo against the real dark game card palette:

![Dark-UI Cutout QA](C:/Users/Josh/.gemini/antigravity/brain/a4192457-0c45-43ac-a9bd-93ebe1e3267e/phase2_wave1_dark_qa_sheet.png)

- **Tier 1 Starter (craftable immediately for 0 coins!):** `cushion+nunchucks` — **Pillow-Chucks** (`12.8 KB` transparent PNG)
- **Tier 3 Flagship:** `chicken+leafblower` — **Hurricane Chicken Cannon** (`14.0 KB` transparent PNG)

---

## What Is Now Live & Verified in `silly-weapon-forge`

| Area | File(s) | Upgrade |
| :--- | :--- | :--- |
| **Cutout & Packer Pipeline** | [pack_hd_weapons.ps1](file:///C:/Users/Josh/.gemini/antigravity/scratch/silly-weapon-forge/tools/pack_hd_weapons.ps1) | Zero-dependency PowerShell 5.1 + `.NET System.Drawing` cutter, interior pocket cleaner, shadow stripper, `128×128` PNG resizer, `src/hd_weapons.js` base64 bundler, and Dark-UI QA contact sheet generator |
| **Bundled HD Art Data** | [hd_weapons.js](file:///C:/Users/Josh/.gemini/antigravity/scratch/silly-weapon-forge/src/hd_weapons.js) | `HD_WEAPON_ART` map (`36.1 KB` total for 2 HD weapons; ~1.5 MB estimated at all 90!) |
| **Renderer & Dex Previews** | [fusion_renderer.js](file:///C:/Users/Josh/.gemini/antigravity/scratch/silly-weapon-forge/src/fusion_renderer.js) | Preloads HD PNGs; renders native `128×128` inside `144×144` Star glow snapshots (no blank-canvas caching race) + smooth downscale in the Arena while keeping crisp pixel FX overlays |
| **Forge Preview & Zoom Lightbox** | [template.html](file:///C:/Users/Josh/.gemini/antigravity/scratch/silly-weapon-forge/src/template.html), [styles.css](file:///C:/Users/Josh/.gemini/antigravity/scratch/silly-weapon-forge/src/styles.css), [game.js](file:///C:/Users/Josh/.gemini/antigravity/scratch/silly-weapon-forge/src/game.js) | Larger `144×144` Forge canvas (`108×108` display), `68×68` Dex thumbnails with golden glow border on HD Star Recipes, and a **Tap-to-Zoom Weapon Art Lightbox** (`224×224` showcase) from either the Forge modal or any discovered Dex card |
| **Dummy Arena** | [arena.js](file:///C:/Users/Josh/.gemini/antigravity/scratch/silly-weapon-forge/src/arena.js) | Scales HD weapons `1.25×` during animated swings/beams so sight-gag details stay unmistakable |
| **Build & Verify** | [build.ps1](file:///C:/Users/Josh/.gemini/antigravity/scratch/silly-weapon-forge/build.ps1), [verify.ps1](file:///C:/Users/Josh/.gemini/antigravity/scratch/silly-weapon-forge/verify.ps1) | Single-file offline [index.html](file:///C:/Users/Josh/.gemini/antigravity/scratch/silly-weapon-forge/index.html) rebuilt cleanly at **`423.5 KB`** (13 JS modules, zero external deps). All checks pass including the new `HD_WEAPON_ART` validation check! |

---

## Wave 1 Queue (Next 10 Flagships Ready to Generate After Quota Reset)

Every single one of the **90 Star Recipes** now has a bespoke comedic sight-gag brief documented in **[weapon_art_bible.md](file:///C:/Users/Josh/.gemini/antigravity/scratch/silly-weapon-forge/docs/weapon_art_bible.md)** (organized across Waves 1–6 by tier). Here are the next 10 flagships queued for Wave 1:

1. **`bat+pen` — Ink-Slugger Bat (T1):** Oak bat fused into a giant leaky clicky ballpoint pen with a royal-blue plunger pommel, taped pocket clip, sloshing blue ink barrel, and exploding nib.
2. **`hairbobble+rocks` — Pebble Popper Slingshot (T1):** Forked branch slingshot strung with a giant puffy hot-pink/lavender scrunchie, tiny star hair-clip, taped spare pebbles, and a grumpy giant rock pulled taut.
3. **`banana+bat` — Potassium Grand-Slam (T1):** Colossal ripe banana barrel taped to a wooden bat handle with three flared peels forming a medieval sword crossguard.
4. **`cushion+rocks` — Suspiciously Heavy Pillow (T1):** Innocent cloud-and-star sleepover pillow sagging under three jagged boulders poking through a duct-taped ripping bottom seam.
5. **`bat+chicken` — Squawk-Slugger 3000 (T2):** Screaming rubber chicken brutally duct-taped lengthwise down a baseball bat barrel with dangling orange feet and squawk rings.
6. **`pan+toaster` — Breakfast Battle Cannon (T2):** Chrome two-slot toaster bolted onto a cast-iron skillet shield-cannon firing two butter-melting toast slices while a tiny egg sizzles on the pan rim.
7. **`firework+toaster` — Pop-Tart ICBM Launcher (T3):** Chrome toaster missile pod with bottle rockets taped to its flanks blasting two pink-frosted sprinkled breakfast-tart rockets.
8. **`boxingglove+springcoil` — Acme Haymaker Extender (T3):** Oversized crimson boxing glove launching on a wildly stretched steel accordion spring from a taped pistol grip.
9. **`freezegun+slushie` — Absolute Brainfreeze Ray (T4):** Retro freeze blaster topped with an upside-down blue/pink crushed-ice slushie cup and bendy straw looping into an icicle-lined barrel.
10. **`lightninghammer+pan` — Thor's Breakfast Clang (T5):** Mighty storm hammer whose head is an electrified cast-iron skillet cheerfully sizzling a sunny-side egg and wavy bacon strips mid-strike.

*(Check [weapon_art_bible.md](file:///C:/Users/Josh/.gemini/antigravity/scratch/silly-weapon-forge/docs/weapon_art_bible.md) for Waves 2–6 covering the other 78 Star Recipes — feel free to tweak any gag with your nephew before we render!)*

---

## One-Command Drop-In Workflow After Quota Resets

Once the quota clears, generating new weapons saves straight into `assets/hd_weapons_raw/<pairKey>.jpg` and packs into the game with:

```powershell
powershell -ExecutionPolicy Bypass -File .\tools\pack_hd_weapons.ps1
powershell -ExecutionPolicy Bypass -File .\build.ps1
powershell -ExecutionPolicy Bypass -File .\verify.ps1
```
