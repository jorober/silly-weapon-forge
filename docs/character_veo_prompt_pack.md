# Silly Weapon Forge — Full-Body Character Sprite & Veo Animation Prompt Pack (16:9 Pipeline)

Complete end-to-end prompt pack for turning your existing bust/portrait character art into **16:9 full-body chroma-key anchor sprites** and animating **Neutral Idle**, **Winning Idle**, **Losing (Duress) Idle**, **Attack**, and **Recoil** clips in Veo / Google Flow — engineered for **fluid, high-frame-rate 24fps traditional hand-drawn 2D fighting-game animation** (rich continuous in-between frames, elastic knee-flex bounce, follow-through, and natural blinks — never stiff or stilted), while keeping limbs inside the frame, boots glued to the floor during idles, facing strictly locked, and zero comic impact bursts baked into the sprite.

---

## Step 0: What to Upload (Source Reference Roster)

Upload the character's existing portrait as your **visual identity reference** in Stage 1 (face, hair, outfit colors, line style):

- **Priority 1 — 6 Starter Heroes (Player — Face RIGHT):**
  - Source files: `assets/webp/avatar/hero_01_idle.webp` through `hero_06_idle.webp`
  - *(Pre-padded versions also in `playtest/veo_pack_inputs/hero_01_green.png` … `hero_06_green.png`)*
- **Priority 2 — 6 Shop Skins (Player — Face RIGHT):**
  - `skin_ducttape`, `skin_pirate`, `skin_knight`, `skin_ninja`, `skin_hazmat`, `skin_wizard`
  - Source files: `assets/webp/avatar/<id>_idle.webp` *(or `playtest/veo_pack_inputs/<id>_green.png`)*
- **Priority 3 — 20 Gate Bosses & Rivals (Rival — Face LEFT):**
  - `principal`, `chef`, `dj`, `scientist`, `butterscotch`, `alien`, `coach`, `knight`, `clown`, `ninja`, `grandma`, `pirate`, `collector`, `swimmer`, `goop`, `hank`, `penny`, `ronnie`, `wobble`, `zeke`
  - Source files: `assets/webp/customers/<id>.webp` *(or `playtest/veo_pack_inputs/rival_<id>_green.png`)*

> **Canonical Facing Rule:**
> - **Players** always face **RIGHT** (3/4 side view toward the right edge).
> - **Rivals** always face **LEFT** (3/4 side view toward the left edge).

---

## Stage 1: Generate the 16:9 Full-Body Sprite Still (Your Veo Anchor)

Generate this **first** (in Nano Banana / Gemini Image / Flow Image). **It MUST be generated in `16:9` landscape** so your `16:9` Veo videos have wide `#00FF00` green side margins and never clip fists or limbs off-frame during attacks or recoils.

### Stage 1 Settings
- **Aspect Ratio:** **`16:9` (Landscape)** — mandatory to match `16:9` Veo output.
- **Upload:** The character's portrait from Step 0.
- **Target Framing:** Full body from head to boots, centered in the frame, occupying roughly **70–75% of the frame height** and only the **center ~35–45% of the frame width**, leaving generous empty flat `#00FF00` green space on both the left and right sides.
- **Hands Empty:** No weapons, tools, or floating VFX — weapons and hit flashes are rendered separately by the game engine.

### Stage 1A — Full-Body Anchor Prompt (Player Hero / Skin — Facing RIGHT)
```text
Create a full-body 2D Saturday-morning cartoon game sprite of this exact character from the uploaded reference image, rendered in 16:9 wide landscape format on a completely flat, solid, unlit #00FF00 chroma-key green background. Preserve the exact face, hair, headgear, outfit colors, bold dark-ink outlines, and crisp flat cel-shading of the reference, extending the outfit naturally down into matching trousers/overalls and chunky cartoon boots in cohesive chibi-arcade proportions (slightly oversized head, sturdy compact torso and legs). Pose: full-body 3/4 side-view arcade fighting-game neutral idle stance, facing strictly to the RIGHT toward the right edge of the frame, knees slightly bent, feet planted shoulder-width apart, empty clenched fists raised in a ready stance, confident grin looking right. Composition: center the character horizontally in the wide 16:9 frame so the full body occupies about 70% of the vertical height and only the middle 35–40% of the horizontal width, leaving large empty solid #00FF00 green margins on both the left and right sides for animation room. Strictly NO floor shadow, NO ground plane, NO lighting gradients, NO vignette, NO weapons or props in hands, NO text, NO particles, NO visual effects.
```

