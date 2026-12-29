# Silly Weapon Forge — Background Video Generation Prompts

This guide provides ready-to-copy **image-to-video / video-to-video prompts** and the **exact reference GIFs** to upload so every generated background MP4 matches the game's cozy storybook workshop style and preserves its humorous, looping animations.

---

## Global Settings & Upload Instructions

- **Aspect Ratio & Resolution:** `9:16` vertical, **rendered from scratch in crisp, clean Mobile HD (`720×1280`, 2× Retina)** — sharp on mobile screens while staying lightweight for mobile game bundling. Do **not** simply upscale the old `360×640` reference GIF or preserve its compression/dithering. *(If your generator outputs `1080×1920`, that's also fine — `tools/export_backgrounds.mjs` can scale down cleanly to `720×1280`.)*
- **Duration & Seamless Loop:** `3–5 seconds`, **strictly seamless loop** — the final frame must match the starting frame in lighting, pose, and motion phase (e.g., pendulum/sway cycles return to start, particles flow continuously) with zero jump cuts, pops, or freezes.
- **Camera & Framing Lock (No Zoom):** Strictly **locked-off static tripod camera** with **fixed framing and focal length** — zero zoom-in, zero push-in, zero pull-out, zero Ken Burns effect, zero pan, zero tilt, and zero camera shake. All peripheral walls, arches, rooflines, and floor edges must stay completely stationary.
- **Reference Upload (Style & Motion Guide Only):** Upload the **Reference GIF** listed for each scene as a **visual style, composition, and animation guide** — instruct the generator to **re-render the scene cleanly from scratch in HD** without any GIF grain, dithering, or low-res artifacts.
  - *Tip:* If your video generator only accepts a static start-frame image instead of an animated `.gif`, upload the listed **Static Still Fallback** (`assets/webp/bg/*_still.webp`) instead — the prompt describes every motion to animate from that frame.
- **After Generating:** Save the resulting MP4s in `assets/` (e.g., `landing_video.mp4`, `forge_video.mp4`, `shop_video.mp4`, `arena_video.mp4`, `dex_video.mp4`). `tools/export_backgrounds.mjs` already supports reading `.mp4` sources (as configured for `forge_video.mp4`) to bake `assets/webp/bg/*_anim.webp`.

---

## 1. Landing Screen — Cozy Hut Exterior (`landing`)

- **Reference GIF to Upload:** [landing page.gif](file:///c:/Users/Josh/.gemini/antigravity/scratch/silly-weapon-forge/assets/landing%20page.gif) *(360×640, 30 frames, 3.0s)*
- **Static Still Fallback:** [landing_still.webp](file:///c:/Users/Josh/.gemini/antigravity/scratch/silly-weapon-forge/assets/webp/bg/landing_still.webp)
- **Target Output:** `assets/landing_video.mp4` → `assets/webp/bg/landing_anim.webp`

### Prompt
```text
Recreate and render this cozy medieval blacksmith hut night scene completely from scratch in crisp, clean, high-definition (720×1280 mobile HD) 2.5D hand-painted storybook illustration style — use the uploaded reference ONLY for layout, colors, cozy lighting, and animation timing, NOT its low-resolution pixels or GIF grain. Strictly locked-off static tripod camera with fixed framing — zero zoom, zero push-in, zero pull-out, zero pan, zero shake. Keep the roofline, chimney, cobblestone edges, and hut silhouette pixel-locked in place.

Create a seamless, continuous 4-second HD loop where the final frame returns smoothly to the exact starting pose and lighting:
1. Humorous centerpiece: The bright yellow rubber chicken sticking out of the wooden rain barrel on the right wobbles, bobs up and down, and tilts its head side-to-side comically in a smooth cyclical rhythm that returns to its starting pose at the end of the loop.
2. Hanging wooden sign: The "Crazy Weapon Forge" wooden sign on the wrought-iron bracket on the left sways gently back and forth in a full, even pendulum cycle.
3. Chimney & hearth: Soft grey smoke curls steadily upward out of the stone chimney with tiny glowing orange embers drifting continuously into the starry sky.
4. Cozy lighting: Warm golden firelight from inside the open arched doorway and diamond-paned window flickers softly across the clean, detailed stone porch and cobblestones, while distant stars twinkle subtly.

Negative constraints: NO GIF dithering, NO film grain, NO compression artifacts, NO color banding, NO low-res blur, NO camera zoom, NO push-in, NO dolly, NO pan, NO tilt, NO camera shake, NO freeze frames, NO abrupt loop cut or reset.
```

---

## 2. Forge Screen — Hearth & Silly Wall Rack (`forge`)

- **Reference GIF to Upload:** [forge.gif](file:///c:/Users/Josh/.gemini/antigravity/scratch/silly-weapon-forge/assets/forge.gif) *(360×640, 30 frames, 3.0s)*
- **Static Still Fallback:** [forge_still.webp](file:///c:/Users/Josh/.gemini/antigravity/scratch/silly-weapon-forge/assets/webp/bg/forge_still.webp)
- **Existing Video Reference:** [forge_video.mp4](file:///c:/Users/Josh/.gemini/antigravity/scratch/silly-weapon-forge/assets/forge_video.mp4)
- **Target Output:** `assets/forge_video.mp4` → `assets/webp/bg/forge_anim.webp`

### Prompt
```text
Recreate and render this cozy stone forge workshop interior completely from scratch in crisp, clean, high-definition (720×1280 mobile HD) 2.5D hand-painted storybook style — use the uploaded reference ONLY for layout, colors, cozy lighting, and animation timing, NOT its low-resolution pixels or GIF grain. Strictly locked-off static tripod camera with fixed framing — zero zoom, zero push-in, zero pull-out, zero pan, zero shake. Keep the stone fireplace arch, ceiling beams, foreground barrels, and cobblestone edges completely stationary.

Create a seamless, continuous 4-second HD loop where the final frame matches the starting state smoothly:
1. Roaring hearth: The wood fire inside the stone arch dances and crackles in a smooth, continuous loop, sending a steady stream of glowing orange sparks and embers rising up the stone chimney.
2. Humorous prop sway: On the left wooden pegboard, the hanging yellow rubber chicken and red boxing glove sway and bob slightly in a gentle, cyclical rhythm in the warm rising heat draft (alongside the broadsword and baseball bat); on the right wall, the cast-iron frying pan and red toilet plunger stay grounded with subtle firelight glints.
3. Cozy atmosphere: Warm golden firelight flickers smoothly across the crisp stone bricks, wooden beams, and cobblestone floor, with tiny dust motes drifting lazily through the warm diagonal light rays from the upper right.

Negative constraints: NO GIF dithering, NO film grain, NO compression artifacts, NO color banding, NO low-res blur, NO camera zoom, NO push-in, NO dolly, NO pan, NO tilt, NO camera shake, NO freeze frames, NO abrupt loop cut or reset.
```

---

## 3. Shop Screen — Lantern-Lit Contraption Shelves (`shop`)

- **Reference GIF to Upload:** [shop.gif](file:///c:/Users/Josh/.gemini/antigravity/scratch/silly-weapon-forge/assets/shop.gif) *(360×640, 30 frames, 3.0s)*
- **Static Still Fallback:** [shop_still.webp](file:///c:/Users/Josh/.gemini/antigravity/scratch/silly-weapon-forge/assets/webp/bg/shop_still.webp)
- **Target Output:** `assets/shop_video.mp4` → `assets/webp/bg/shop_anim.webp`

### Prompt
```text
Recreate and render this cozy medieval curiosity shop shelves scene completely from scratch in crisp, clean, high-definition (720×1280 mobile HD) 2.5D hand-painted storybook style — use the uploaded reference ONLY for layout, colors, cozy lighting, and animation timing, NOT its low-resolution pixels or GIF grain. Strictly locked-off static tripod camera with fixed framing — zero zoom, zero push-in, zero pull-out, zero pan, zero shake. Keep all three wooden shelves, stone walls, crates, barrels, and floor edges completely stationary.

Create a seamless, continuous 4-second HD loop where every pendulum and bounce returns smoothly to its starting pose:
1. Swinging lanterns: The three hanging brass candle lanterns suspended from chains at the top sway gently in a synchronized pendulum cycle (returning to the exact starting angle at the end of the loop), their candle flames flickering warmly across the shelves.
2. Humorous shelf life: On the top shelf, the silver disco ball glints and shimmers softly beside the horseshoe magnet, hot sauce, whoopee cushion, yo-yo, and banana. On the middle shelf, the toast in the chrome toaster gives a tiny playful cyclical bob next to the traffic cone, megaphone, nunchucks, yellow rubber ducky, and blue frisbee. On the bottom shelf, the yellow rubber chicken leaning against the red boxing gloves wobbles subtly beside the firework rocket, rolling pin, watering can, and "?" crate.
3. Atmospheric dust: Tiny warm golden dust motes float gently in a continuous flow through the cozy candlelight.

Negative constraints: NO GIF dithering, NO film grain, NO compression artifacts, NO color banding, NO low-res blur, NO camera zoom, NO push-in, NO dolly, NO pan, NO tilt, NO camera shake, NO freeze frames, NO abrupt loop cut or reset.
```

---

## 4. Battle Arena — Starry Courtyard & Training Dummy (`battle`)

- **Reference GIF to Upload:** [arena.gif](file:///c:/Users/Josh/.gemini/antigravity/scratch/silly-weapon-forge/assets/arena.gif) *(360×640, 30 frames, 3.0s)*
- **Static Still Fallback:** [battle_still.webp](file:///c:/Users/Josh/.gemini/antigravity/scratch/silly-weapon-forge/assets/webp/bg/battle_still.webp)
- **Target Output:** `assets/arena_video.mp4` → `assets/webp/bg/battle_anim.webp`

### Prompt
```text
Recreate and render this cozy medieval stone battle courtyard night scene completely from scratch in crisp, clean, high-definition (720×1280 mobile HD) 2.5D hand-painted storybook style — use the uploaded reference ONLY for layout, colors, cozy lighting, and animation timing, NOT its low-resolution pixels or GIF grain. Strictly locked-off static tripod camera with fixed framing — the foreground stone archway, battlements, and cobblestone floor edges must remain 100% stationary with zero zoom, zero push-in, zero pull-out, zero pan, zero drift, and zero shake.

Create a seamless, continuous 4-second HD loop where the final frame returns smoothly to the exact starting state:
1. Blazing torches: All three wall-mounted torches (left arch pillar, right arch pillar, and center back wall) burn with lively flickering flames in a smooth loop, sending glowing orange sparks and soft wisps of smoke drifting continuously up into the starry night sky.
2. Rippling banners: The three colorful medieval pennants (red, yellow, and teal) strung across the courtyard ripple and sway gently in a smooth, cyclical night breeze.
3. Humorous courtyard details: The chubby stitched burlap training dummy on its wooden tripod stand on the right gives a slight, comical cyclical wobble/bounce as if recently bonked, while the yellow rubber chicken hanging on the left back wall sways subtly beside the red boxing glove, sword, and baseball bat.

Negative constraints: NO GIF dithering, NO film grain, NO compression artifacts, NO color banding, NO low-res blur, NO camera zoom, NO push-in, NO dolly, NO pan, NO tilt, NO camera drift, NO camera shake, NO freeze frames, NO abrupt loop cut or reset.
```

---

## 5. Dex / Archive — Candlelit Trophy Alcove (`dex`)

- **Reference GIF to Upload:** [dex.gif](file:///c:/Users/Josh/.gemini/antigravity/scratch/silly-weapon-forge/assets/dex.gif) *(360×640, 30 frames, 3.0s)*
- **Static Still Fallback:** [dex_still.webp](file:///c:/Users/Josh/.gemini/antigravity/scratch/silly-weapon-forge/assets/webp/bg/dex_still.webp)
- **Target Output:** `assets/dex_video.mp4` → `assets/webp/bg/dex_anim.webp`

### Prompt
```text
Recreate and render this cozy medieval trophy alcove and archive scene completely from scratch in crisp, clean, high-definition (720×1280 mobile HD) 2.5D hand-painted storybook style — use the uploaded reference ONLY for layout, colors, cozy lighting, and animation timing, NOT its low-resolution pixels or GIF grain. Strictly locked-off static tripod camera with fixed framing — zero zoom, zero push-in, zero pull-out, zero pan, zero shake. Keep the flanking wooden bookcases, timber ceiling beams, stone arch, and cobblestone floor edges completely stationary.

Create a seamless, continuous 4-second HD loop with no freezes, jumps, or lighting pops:
1. Flickering candles: The five melted dripping wax candles along the stone ledge flicker smoothly with lively, warm golden flames, casting soft, even dancing light across the crisp stone arch.
2. Gleaming trophies: Warm candlelight glints and shimmers softly across the two large golden trophy cups, the three mounted trophy shields, and the ribboned medal inside the alcove.
3. Cozy archive atmosphere: Tiny golden embers and dust motes drift lazily upward in a continuous, unbroken flow through the warm glow.

Negative constraints: NO GIF dithering, NO film grain, NO compression artifacts, NO color banding, NO low-res blur, NO camera zoom, NO push-in, NO dolly, NO pan, NO tilt, NO camera shake, NO freeze frames, NO abrupt loop cut or reset.
```