### Stage 1B — Full-Body Anchor Prompt (Rival / Boss — Facing LEFT)
```text
Create a full-body 2D Saturday-morning cartoon game sprite of this exact character from the uploaded reference image, rendered in 16:9 wide landscape format on a completely flat, solid, unlit #00FF00 chroma-key green background. Preserve the exact face, hair, headgear, outfit colors, bold dark-ink outlines, and crisp flat cel-shading of the reference, extending the outfit naturally down into matching lower clothing and chunky cartoon footwear in cohesive chibi-arcade proportions (slightly oversized head, sturdy compact torso and legs). Pose: full-body 3/4 side-view arcade fighting-game neutral idle stance, facing strictly to the LEFT toward the left edge of the frame, knees slightly bent, feet planted shoulder-width apart, empty clenched fists raised in a ready stance, expressive competitive look facing left. Composition: center the character horizontally in the wide 16:9 frame so the full body occupies about 70% of the vertical height and only the middle 35–40% of the horizontal width, leaving large empty solid #00FF00 green margins on both the left and right sides for animation room. Strictly NO floor shadow, NO ground plane, NO lighting gradients, NO vignette, NO weapons or props in hands, NO text, NO particles, NO visual effects.
```

> **Check your Stage 1 image before animating:**
> 1. Is it **`16:9`** with generous empty green space on both left and right?
> 2. Is the character facing the right canonical direction (**Player = RIGHT**, **Rival = LEFT**)?
> 3. Are the hands empty and is the background flat `#00FF00` with no floor shadow?
>
> Once approved, **use this exact Stage 1 PNG as your single anchor** for **all five** animations (Neutral Idle, Winning Idle, Losing Idle, Attack, and Recoil) — do **not** chain them off each other.

---

## Stage 2: Animate in Veo / Google Flow (5-Clip Full-Body Set)

### Google Flow Settings Checklist
1. **Aspect Ratio:** **`16:9` (Landscape)** — matches your Stage 1 anchor.
2. **Mode:** **`Video` → `Frames`** (showing **Start frame** and **End frame** slots).
   - Drop your **Stage 1 16:9 full-body PNG** into **BOTH** the **Start frame** AND **End frame** slots.
   - This guarantees all 5 clips share the exact same pixel pose, scale, and feet baseline so in-game state transitions never pop.
3. **Audio Toggle (if shown):** **`Off`** — stops Veo from inventing voice lines or cartoon music that drive theatrical mugging and lip-sync.
4. **Outputs per Prompt:**
   - **Idles (Neutral / Winning / Losing):** `x1` or `x2` (very high hit rate).
   - **Attack & Recoil:** **`x2`** default, or **`x3–x4`** to stand a much better chance of getting a clean in-frame take in one pass.
5. **Never add words like `"bonk"`, `"impact"`, `"hit by"`, `"explosion"`, or `"comic burst"`** — Veo draws literal white starbursts over the sprite when it sees those words.
6. **Planted-Feet + Fluid 24fps Rule for ALL Idles:** Both boots stay **completely planted and stationary** on the exact same floor spots (no stepping, lifting feet, or shuffling), **while the knees flex elastically in place** to drive a lush, fluid **24fps hand-drawn fighting-game animation** with rich continuous in-between frames, overlapping hair/clothing follow-through, and natural eye blinks (never stiff, frozen, or choppy low-FPS puppet motion).

---

### Player Animation Prompts (Always Facing RIGHT)

#### A1. Player Neutral Idle — Fluid 24fps Ready Bounce (Facing Right)
```text
Silent, fluid high-frame-rate 24fps traditional hand-drawn 2D cartoon fighting-game animation of this exact character on a flat, solid unlit #00FF00 chroma-key green background, with rich continuous in-between frames animated smoothly on ones and twos (strictly NO choppy low-frame-rate stepped animation, NO stiff puppet-rigging, NO frozen holds). Use the uploaded image as both the exact starting frame and the exact final frame. Strictly locked-off static orthographic camera, zero camera zoom, zero pan, zero floor shadow. Facing lock: the character starts facing to the right in a 3/4 side-view fighting stance and remains facing strictly to the right for the entire clip—head, eyes, torso, and feet stay oriented toward the right edge of the frame at all times, never turning toward the camera and never facing left. Planted-feet lock: both boots stay firmly planted and glued to the exact same spots on the ground for the entire clip—strictly NO stepping, NO lifting feet, NO shuffling, NO hopping. Driven by smooth elastic knee-flex and weight-shift in place, the character performs a lively, expressive looping arcade fighting-game ready idle: fluid rhythmic hip-and-torso bounce, raised fists bobbing along smooth curved arcs in a loose ready guard, crisp secondary bounce and overlapping follow-through in hair, headgear, and clothing, subtle energetic breathing, confident grin looking right with a natural quick cartoon eye blink. Keep all limbs well inside the frame. Bold dark-ink outlines, crisp flat cel shading, preserve exact character design and proportions. No speech, no mouth talking, no text, no particles, no visual effects, no props added, completely silent.
```

#### A1-Win. Player Winning Idle — Fluid 24fps Confident Bounce (Facing Right)
```text
Silent, fluid high-frame-rate 24fps traditional hand-drawn 2D cartoon fighting-game animation of this exact character on a flat, solid unlit #00FF00 chroma-key green background, with rich continuous in-between frames animated smoothly on ones and twos (strictly NO choppy low-frame-rate stepped animation, NO stiff puppet-rigging, NO frozen holds). Use the uploaded image as both the exact starting frame and the exact final frame. Strictly locked-off static orthographic camera, zero camera zoom, zero pan, zero floor shadow. Facing lock: the character starts facing to the right in a 3/4 side-view fighting stance and remains facing strictly to the right for the entire clip—head, eyes, torso, and feet stay oriented toward the right edge of the frame at all times, never turning toward the camera and never facing left. Planted-feet lock: both boots stay firmly planted and glued to the exact same spots on the ground for the entire clip—strictly NO stepping, NO lifting feet, NO shuffling, NO hopping, NO jumping. Driven by springy elastic knee-flex in place, the character performs a proud, buoyant, upbeat looping arcade fighting-game winning idle: puffed-out confident chest, lively rhythmic shoulder sway and energetic fist-pump bobbing along smooth curved arcs, chin held high with a big triumphant smug grin looking right and an expressive quick cartoon eye blink, lush secondary bounce and follow-through in hair, headgear, and clothing. Keep all limbs well inside the frame. Bold dark-ink outlines, crisp flat cel shading, preserve exact character design and proportions. No speech, no mouth talking, no text, no sparkles, no particles, no visual effects, no props added, completely silent.
```

#### A1-Lose. Player Losing / Duress Idle — Fluid 24fps Tired Guard Bounce (Facing Right)
```text
Silent, fluid high-frame-rate 24fps traditional hand-drawn 2D cartoon fighting-game animation of this exact character on a flat, solid unlit #00FF00 chroma-key green background, with rich continuous in-between frames animated smoothly on ones and twos (strictly NO choppy low-frame-rate stepped animation, NO stiff puppet-rigging, NO frozen holds). Use the uploaded image as both the exact starting frame and the exact final frame. Strictly locked-off static orthographic camera, zero camera zoom, zero pan, zero floor shadow. Facing lock: the character starts facing to the right in a 3/4 side-view fighting stance and remains facing strictly to the right for the entire clip—head, eyes, torso, and feet stay oriented toward the right edge of the frame at all times, never turning toward the camera and never facing left. Planted-feet lock: both boots stay firmly planted and glued to the exact same spots on the ground for the entire clip—strictly NO stepping, NO lifting feet, NO shuffling, NO stumbling. Driven by deeper, heavier tired knee-flex in place, the character performs a tense, weary looping arcade fighting-game low-health idle: shoulders hunched forward in a tight defensive guard with fists held high near the chin bobbing heavily along smooth arcs, deep rhythmic panting chest rise-and-fall, furrowed worried-yet-determined eyebrows, gritted-teeth expression looking right with strained blinks, smooth secondary follow-through in hair and clothing. Keep all limbs well inside the frame. Bold dark-ink outlines, crisp flat cel shading, preserve exact character design and proportions. Strictly NO sweat drops, NO comic lines, NO sparkles, NO particles, NO visual effects, NO props added, NO speech, NO mouth talking, completely silent.
```

#### B1. Player Attack / Hit (Facing Right, Strikes Right)
```text
Silent, fluid high-frame-rate 24fps traditional hand-drawn 2D cartoon fighting-game animation of this exact character on a flat, solid unlit #00FF00 chroma-key green background, with rich continuous in-between frames animated smoothly on ones and twos (strictly NO choppy low-frame-rate stepped animation, NO stiff puppet-rigging, NO frozen holds). Use the uploaded image as both the exact starting frame and the exact final frame. Strictly locked-off static orthographic camera, zero camera movement, zero zoom, zero floor shadow. Facing lock: the character starts facing to the right in a 3/4 side-view fighting stance and remains facing strictly to the right for the entire clip—head, eyes, torso, and feet stay oriented toward the right edge of the frame at all times, never turning toward the camera and never facing left. Staying anchored near the center of the frame (feet stay planted or take only a tiny short step, body and fists stay well inside the green safe margins at all times), the character performs one crisp, expressive, compact arcade fighting-game strike toward the right: elastic anticipation crouch and torso coil, snappy forward punch or shove motion to the right along a smooth dynamic arc with subtle cartoon squash-and-stretch, fierce determined expression looking right, strong secondary follow-through in hair, headgear, and clothes, brief crisp hold, then fluid springy recovery back to the exact starting right-facing idle stance. Pure character body movement only. Bold dark-ink outlines, crisp flat cel shading, preserve exact character design and proportions. Strictly NO impact flashes, NO starbursts, NO white bursts, NO comic lines, NO speed lines, NO dust clouds, NO glowing effects, NO weapons or objects appearing, NO turning toward camera, NO speech or mouth talking, completely silent.
```

#### C1. Player Recoil / Hurt (Facing Right, Flinches Back to the Left)
```text
Silent, fluid high-frame-rate 24fps traditional hand-drawn 2D cartoon fighting-game animation of this exact character on a flat, solid unlit #00FF00 chroma-key green background, with rich continuous in-between frames animated smoothly on ones and twos (strictly NO choppy low-frame-rate stepped animation, NO stiff puppet-rigging, NO frozen holds). Use the uploaded image as both the exact starting frame and the exact final frame. Strictly locked-off static orthographic camera, zero camera movement, zero zoom, zero floor shadow. Facing lock: the character starts facing to the right in a 3/4 side-view fighting stance and remains facing strictly to the right for the entire clip—even while recoiling backward, their face, chest, and stance stay oriented toward the right edge of the frame, never turning front-on toward the camera and never flipping to face left. Immediately at the start of the clip, the character performs a quick, expressive, compact in-place combat flinch reaction while staying anchored in the center of the frame: head and upper torso snap elastically back to the left (still facing right) with subtle cartoon squash-and-stretch, eyes squeeze tightly shut in a wince, teeth grit, shoulders hunch defensively with arms pulled tight near the chest or raised slightly in front of the face, knees flex deeply to absorb momentum while both feet stay planted inside the center safe zone, lush secondary follow-through in hair, headgear, and clothes, then fluid springy recovery back to the exact starting right-facing fighting stance. Pure body movement only. Bold dark-ink outlines, crisp flat cel shading, preserve exact character design and proportions. Strictly NO impact flashes, NO starbursts, NO comic hit effects, NO white bursts, NO stars, NO projectiles, NO weapons, NO hands thrown wide in surprise, NO turning toward camera, NO camera shake, NO speech, NO mouth talking, NO music, completely silent.
```

---

### Rival Animation Prompts (Always Facing LEFT)

#### A2. Rival Neutral Idle — Fluid 24fps Ready Bounce (Facing Left)
```text
Silent, fluid high-frame-rate 24fps traditional hand-drawn 2D cartoon fighting-game animation of this exact character on a flat, solid unlit #00FF00 chroma-key green background, with rich continuous in-between frames animated smoothly on ones and twos (strictly NO choppy low-frame-rate stepped animation, NO stiff puppet-rigging, NO frozen holds). Use the uploaded image as both the exact starting frame and the exact final frame. Strictly locked-off static orthographic camera, zero camera zoom, zero pan, zero floor shadow. Facing lock: the character starts facing to the left in a 3/4 side-view fighting stance and remains facing strictly to the left for the entire clip—head, eyes, torso, and feet stay oriented toward the left edge of the frame at all times, never turning toward the camera and never facing right. Planted-feet lock: both feet and footwear stay firmly planted and glued to the exact same spots on the ground for the entire clip—strictly NO stepping, NO lifting feet, NO shuffling, NO hopping. Driven by smooth elastic knee-flex and weight-shift in place, the character performs a lively, expressive looping arcade fighting-game ready idle: fluid rhythmic hip-and-torso bounce, raised fists bobbing along smooth curved arcs in a ready guard, crisp secondary bounce and overlapping follow-through in hair, headgear, and clothing, subtle energetic breathing, confident competitive expression looking left with a natural quick cartoon eye blink. Keep all limbs well inside the frame. Bold dark-ink outlines, crisp flat cel shading, preserve exact character design and proportions. No speech, no mouth talking, no text, no particles, no visual effects, no props added, completely silent.
```

#### A2-Win. Rival Winning Idle — Fluid 24fps Cocky Bounce (Facing Left)
```text
Silent, fluid high-frame-rate 24fps traditional hand-drawn 2D cartoon fighting-game animation of this exact character on a flat, solid unlit #00FF00 chroma-key green background, with rich continuous in-between frames animated smoothly on ones and twos (strictly NO choppy low-frame-rate stepped animation, NO stiff puppet-rigging, NO frozen holds). Use the uploaded image as both the exact starting frame and the exact final frame. Strictly locked-off static orthographic camera, zero camera zoom, zero pan, zero floor shadow. Facing lock: the character starts facing to the left in a 3/4 side-view fighting stance and remains facing strictly to the left for the entire clip—head, eyes, torso, and feet stay oriented toward the left edge of the frame at all times, never turning toward the camera and never facing right. Planted-feet lock: both feet and footwear stay firmly planted and glued to the exact same spots on the ground for the entire clip—strictly NO stepping, NO lifting feet, NO shuffling, NO hopping, NO jumping. Driven by springy elastic knee-flex in place, the character performs a cocky, buoyant, smug looping arcade fighting-game winning idle: puffed-out proud chest, lively rhythmic shoulder sway and energetic fist-bobbing along smooth curved arcs, chin held high with a gloating smirk looking left and an expressive quick cartoon eye blink, lush secondary bounce and follow-through in hair, headgear, and clothing. Keep all limbs well inside the frame. Bold dark-ink outlines, crisp flat cel shading, preserve exact character design and proportions. No speech, no mouth talking, no text, no sparkles, no particles, no visual effects, no props added, completely silent.
```

#### A2-Lose. Rival Losing / Duress Idle — Fluid 24fps Panicked Guard Bounce (Facing Left)
```text
Silent, fluid high-frame-rate 24fps traditional hand-drawn 2D cartoon fighting-game animation of this exact character on a flat, solid unlit #00FF00 chroma-key green background, with rich continuous in-between frames animated smoothly on ones and twos (strictly NO choppy low-frame-rate stepped animation, NO stiff puppet-rigging, NO frozen holds). Use the uploaded image as both the exact starting frame and the exact final frame. Strictly locked-off static orthographic camera, zero camera zoom, zero pan, zero floor shadow. Facing lock: the character starts facing to the left in a 3/4 side-view fighting stance and remains facing strictly to the left for the entire clip—head, eyes, torso, and feet stay oriented toward the left edge of the frame at all times, never turning toward the camera and never facing right. Planted-feet lock: both feet and footwear stay firmly planted and glued to the exact same spots on the ground for the entire clip—strictly NO stepping, NO lifting feet, NO shuffling, NO stumbling. Driven by deeper, heavier tired knee-flex in place, the character performs a tense, frazzled looping arcade fighting-game low-health idle: shoulders hunched forward in a tight nervous guard with fists held high near the chin bobbing heavily along smooth arcs, deep rhythmic panting chest rise-and-fall, wide worried eyebrows, gritted-teeth expression looking left with strained blinks, smooth secondary follow-through in hair and clothing. Keep all limbs well inside the frame. Bold dark-ink outlines, crisp flat cel shading, preserve exact character design and proportions. Strictly NO sweat drops, NO comic lines, NO sparkles, NO particles, NO visual effects, NO props added, NO speech, NO mouth talking, completely silent.
```

#### B2. Rival Attack / Hit (Facing Left, Strikes Left)
```text
Silent, fluid high-frame-rate 24fps traditional hand-drawn 2D cartoon fighting-game animation of this exact character on a flat, solid unlit #00FF00 chroma-key green background, with rich continuous in-between frames animated smoothly on ones and twos (strictly NO choppy low-frame-rate stepped animation, NO stiff puppet-rigging, NO frozen holds). Use the uploaded image as both the exact starting frame and the exact final frame. Strictly locked-off static orthographic camera, zero camera movement, zero zoom, zero floor shadow. Facing lock: the character starts facing to the left in a 3/4 side-view fighting stance and remains facing strictly to the left for the entire clip—head, eyes, torso, and feet stay oriented toward the left edge of the frame at all times, never turning toward the camera and never facing right. Staying anchored near the center of the frame (feet stay planted or take only a tiny short step, body and fists stay well inside the green safe margins at all times), the character performs one crisp, expressive, compact arcade fighting-game strike toward the left: elastic anticipation crouch and torso coil, snappy forward punch or shove motion to the left along a smooth dynamic arc with subtle cartoon squash-and-stretch, fierce determined expression looking left, strong secondary follow-through in hair, headgear, and clothes, brief crisp hold, then fluid springy recovery back to the exact starting left-facing idle stance. Pure character body movement only. Bold dark-ink outlines, crisp flat cel shading, preserve exact character design and proportions. Strictly NO impact flashes, NO starbursts, NO white bursts, NO comic lines, NO speed lines, NO dust clouds, NO glowing effects, NO weapons or objects appearing, NO turning toward camera, NO speech or mouth talking, completely silent.
```

#### C2. Rival Recoil / Hurt (Facing Left, Flinches Back to the Right)
```text
Silent, fluid high-frame-rate 24fps traditional hand-drawn 2D cartoon fighting-game animation of this exact character on a flat, solid unlit #00FF00 chroma-key green background, with rich continuous in-between frames animated smoothly on ones and twos (strictly NO choppy low-frame-rate stepped animation, NO stiff puppet-rigging, NO frozen holds). Use the uploaded image as both the exact starting frame and the exact final frame. Strictly locked-off static orthographic camera, zero camera movement, zero zoom, zero floor shadow. Facing lock: the character starts facing to the left in a 3/4 side-view fighting stance and remains facing strictly to the left for the entire clip—even while recoiling backward, their face, chest, and stance stay oriented toward the left edge of the frame, never turning front-on toward the camera and never flipping to face right. Immediately at the start of the clip, the character performs a quick, expressive, compact in-place combat flinch reaction while staying anchored in the center of the frame: head and upper torso snap elastically back to the right (still facing left) with subtle cartoon squash-and-stretch, eyes squeeze tightly shut in a wince, teeth grit, shoulders hunch defensively with arms pulled tight near the chest or raised slightly in front of the face, knees flex deeply to absorb momentum while both feet stay planted inside the center safe zone, lush secondary follow-through in hair, headgear, and clothes, then fluid springy recovery back to the exact starting left-facing fighting stance. Pure body movement only. Bold dark-ink outlines, crisp flat cel shading, preserve exact character design and proportions. Strictly NO impact flashes, NO starbursts, NO comic hit effects, NO white bursts, NO stars, NO projectiles, NO weapons, NO hands thrown wide in surprise, NO turning toward camera, NO camera shake, NO speech, NO mouth talking, NO music, completely silent.
```

---

## Stage 3: Dump & Pack (Zero Manual Renaming)

Just drop your downloaded Flow `.mp4` clips straight into `drop_here/` with their raw Flow filenames — no manual renaming or folder sorting needed! Tell Antigravity to process `drop_here/`, and the packer will automatically classify (`idle` / `winning` / `duress` / `attack` / `hit`), chroma-key, baseline-lock to each character's shared boots anchor, and pack crisp `1024×512` (`4×2`) WebP strips into `assets/webp/avatar/`:
- Players: `veo_<heroId>_{idle,winning,duress,attack,hit}.webp`
- Rivals: `veo_rival_<rivalId>_{idle,winning,duress,attack,hit}.webp`

`battle.js` automatically detects all 5 moods (`winning` when `>= 30%` HP ahead, `duress` when `<= 40%` HP, falling back smoothly to `idle` for any character that doesn't have `winning`/`duress` yet).

---

## Quick Troubleshooting

| Problem in Output | Fix |
|---|---|
| **Limbs still clip edge of frame** | Make sure the Stage 1 anchor was generated in **`16:9`** with the character occupying only the center ~35–40% width (large green margins left & right). |
| **Veo draws a white starburst / speed lines** | Never add words like *"hit"*, *"bonk"*, *"impact"*, *"explosive"*, or *"smack"*. Keep only *"flinch"*, *"wince"*, *"lean back"*, *"compact strike"*. |
| **Character turns toward camera or flips** | Confirm the Stage 1 still is already a clean 3/4 side view facing right (Player) or left (Rival), and both Start + End frame slots use that same still. |
| **Reaction starts 1–2s late** | Fine as long as the motion itself is clean and in-frame — `pack_veo_sprite_strip.mjs --start <sec> --duration <sec>` slices just the crisp action window. |
| **Character mugs/talks to camera** | Turn Flow's **Audio** toggle **Off** (if shown) and keep `"Silent ... NO speech, NO mouth talking, NO music, completely silent"`. |
| **Animation feels stiff, choppy, or stilted** | The prompts now explicitly request *"fluid high-frame-rate 24fps traditional hand-drawn 2D cartoon fighting-game animation with rich continuous in-between frames"* and elastic knee-flex in place. If a take still feels stiff, follow up in Flow with `"add more smooth in-between frames of hand-drawn animation with livelier knee-flex bounce and follow-through"`. |
