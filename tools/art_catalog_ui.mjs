// Saturday-Morning HD Cartoon SVG Catalog — UI Pack
// 8 Mutations + 4 Battle Gear + 6 Target Dummies + 4 Avatars (Player & Swimmer normal/defeat) + Main Menu Workshop Scene
// Bold #161020 ink outlines, vibrant cel shading, glossy highlights, zero text!

const INK = "#161020";

export const UI_ICONS_SVG = {
  // ======================== 8 ELEMENTAL MUTATION VIALS ========================
  mut_fizzy: `
    <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 256 256">
      <defs>
        <linearGradient id="fzCan" x1="0" y1="0" x2="1" y2="0">
          <stop offset="0%" stop-color="#8cf5ff"/>
          <stop offset="48%" stop-color="#22c7e5"/>
          <stop offset="100%" stop-color="#0d7a9c"/>
        </linearGradient>
      </defs>
      <!-- Exploding Frothy Foam Plume -->
      <g stroke="${INK}" stroke-width="7" stroke-linejoin="round">
        <circle cx="152" cy="52" r="22" fill="#ffffff"/>
        <circle cx="178" cy="64" r="18" fill="#d9fbff"/>
        <circle cx="128" cy="46" r="16" fill="#d9fbff"/>
        <circle cx="154" cy="78" r="26" fill="#ffffff"/>
        <circle cx="192" cy="42" r="10" fill="#8cf5ff"/>
        <circle cx="106" cy="56" r="9" fill="#8cf5ff"/>
        <circle cx="204" cy="84" r="8" fill="#ffffff"/>
      </g>
      <!-- Tilted Soda Can -->
      <g transform="translate(122 150) rotate(14)">
        <rect x="-46" y="-66" width="92" height="134" rx="18" fill="url(#fzCan)" stroke="${INK}" stroke-width="9"/>
        <!-- Silver Top & Bottom Rims -->
        <ellipse cx="0" cy="-64" rx="44" ry="13" fill="#dce4f5" stroke="${INK}" stroke-width="7"/>
        <ellipse cx="0" cy="-64" rx="22" ry="6" fill="#505b78"/>
        <!-- Popped Pull Tab -->
        <rect x="-12" y="-86" width="24" height="18" rx="7" fill="#f2f6ff" stroke="${INK}" stroke-width="6"/>
        <!-- Diagonal Stripe Banner -->
        <path d="M-44,-14 L44,-34 L44,12 L-44,32 Z" fill="#ffca3a" stroke="${INK}" stroke-width="6"/>
        <!-- Sparkling Mint Swirl Badge -->
        <circle cx="0" cy="-2" r="22" fill="#4ce08a" stroke="${INK}" stroke-width="6"/>
        <path d="M-9,-2 C-4,-12 8,-10 9,-2 C10,8 -4,10 -9,-2 Z" fill="#ffffff"/>
        <!-- Glossy Specular Highlight -->
        <path d="M-30,-44 V48" stroke="rgba(255,255,255,0.62)" stroke-width="9" stroke-linecap="round"/>
      </g>
      <!-- Fizzing Foam Drips over Rim -->
      <path d="M104,88 C116,104 126,120 132,102 C142,118 156,112 162,92" fill="#ffffff" stroke="${INK}" stroke-width="6" stroke-linecap="round" stroke-linejoin="round"/>
    </svg>
  `,

  mut_slime: `
    <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 256 256">
      <defs>
        <radialGradient id="slmLiquid" cx="38%" cy="38%" r="65%">
          <stop offset="0%" stop-color="#e4ff85"/>
          <stop offset="55%" stop-color="#96f23d"/>
          <stop offset="100%" stop-color="#48a814"/>
        </radialGradient>
        <linearGradient id="slmGlass" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stop-color="#eefbff" stop-opacity="0.72"/>
          <stop offset="100%" stop-color="#a6d2e8" stop-opacity="0.32"/>
        </linearGradient>
      </defs>
      <!-- Rising Neon Slime Bubbles -->
      <circle cx="110" cy="40" r="14" fill="#c7ff66" stroke="${INK}" stroke-width="6"/>
      <circle cx="106" cy="36" r="4" fill="#ffffff"/>
      <circle cx="152" cy="30" r="10" fill="#96f23d" stroke="${INK}" stroke-width="5"/>
      <circle cx="174" cy="54" r="8" fill="#c7ff66" stroke="${INK}" stroke-width="5"/>
      <g transform="translate(128 144) rotate(-6)">
        <!-- Glass Flask Outer Silhouette -->
        <path d="M-24,-78 H24 V-38 L70,46 C80,64 68,84 48,84 H-48 C-68,84 -80,64 -70,46 L-24,-38 Z" fill="url(#slmGlass)" stroke="${INK}" stroke-width="9" stroke-linejoin="round"/>
        <!-- Bubbling Neon Slime Fill -->
        <path d="M-38,-8 C-14,-22 14,6 38,-8 L64,46 C72,62 62,78 44,78 H-44 C-62,78 -72,62 -64,46 Z" fill="url(#slmLiquid)" stroke="${INK}" stroke-width="6"/>
        <!-- Overflowing Goop Drip on Neck -->
        <path d="M-30,-80 H30 C36,-80 38,-68 30,-66 C26,-48 16,-48 14,-64 C6,-36 -10,-38 -12,-64 C-20,-52 -32,-56 -30,-66 C-38,-68 -36,-80 -30,-80 Z" fill="#b4ff6b" stroke="${INK}" stroke-width="7" stroke-linejoin="round"/>
        <!-- Goofy Eyes inside Slime -->
        <circle cx="-18" cy="34" r="12" fill="#ffffff" stroke="${INK}" stroke-width="5"/>
        <circle cx="-15" cy="34" r="5" fill="${INK}"/>
        <circle cx="20" cy="42" r="10" fill="#ffffff" stroke="${INK}" stroke-width="5"/>
        <circle cx="18" cy="42" r="4.5" fill="${INK}"/>
        <!-- Internal Bubbles -->
        <circle cx="-40" cy="58" r="8" fill="#e4ff85" stroke="${INK}" stroke-width="4"/>
        <circle cx="42" cy="56" r="7" fill="#e4ff85" stroke="${INK}" stroke-width="4"/>
        <!-- Glossy Curved Glass Reflection -->
        <path d="M-46,44 L-22,-18" stroke="rgba(255,255,255,0.75)" stroke-width="9" stroke-linecap="round"/>
      </g>
    </svg>
  `,

  mut_frost: `
    <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 256 256">
      <defs>
        <linearGradient id="iceGrad" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stop-color="#e3fdff"/>
          <stop offset="50%" stop-color="#76e8ff"/>
          <stop offset="100%" stop-color="#2894d6"/>
        </linearGradient>
      </defs>
      <g transform="translate(128 134) rotate(-8)">
        <!-- Popsicle Stick + Twin Ice Pop Jammed in Cork -->
        <rect x="-12" y="-108" width="24" height="58" rx="10" fill="#ff5964" stroke="${INK}" stroke-width="7"/>
        <rect x="6" y="-104" width="22" height="54" rx="10" fill="#4fd1e8" stroke="${INK}" stroke-width="7"/>
        <path d="M-4,-98 V-66" stroke="rgba(255,255,255,0.55)" stroke-width="4" stroke-linecap="round"/>
        <!-- Neck Collar -->
        <rect x="-32" y="-62" width="64" height="20" rx="8" fill="#dce8f7" stroke="${INK}" stroke-width="7"/>
        <!-- Faceted Crystal Ice Vial Body -->
        <polygon points="-30,-42 30,-42 74,10 54,82 -54,82 -74,10" fill="url(#iceGrad)" stroke="${INK}" stroke-width="9" stroke-linejoin="round"/>
        <!-- Inner Facet Shading -->
        <polygon points="0,-42 30,-42 74,10 54,82 0,82" fill="rgba(24,104,176,0.22)"/>
        <!-- Sharp Ice Crystal Spikes on Sides -->
        <polygon points="-64,26 -92,6 -58,-4" fill="#bff7ff" stroke="${INK}" stroke-width="6" stroke-linejoin="round"/>
        <polygon points="64,34 94,16 66,-4" fill="#bff7ff" stroke="${INK}" stroke-width="6" stroke-linejoin="round"/>
        <!-- Bold Cartoon Snowflake Emblem -->
        <g stroke="#ffffff" stroke-width="7" stroke-linecap="round">
          <line x1="0" y1="-10" x2="0" y2="54"/>
          <line x1="-28" y1="6" x2="28" y2="38"/>
          <line x1="-28" y1="38" x2="28" y2="6"/>
        </g>
        <circle cx="0" cy="22" r="10" fill="#2894d6" stroke="#ffffff" stroke-width="4"/>
        <!-- Specular Glint -->
        <path d="M-46,8 L-28,-24" stroke="#ffffff" stroke-width="8" stroke-linecap="round"/>
      </g>
    </svg>
  `,

  mut_inferno: `
    <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 256 256">
      <defs>
        <radialGradient id="infGlow" cx="45%" cy="55%" r="58%">
          <stop offset="0%" stop-color="#fff07a"/>
          <stop offset="50%" stop-color="#ff7a29"/>
          <stop offset="100%" stop-color="#cf1f36"/>
        </radialGradient>
      </defs>
      <!-- Outer Roaring Flame Crown -->
      <path d="M128,16 C154,48 186,40 182,84 C216,96 220,156 188,194 C166,220 90,220 68,194 C36,156 42,96 74,84 C70,46 102,48 128,16 Z" fill="#ff9f43" stroke="${INK}" stroke-width="9" stroke-linejoin="round"/>
      <!-- Plump Molten Glass Bomb Flask -->
      <g transform="translate(128 148)">
        <rect x="-24" y="-82" width="48" height="24" rx="7" fill="#593524" stroke="${INK}" stroke-width="7"/>
        <rect x="-32" y="-62" width="64" height="16" rx="6" fill="#ffca3a" stroke="${INK}" stroke-width="7"/>
        <circle cx="0" cy="14" r="68" fill="url(#infGlow)" stroke="${INK}" stroke-width="9"/>
        <!-- Inner Cartoon Chili-Flame Core -->
        <path d="M0,-28 C28,-4 38,34 0,56 C-38,34 -28,-4 0,-28 Z" fill="#ffca3a" stroke="${INK}" stroke-width="6" stroke-linejoin="round"/>
        <path d="M0,-4 C14,12 18,32 0,44 C-18,32 -14,12 0,-4 Z" fill="#fff8cc"/>
        <!-- Glossy Crescent Highlight -->
        <path d="M-44,-14 A50,50 0 0,1 -12,-42" fill="none" stroke="rgba(255,255,255,0.75)" stroke-width="9" stroke-linecap="round"/>
      </g>
    </svg>
  `,

  mut_volt: `
    <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 256 256">
      <defs>
        <radialGradient id="vltCore" cx="42%" cy="38%" r="60%">
          <stop offset="0%" stop-color="#fff8b0"/>
          <stop offset="55%" stop-color="#ffca3a"/>
          <stop offset="100%" stop-color="#f08c00"/>
        </radialGradient>
      </defs>
      <!-- Crackling Outer Electric Bolts -->
      <g fill="#4fd1e8" stroke="${INK}" stroke-width="6" stroke-linejoin="round">
        <polygon points="44,62 78,86 64,98 92,120 48,108 60,94 32,76"/>
        <polygon points="212,62 178,86 192,98 164,120 208,108 196,94 224,76"/>
      </g>
      <g transform="translate(128 136)">
        <!-- Copper Tesla Cap & Twin Electrodes -->
        <rect x="-32" y="-96" width="18" height="28" rx="6" fill="#dce4f5" stroke="${INK}" stroke-width="7"/>
        <rect x="14" y="-96" width="18" height="28" rx="6" fill="#dce4f5" stroke="${INK}" stroke-width="7"/>
        <path d="M-14,-88 L-4,-102 L4,-80 L14,-92" fill="none" stroke="#4fd1e8" stroke-width="6" stroke-linecap="round"/>
        <rect x="-44" y="-70" width="88" height="22" rx="9" fill="#d97724" stroke="${INK}" stroke-width="7"/>
        <!-- Glowing Glass Orb -->
        <circle cx="0" cy="14" r="68" fill="url(#vltCore)" stroke="${INK}" stroke-width="9"/>
        <!-- Heavy Bolt Center Emblem -->
        <path d="M12,-34 L-30,18 L-2,18 L-18,62 L34,4 L6,4 Z" fill="#ffffff" stroke="${INK}" stroke-width="7" stroke-linejoin="round"/>
        <!-- Brass Base Ring -->
        <rect x="-42" y="70" width="84" height="18" rx="8" fill="#d97724" stroke="${INK}" stroke-width="7"/>
        <!-- Glossy Bubble Specular -->
        <path d="M-46,-12 A50,50 0 0,1 -16,-38" fill="none" stroke="rgba(255,255,255,0.8)" stroke-width="9" stroke-linecap="round"/>
      </g>
    </svg>
  `,

  mut_void: `
    <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 256 256">
      <defs>
        <radialGradient id="vdCore" cx="50%" cy="50%" r="55%">
          <stop offset="0%" stop-color="#150826"/>
          <stop offset="52%" stop-color="#5d26a8"/>
          <stop offset="85%" stop-color="#a864ff"/>
          <stop offset="100%" stop-color="#d7b3ff"/>
        </radialGradient>
      </defs>
      <!-- Orbiting Pocket-Dimension Ring -->
      <ellipse cx="128" cy="146" rx="98" ry="30" transform="rotate(-18 128 146)" fill="none" stroke="${INK}" stroke-width="15"/>
      <ellipse cx="128" cy="146" rx="98" ry="30" transform="rotate(-18 128 146)" fill="none" stroke="#c88cff" stroke-width="7"/>
      <g transform="translate(128 138)">
        <!-- Stopper & Ornate Neck -->
        <polygon points="-20,-96 20,-96 14,-66 -14,-66" fill="#ffca3a" stroke="${INK}" stroke-width="7" stroke-linejoin="round"/>
        <rect x="-32" y="-68" width="64" height="18" rx="8" fill="#6b3fa0" stroke="${INK}" stroke-width="7"/>
        <!-- Swirling Void Sphere -->
        <circle cx="0" cy="10" r="68" fill="url(#vdCore)" stroke="${INK}" stroke-width="9"/>
        <!-- Spiral Vortex Arcs -->
        <path d="M-36,-10 C-24,-40 28,-38 38,-6 C46,24 14,48 -14,38" fill="none" stroke="#d9b3ff" stroke-width="6" stroke-linecap="round"/>
        <!-- Mischievous Glowing Yellow Void Eyes -->
        <path d="M-28,6 Q-16,-6 -6,8 Q-18,16 -28,6 Z" fill="#ffca3a" stroke="${INK}" stroke-width="4"/>
        <path d="M28,6 Q16,-6 6,8 Q18,16 28,6 Z" fill="#ffca3a" stroke="${INK}" stroke-width="4"/>
        <!-- Specular Rim -->
        <path d="M-46,-14 A50,50 0 0,1 -16,-40" fill="none" stroke="rgba(255,255,255,0.65)" stroke-width="8" stroke-linecap="round"/>
      </g>
      <!-- Tiny Floating Lavender Stars -->
      <circle cx="48" cy="64" r="7" fill="#fff07a" stroke="${INK}" stroke-width="4"/>
      <circle cx="206" cy="70" r="6" fill="#ff79c6" stroke="${INK}" stroke-width="4"/>
    </svg>
  `,

  mut_disco: `
    <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 256 256">
      <defs>
        <radialGradient id="dscBall" cx="35%" cy="32%" r="68%">
          <stop offset="0%" stop-color="#ffffff"/>
          <stop offset="40%" stop-color="#ff85d0"/>
          <stop offset="72%" stop-color="#9b6dff"/>
          <stop offset="100%" stop-color="#3c2670"/>
        </radialGradient>
      </defs>
      <!-- Rainbow Light Rays -->
      <g stroke-width="9" stroke-linecap="round">
        <line x1="128" y1="20" x2="128" y2="44" stroke="#ffca3a"/>
        <line x1="42" y1="54" x2="62" y2="70" stroke="#4fd1e8"/>
        <line x1="214" y1="54" x2="194" y2="70" stroke="#ff6eb4"/>
        <line x1="24" y1="142" x2="46" y2="142" stroke="#4ce08a"/>
        <line x1="232" y1="142" x2="210" y2="142" stroke="#ff9f43"/>
      </g>
      <g transform="translate(128 140)">
        <!-- Perfume Atomizer Collar -->
        <rect x="-24" y="-86" width="48" height="22" rx="7" fill="#ffca3a" stroke="${INK}" stroke-width="7"/>
        <rect x="-12" y="-100" width="24" height="16" rx="5" fill="#4fd1e8" stroke="${INK}" stroke-width="6"/>
        <!-- Mirrored Disco Sphere -->
        <circle cx="0" cy="8" r="72" fill="url(#dscBall)" stroke="${INK}" stroke-width="9"/>
        <!-- Disco Tile Facet Grid -->
        <g stroke="${INK}" stroke-width="4.5" fill="none">
          <ellipse cx="0" cy="8" rx="34" ry="71"/>
          <line x1="0" y1="-63" x2="0" y2="79"/>
          <path d="M-68,-16 Q0,-6 68,-16"/>
          <path d="M-72,8 Q0,18 72,8"/>
          <path d="M-66,34 Q0,44 66,34"/>
        </g>
        <!-- Bright Colorful Tile Glints -->
        <rect x="-24" y="-32" width="18" height="16" rx="2" fill="#fff7b2" opacity="0.92"/>
        <rect x="6" y="-8" width="20" height="16" rx="2" fill="#6ae8ff" opacity="0.9"/>
        <rect x="-48" y="14" width="16" height="16" rx="2" fill="#ff6eb4" opacity="0.88"/>
        <rect x="28" y="14" width="16" height="16" rx="2" fill="#4ce08a" opacity="0.88"/>
      </g>
      <!-- Comic 4-Point Bling Star -->
      <path d="M196,64 L203,82 L221,89 L203,96 L196,114 L189,96 L171,89 L189,82 Z" fill="#fff7b2" stroke="${INK}" stroke-width="5" stroke-linejoin="round"/>
    </svg>
  `,

  mut_cosmic: `
    <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 256 256">
      <defs>
        <radialGradient id="csmBg" cx="48%" cy="44%" r="58%">
          <stop offset="0%" stop-color="#fff8b8"/>
          <stop offset="45%" stop-color="#ff9f43"/>
          <stop offset="82%" stop-color="#6e29c9"/>
          <stop offset="100%" stop-color="#221048"/>
        </radialGradient>
      </defs>
      <!-- Golden Saturn Orbit Ring Back -->
      <ellipse cx="128" cy="142" rx="102" ry="30" transform="rotate(-22 128 142)" fill="none" stroke="${INK}" stroke-width="16"/>
      <ellipse cx="128" cy="142" rx="102" ry="30" transform="rotate(-22 128 142)" fill="none" stroke="#ffca3a" stroke-width="8"/>
      <g transform="translate(128 138)">
        <!-- Crowned Star Stopper -->
        <polygon points="-24,-74 -16,-102 0,-86 16,-102 24,-74" fill="#ffca3a" stroke="${INK}" stroke-width="7" stroke-linejoin="round"/>
        <rect x="-30" y="-76" width="60" height="18" rx="8" fill="#ffe066" stroke="${INK}" stroke-width="7"/>
        <!-- Cosmic Nova Bottle Sphere -->
        <circle cx="0" cy="8" r="70" fill="url(#csmBg)" stroke="${INK}" stroke-width="9"/>
        <!-- Radiant Shooting Star Inside -->
        <polygon points="0,-36 12,-8 42,-4 18,16 26,46 0,30 -26,46 -18,16 -42,-4 -12,-8" fill="#fff8b0" stroke="${INK}" stroke-width="6" stroke-linejoin="round"/>
        <!-- Cute Confident Star Eyes -->
        <circle cx="-9" cy="6" r="4.5" fill="${INK}"/>
        <circle cx="9" cy="6" r="4.5" fill="${INK}"/>
        <path d="M-7,17 Q0,23 7,17" fill="none" stroke="${INK}" stroke-width="4" stroke-linecap="round"/>
        <!-- Glossy Rim -->
        <path d="M-48,-14 A52,52 0 0,1 -16,-42" fill="none" stroke="rgba(255,255,255,0.78)" stroke-width="9" stroke-linecap="round"/>
      </g>
    </svg>
  `,

  // ======================== 4 BATTLE GEAR ICONS ========================
  gear_shield: `
    <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 256 256">
      <defs>
        <linearGradient id="shBlue" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stop-color="#6ae8ff"/>
          <stop offset="55%" stop-color="#2299d6"/>
          <stop offset="100%" stop-color="#114b82"/>
        </linearGradient>
        <linearGradient id="shRim" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stop-color="#ffe885"/>
          <stop offset="100%" stop-color="#d48806"/>
        </linearGradient>
      </defs>
      <g transform="translate(128 132)">
        <!-- Outer Gold Rim Heater Shield -->
        <path d="M0,-96 L80,-66 V8 C80,62 42,96 0,108 C-42,96 -80,62 -80,8 V-66 Z" fill="url(#shRim)" stroke="${INK}" stroke-width="9" stroke-linejoin="round"/>
        <!-- Inner Cyan Armored Body -->
        <path d="M0,-76 L62,-52 V6 C62,48 32,76 0,88 C-32,76 -62,48 -62,6 V-52 Z" fill="url(#shBlue)" stroke="${INK}" stroke-width="6" stroke-linejoin="round"/>
        <!-- Right-Half Cel Shadow -->
        <path d="M0,-76 L62,-52 V6 C62,48 32,76 0,88 Z" fill="rgba(10,34,74,0.24)"/>
        <!-- Heroic Duct Tape Cross-Strips (Signature Silly Touch!) -->
        <rect x="-54" y="-12" width="108" height="22" rx="4" transform="rotate(-24)" fill="#d8dee9" stroke="${INK}" stroke-width="5.5"/>
        <rect x="-54" y="-12" width="108" height="22" rx="4" transform="rotate(24)" fill="#e8edf7" stroke="${INK}" stroke-width="5.5"/>
        <!-- Golden Star Boss -->
        <polygon points="0,-28 8,-8 28,-6 12,8 17,28 0,17 -17,28 -12,8 -28,-6 -8,-8" fill="#ffca3a" stroke="${INK}" stroke-width="6" stroke-linejoin="round"/>
        <!-- Top-Left Glossy Streak -->
        <path d="M-46,-40 L-12,-54" stroke="#ffffff" stroke-width="8" stroke-linecap="round"/>
      </g>
    </svg>
  `,

  gear_parry: `
    <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 256 256">
      <defs>
        <linearGradient id="prMetal" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stop-color="#f2f7ff"/>
          <stop offset="55%" stop-color="#9cb2d6"/>
          <stop offset="100%" stop-color="#4e6187"/>
        </linearGradient>
      </defs>
      <!-- Sweeping Cyan Deflection Arc -->
      <path d="M40,186 C20,110 66,34 156,28" fill="none" stroke="${INK}" stroke-width="26" stroke-linecap="round"/>
      <path d="M40,186 C20,110 66,34 156,28" fill="none" stroke="#4fd1e8" stroke-width="14" stroke-linecap="round"/>
      <path d="M48,158 C38,104 72,48 142,38" fill="none" stroke="#d9fbff" stroke-width="5" stroke-linecap="round"/>
      <!-- Armored Gauntlet Raised in Deflect -->
      <g transform="translate(142 146) rotate(-14)">
        <rect x="-42" y="18" width="84" height="54" rx="14" fill="#2299d6" stroke="${INK}" stroke-width="8"/>
        <rect x="-48" y="4" width="96" height="22" rx="8" fill="#ffca3a" stroke="${INK}" stroke-width="7"/>
        <rect x="-42" y="-58" width="84" height="68" rx="22" fill="url(#prMetal)" stroke="${INK}" stroke-width="8"/>
        <!-- Armored Knuckle Plates -->
        <line x1="-20" y1="-54" x2="-20" y2="-10" stroke="${INK}" stroke-width="5"/>
        <line x1="2" y1="-54" x2="2" y2="-10" stroke="${INK}" stroke-width="5"/>
        <line x1="22" y1="-52" x2="22" y2="-10" stroke="${INK}" stroke-width="5"/>
        <!-- Thumb Guard -->
        <path d="M-42,-16 C-66,-18 -68,14 -42,16 Z" fill="url(#prMetal)" stroke="${INK}" stroke-width="7"/>
        <path d="M-30,-42 H22" stroke="#ffffff" stroke-width="6" stroke-linecap="round"/>
      </g>
      <!-- Golden Clash Impact Star -->
      <polygon points="184,36 194,62 222,64 200,80 208,106 184,90 160,106 168,80 146,64 174,62" fill="#ffca3a" stroke="${INK}" stroke-width="6" stroke-linejoin="round"/>
    </svg>
  `,

  gear_counter: `
    <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 256 256">
      <defs>
        <radialGradient id="cntGlove" cx="35%" cy="32%" r="68%">
          <stop offset="0%" stop-color="#ff858d"/>
          <stop offset="55%" stop-color="#ff3b4b"/>
          <stop offset="100%" stop-color="#a81422"/>
        </radialGradient>
      </defs>
      <!-- Comic Impact Burst Backdrop -->
      <polygon points="128,18 152,58 198,38 188,84 236,96 200,130 232,170 184,174 182,222 140,196 112,232 94,188 46,200 62,154 20,132 60,104 38,58 88,68" fill="#ffca3a" stroke="${INK}" stroke-width="8" stroke-linejoin="round"/>
      <!-- Punching Crimson Boxing Glove -->
      <g transform="translate(128 134) rotate(-18)">
        <!-- Wrist Cuff & Laces -->
        <rect x="-78" y="-26" width="42" height="58" rx="10" fill="#fff8e6" stroke="${INK}" stroke-width="8"/>
        <line x1="-66" y1="-10" x2="-46" y2="-10" stroke="#ff3b4b" stroke-width="5" stroke-linecap="round"/>
        <line x1="-66" y1="6" x2="-46" y2="6" stroke="#ff3b4b" stroke-width="5" stroke-linecap="round"/>
        <!-- Oversized Glossy Fist -->
        <path d="M-42,-38 C-14,-64 56,-62 76,-28 C90,-4 84,42 54,54 C24,66 -18,54 -42,36 Z" fill="url(#cntGlove)" stroke="${INK}" stroke-width="9" stroke-linejoin="round"/>
        <!-- Curled Thumb -->
        <path d="M-24,18 C-4,8 28,16 32,36 C36,52 4,62 -20,48 Z" fill="#e62938" stroke="${INK}" stroke-width="7"/>
        <!-- Glossy Curved Comic Shine -->
        <path d="M-12,-38 C12,-46 42,-42 56,-24" fill="none" stroke="rgba(255,255,255,0.75)" stroke-width="10" stroke-linecap="round"/>
      </g>
    </svg>
  `,

  gear_slot: `
    <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 256 256">
      <defs>
        <linearGradient id="slWood" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stop-color="#d99452"/>
          <stop offset="55%" stop-color="#a86428"/>
          <stop offset="100%" stop-color="#703d14"/>
        </linearGradient>
      </defs>
      <g transform="translate(128 134)">
        <!-- Heavy Oak Weapon Rack Crate -->
        <rect x="-86" y="-76" width="172" height="156" rx="18" fill="url(#slWood)" stroke="${INK}" stroke-width="9"/>
        <!-- Plank Seams -->
        <line x1="-82" y1="-24" x2="82" y2="-24" stroke="${INK}" stroke-width="5"/>
        <line x1="-82" y1="28" x2="82" y2="28" stroke="${INK}" stroke-width="5"/>
        <!-- Inner Recessed Dark Slot -->
        <rect x="-62" y="-52" width="124" height="108" rx="12" fill="#2a2138" stroke="${INK}" stroke-width="7"/>
        <!-- Brass Corner Brackets -->
        <path d="M-86,-46 V-76 H-56 M86,-46 V-76 H56 M-86,50 V80 H-56 M86,50 V80 H56" fill="none" stroke="#ffca3a" stroke-width="11" stroke-linecap="round" stroke-linejoin="round"/>
        <!-- Big Glowing Gold PLUS Emblem -->
        <path d="M-14,-36 H14 V-12 H38 V16 H14 V40 H-14 V16 H-38 V-12 H-14 Z" fill="#4ce08a" stroke="${INK}" stroke-width="7" stroke-linejoin="round"/>
        <path d="M-6,-28 H6" stroke="#c8ffde" stroke-width="5" stroke-linecap="round"/>
      </g>
    </svg>
  `,

  // ======================== 6 HD CARTOON TARGET DUMMIES ========================
  dummy_straw: `
    <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 256 256">
      <defs>
        <linearGradient id="stBurlap" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stop-color="#f2d29b"/>
          <stop offset="60%" stop-color="#cfa05e"/>
          <stop offset="100%" stop-color="#9e6d32"/>
        </linearGradient>
      </defs>
      <g transform="translate(128 134)">
        <!-- Wooden Post & Crossbar Arms -->
        <rect x="-12" y="42" width="24" height="68" rx="6" fill="#9c5a27" stroke="${INK}" stroke-width="8"/>
        <rect x="-92" y="-12" width="184" height="22" rx="10" fill="#b56b32" stroke="${INK}" stroke-width="8"/>
        <!-- Straw Tufts poking out of sleeves -->
        <g fill="#ffca3a" stroke="${INK}" stroke-width="5" stroke-linejoin="round">
          <polygon points="-88,-10 -108,-22 -96,-2 -112,8 -88,8"/>
          <polygon points="88,-10 108,-22 96,-2 112,8 88,8"/>
          <polygon points="-24,-84 -42,-106 -14,-90 0,-112 12,-90 36,-104 22,-82"/>
        </g>
        <!-- Plump Burlap Torso Sack -->
        <rect x="-46" y="-26" width="92" height="94" rx="22" fill="url(#stBurlap)" stroke="${INK}" stroke-width="8"/>
        <!-- Painted Red & White Target Bullseye -->
        <circle cx="0" cy="22" r="30" fill="#ff4757" stroke="${INK}" stroke-width="5.5"/>
        <circle cx="0" cy="22" r="19" fill="#fff8e6" stroke="${INK}" stroke-width="4.5"/>
        <circle cx="0" cy="22" r="8" fill="#ff4757"/>
        <!-- Goofy Burlap Head -->
        <rect x="-36" y="-88" width="72" height="62" rx="24" fill="url(#stBurlap)" stroke="${INK}" stroke-width="8"/>
        <!-- Stitched Button Eyes & Wobbly Grin -->
        <circle cx="-14" cy="-60" r="8" fill="#2b2138" stroke="${INK}" stroke-width="3.5"/>
        <path d="M-17,-63 L-11,-57 M-11,-63 L-17,-57" stroke="#fff8e6" stroke-width="2.8" stroke-linecap="round"/>
        <circle cx="15" cy="-58" r="9.5" fill="#4fd1e8" stroke="${INK}" stroke-width="3.5"/>
        <circle cx="15" cy="-58" r="3" fill="${INK}"/>
        <path d="M-16,-40 Q0,-30 16,-42" fill="none" stroke="${INK}" stroke-width="5" stroke-linecap="round"/>
        <line x1="-8" y1="-39" x2="-8" y2="-33" stroke="${INK}" stroke-width="3.5"/>
        <line x1="6" y1="-39" x2="6" y2="-33" stroke="${INK}" stroke-width="3.5"/>
      </g>
    </svg>
  `,

  dummy_tincan: `
    <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 256 256">
      <defs>
        <linearGradient id="tcSteel" x1="0" y1="0" x2="1" y2="0">
          <stop offset="0%" stop-color="#f2f6ff"/>
          <stop offset="48%" stop-color="#aeb9d1"/>
          <stop offset="100%" stop-color="#606b87"/>
        </linearGradient>
      </defs>
      <g transform="translate(128 136)">
        <!-- Red Feather Duster Plume on Top -->
        <path d="M-8,-92 C-42,-120 -66,-92 -42,-72 C-24,-78 -8,-78 6,-82 Z" fill="#ff4757" stroke="${INK}" stroke-width="7" stroke-linejoin="round"/>
        <!-- Metal Stand Post & Pipe Arms -->
        <rect x="-12" y="46" width="24" height="62" rx="6" fill="#606b87" stroke="${INK}" stroke-width="8"/>
        <rect x="-92" y="-12" width="184" height="20" rx="8" fill="url(#tcSteel)" stroke="${INK}" stroke-width="8"/>
        <!-- Corrugated Soup-Can Torso -->
        <rect x="-48" y="-26" width="96" height="94" rx="14" fill="url(#tcSteel)" stroke="${INK}" stroke-width="8"/>
        <line x1="-44" y1="-8" x2="44" y2="-8" stroke="rgba(22,16,32,0.35)" stroke-width="4"/>
        <line x1="-44" y1="50" x2="44" y2="50" stroke="rgba(22,16,32,0.35)" stroke-width="4"/>
        <!-- Painted Target on Can -->
        <circle cx="0" cy="22" r="28" fill="#ff9f43" stroke="${INK}" stroke-width="5.5"/>
        <circle cx="0" cy="22" r="17" fill="#fff8e6" stroke="${INK}" stroke-width="4"/>
        <circle cx="0" cy="22" r="7" fill="#ff4757"/>
        <!-- Bucket Knight Helmet Head -->
        <rect x="-38" y="-88" width="76" height="64" rx="18" fill="url(#tcSteel)" stroke="${INK}" stroke-width="8"/>
        <!-- Visor Slit with Glowing Eyes -->
        <rect x="-28" y="-64" width="56" height="18" rx="6" fill="#1b1d2b" stroke="${INK}" stroke-width="5"/>
        <circle cx="-12" cy="-55" r="5" fill="#ffca3a"/>
        <circle cx="12" cy="-55" r="5" fill="#ffca3a"/>
        <!-- Vertical Specular Chrome Shine -->
        <path d="M-26,-80 V-32 M-34,-18 V58" stroke="rgba(255,255,255,0.68)" stroke-width="7" stroke-linecap="round"/>
      </g>
    </svg>
  `,

  dummy_splash: `
    <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 256 256">
      <defs>
        <linearGradient id="spOak" x1="0" y1="0" x2="1" y2="0">
          <stop offset="0%" stop-color="#e39d5b"/>
          <stop offset="52%" stop-color="#b56c32"/>
          <stop offset="100%" stop-color="#784015"/>
        </linearGradient>
      </defs>
      <g transform="translate(128 142)">
        <!-- Splashing Cyan Water Crown -->
        <path d="M-56,-56 C-72,-90 -36,-98 -20,-74 C-8,-108 26,-106 34,-74 C56,-94 82,-76 58,-54 Z" fill="#4fd1e8" stroke="${INK}" stroke-width="7" stroke-linejoin="round"/>
        <!-- Tiny Rubber Duck Bobbing on Top! -->
        <circle cx="6" cy="-76" r="16" fill="#ffca3a" stroke="${INK}" stroke-width="6"/>
        <polygon points="20,-78 32,-74 20,-68" fill="#ff7a29" stroke="${INK}" stroke-width="4" stroke-linejoin="round"/>
        <circle cx="12" cy="-80" r="3" fill="${INK}"/>
        <!-- Plump Curved Wooden Barrel -->
        <path d="M-54,-56 C-76,-10 -76,42 -54,82 H54 C76,42 76,-10 54,-56 Z" fill="url(#spOak)" stroke="${INK}" stroke-width="9" stroke-linejoin="round"/>
        <!-- Iron Barrel Hoops -->
        <path d="M-64,-24 Q0,-12 64,-24" fill="none" stroke="#475069" stroke-width="14"/>
        <path d="M-64,-24 Q0,-12 64,-24" fill="none" stroke="${INK}" stroke-width="4" stroke-dasharray="140"/>
        <path d="M-64,46 Q0,58 64,46" fill="none" stroke="#475069" stroke-width="14"/>
        <!-- Bullseye Painted on Barrel -->
        <circle cx="0" cy="14" r="28" fill="#22b8cf" stroke="${INK}" stroke-width="5.5"/>
        <circle cx="0" cy="14" r="17" fill="#fff8e6" stroke="${INK}" stroke-width="4"/>
        <circle cx="0" cy="14" r="7" fill="#ff4757"/>
        <!-- Glossy Water Droplets -->
        <circle cx="-78" cy="-84" r="8" fill="#8cf5ff" stroke="${INK}" stroke-width="4"/>
        <circle cx="80" cy="-78" r="7" fill="#8cf5ff" stroke="${INK}" stroke-width="4"/>
      </g>
    </svg>
  `,

  dummy_bbq: `
    <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 256 256">
      <defs>
        <radialGradient id="bbqRed" cx="35%" cy="30%" r="68%">
          <stop offset="0%" stop-color="#ff7a82"/>
          <stop offset="55%" stop-color="#e0313f"/>
          <stop offset="100%" stop-color="#8a1420"/>
        </radialGradient>
      </defs>
      <!-- Curling Cartoon Smoke Puffs -->
      <g fill="#e8edf7" stroke="${INK}" stroke-width="6">
        <circle cx="96" cy="40" r="16"/><circle cx="122" cy="28" r="20"/><circle cx="150" cy="44" r="14"/>
      </g>
      <g transform="translate(128 142)">
        <!-- Tripod Legs & Wheel -->
        <line x1="-38" y1="34" x2="-58" y2="90" stroke="${INK}" stroke-width="12" stroke-linecap="round"/>
        <line x1="38" y1="34" x2="58" y2="90" stroke="${INK}" stroke-width="12" stroke-linecap="round"/>
        <line x1="0" y1="42" x2="0" y2="92" stroke="${INK}" stroke-width="12" stroke-linecap="round"/>
        <circle cx="-58" cy="88" r="14" fill="#3a4054" stroke="${INK}" stroke-width="6"/>
        <circle cx="-58" cy="88" r="5" fill="#dce4f5"/>
        <!-- Bottom Kettle Bowl -->
        <path d="M-72,-6 H72 C72,44 38,66 0,66 C-38,66 -72,44 -72,-6 Z" fill="url(#bbqRed)" stroke="${INK}" stroke-width="9" stroke-linejoin="round"/>
        <!-- Glowing Hot Coals & Flame Rim -->
        <ellipse cx="0" cy="-8" rx="68" ry="18" fill="#ff9f43" stroke="${INK}" stroke-width="7"/>
        <path d="M-40,-10 L-28,-32 L-12,-14 L4,-38 L22,-14 L40,-28 L48,-8 Z" fill="#ffca3a" stroke="${INK}" stroke-width="5" stroke-linejoin="round"/>
        <!-- Popped Tilted Dome Lid -->
        <g transform="translate(-8 -38) rotate(-14)">
          <path d="M-66,14 C-66,-34 -34,-54 0,-54 C34,-54 66,-34 66,14 Z" fill="url(#bbqRed)" stroke="${INK}" stroke-width="9" stroke-linejoin="round"/>
          <rect x="-18" y="-68" width="36" height="16" rx="6" fill="#3a4054" stroke="${INK}" stroke-width="6"/>
          <path d="M-42,-16 A44,44 0 0,1 -6,-38" fill="none" stroke="rgba(255,255,255,0.65)" stroke-width="8" stroke-linecap="round"/>
        </g>
        <!-- Cheeky Flame Bullseye on Belly -->
        <circle cx="0" cy="30" r="20" fill="#ffca3a" stroke="${INK}" stroke-width="5"/>
        <path d="M0,16 C10,24 12,36 0,44 C-12,36 -10,24 0,16 Z" fill="#ff4757"/>
      </g>
    </svg>
  `,

  dummy_toasterbot: `
    <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 256 256">
      <defs>
        <linearGradient id="tbChrome" x1="0" y1="0" x2="1" y2="0">
          <stop offset="0%" stop-color="#ffffff"/>
          <stop offset="46%" stop-color="#c3cfe6"/>
          <stop offset="100%" stop-color="#6b7899"/>
        </linearGradient>
      </defs>
      <g transform="translate(128 144)">
        <!-- Popping Golden Buttered Toast Ears! -->
        <path d="M-48,-66 C-52,-104 -10,-108 -6,-72 V-52 H-48 Z" fill="#f0ad4e" stroke="${INK}" stroke-width="7" stroke-linejoin="round"/>
        <path d="M6,-72 C10,-108 52,-104 48,-66 V-52 H6 Z" fill="#f0ad4e" stroke="${INK}" stroke-width="7" stroke-linejoin="round"/>
        <rect x="-36" y="-82" width="14" height="12" rx="3" fill="#fff3a1"/>
        <rect x="20" y="-82" width="14" height="12" rx="3" fill="#fff3a1"/>
        <!-- Spring Coil Pedestal -->
        <path d="M-24,46 L24,58 L-24,72 L24,84 H-24" fill="none" stroke="${INK}" stroke-width="14" stroke-linecap="round" stroke-linejoin="round"/>
        <path d="M-24,46 L24,58 L-24,72 L24,84 H-24" fill="none" stroke="#aeb9d1" stroke-width="6" stroke-linecap="round" stroke-linejoin="round"/>
        <!-- Chrome Toaster Head/Torso -->
        <rect x="-70" y="-58" width="140" height="106" rx="28" fill="url(#tbChrome)" stroke="${INK}" stroke-width="9"/>
        <!-- Side Red Lever -->
        <rect x="70" y="-6" width="20" height="16" rx="6" fill="#ff4757" stroke="${INK}" stroke-width="6"/>
        <!-- Glowing Cyan Robot Visor -->
        <rect x="-52" y="-34" width="104" height="38" rx="12" fill="#182038" stroke="${INK}" stroke-width="6"/>
        <rect x="-38" y="-22" width="76" height="14" rx="6" fill="#4fd1e8"/>
        <circle cx="-16" cy="-15" r="5" fill="#ffffff"/>
        <circle cx="16" cy="-15" r="5" fill="#ffffff"/>
        <!-- Electric Bolt Chest Gauge -->
        <path d="M4,10 L-12,30 L0,30 L-6,44 L14,22 L2,22 Z" fill="#ffca3a" stroke="${INK}" stroke-width="4.5" stroke-linejoin="round"/>
        <!-- Gloss Highlight -->
        <path d="M-54,-42 V28" stroke="rgba(255,255,255,0.75)" stroke-width="8" stroke-linecap="round"/>
      </g>
      <!-- Sparks -->
      <path d="M206,50 L218,62 L204,70" fill="none" stroke="#ffca3a" stroke-width="6" stroke-linecap="round"/>
    </svg>
  `,

  dummy_goldtrophy: `
    <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 256 256">
      <defs>
        <linearGradient id="gtGold" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stop-color="#fff8b0"/>
          <stop offset="45%" stop-color="#ffca3a"/>
          <stop offset="85%" stop-color="#d98a00"/>
          <stop offset="100%" stop-color="#9e5a00"/>
        </linearGradient>
      </defs>
      <g transform="translate(128 134)">
        <!-- Ornate Curved Handles -->
        <path d="M-54,-56 C-96,-56 -96,12 -46,16" fill="none" stroke="${INK}" stroke-width="20" stroke-linecap="round"/>
        <path d="M-54,-56 C-96,-56 -96,12 -46,16" fill="none" stroke="#ffca3a" stroke-width="9" stroke-linecap="round"/>
        <path d="M54,-56 C96,-56 96,12 46,16" fill="none" stroke="${INK}" stroke-width="20" stroke-linecap="round"/>
        <path d="M54,-56 C96,-56 96,12 46,16" fill="none" stroke="#ffca3a" stroke-width="9" stroke-linecap="round"/>
        <!-- Mahogany Pedestal Base -->
        <rect x="-54" y="64" width="108" height="36" rx="10" fill="#6b3424" stroke="${INK}" stroke-width="8"/>
        <rect x="-32" y="74" width="64" height="16" rx="4" fill="#ffca3a" stroke="${INK}" stroke-width="4.5"/>
        <!-- Stem -->
        <path d="M-16,28 H16 L28,64 H-28 Z" fill="url(#gtGold)" stroke="${INK}" stroke-width="8" stroke-linejoin="round"/>
        <!-- Giant Golden Cup -->
        <path d="M-64,-74 H64 C64,8 40,36 0,36 C-40,36 -64,8 -64,-74 Z" fill="url(#gtGold)" stroke="${INK}" stroke-width="9" stroke-linejoin="round"/>
        <!-- Crown Rim -->
        <rect x="-70" y="-86" width="140" height="18" rx="9" fill="#ffe885" stroke="${INK}" stroke-width="8"/>
        <!-- Smug Hero Star Emblem -->
        <polygon points="0,-54 10,-28 38,-26 16,-8 24,18 0,2 -24,18 -16,-8 -38,-26 -10,-28" fill="#ffffff" stroke="${INK}" stroke-width="5.5" stroke-linejoin="round"/>
        <!-- Glossy Rim Streak -->
        <path d="M-48,-58 C-46,-20 -36,4 -18,16" fill="none" stroke="rgba(255,255,255,0.72)" stroke-width="8" stroke-linecap="round"/>
      </g>
      <!-- Dazzling Luxury Sparkles -->
      <path d="M204,34 L209,48 L223,53 L209,58 L204,72 L199,58 L185,53 L199,48 Z" fill="#fff8b0" stroke="${INK}" stroke-width="4"/>
      <path d="M44,44 L48,54 L58,58 L48,62 L44,72 L40,62 L30,58 L40,54 Z" fill="#ffffff" stroke="${INK}" stroke-width="3.5"/>
    </svg>
  `,

  // ======================== 4 HD CHIBI AVATARS (PLAYER + SWIMMER) ========================
  avatar_player: `
    <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 256 256">
      <defs>
        <linearGradient id="plHair" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stop-color="#b86b35"/>
          <stop offset="60%" stop-color="#87481e"/>
          <stop offset="100%" stop-color="#5c2c0e"/>
        </linearGradient>
        <linearGradient id="plSkin" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stop-color="#ffebd2"/>
          <stop offset="72%" stop-color="#ffd5aa"/>
          <stop offset="100%" stop-color="#edb585"/>
        </linearGradient>
        <linearGradient id="plApron" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stop-color="#5ce1e6"/>
          <stop offset="100%" stop-color="#198ca3"/>
        </linearGradient>
      </defs>
      <g transform="translate(128 134)">
        <!-- Shoulders & Blacksmith Apron -->
        <path d="M-74,98 C-74,54 -44,36 0,36 C44,36 74,54 74,98 Z" fill="#3a4361" stroke="${INK}" stroke-width="9" stroke-linejoin="round"/>
        <path d="M-40,42 H40 L48,98 H-48 Z" fill="url(#plApron)" stroke="${INK}" stroke-width="7"/>
        <!-- Leather Straps + Brass Rivets -->
        <rect x="-36" y="42" width="14" height="36" rx="4" fill="#d97724" stroke="${INK}" stroke-width="5"/>
        <rect x="22" y="42" width="14" height="36" rx="4" fill="#d97724" stroke="${INK}" stroke-width="5"/>
        <circle cx="-29" cy="68" r="5" fill="#ffca3a" stroke="${INK}" stroke-width="3"/>
        <circle cx="29" cy="68" r="5" fill="#ffca3a" stroke="${INK}" stroke-width="3"/>
        <!-- Back Spiky Chestnut Hair -->
        <path d="M-84,-6 L-98,-40 L-68,-44 L-76,-84 L-32,-70 L-8,-104 L24,-74 L68,-88 L62,-48 L96,-36 L78,-2 Z" fill="url(#plHair)" stroke="${INK}" stroke-width="9" stroke-linejoin="round"/>
        <!-- Ears -->
        <circle cx="-64" cy="-6" r="16" fill="#ffd5aa" stroke="${INK}" stroke-width="7"/>
        <circle cx="64" cy="-6" r="16" fill="#ffd5aa" stroke="${INK}" stroke-width="7"/>
        <!-- Chibi Face -->
        <rect x="-60" y="-56" width="120" height="106" rx="50" fill="url(#plSkin)" stroke="${INK}" stroke-width="9"/>
        <!-- Hair Bangs -->
        <path d="M-60,-28 C-40,-68 40,-68 60,-28 C38,-42 18,-32 6,-46 C-12,-28 -36,-38 -60,-28 Z" fill="url(#plHair)" stroke="${INK}" stroke-width="7" stroke-linejoin="round"/>
        <!-- Expressive Glossy Cartoon Eyes -->
        <ellipse cx="-24" cy="-2" rx="11" ry="13" fill="${INK}"/>
        <circle cx="-27" cy="-7" r="4.5" fill="#ffffff"/>
        <circle cx="-20" cy="3" r="2.2" fill="#ffffff"/>
        <ellipse cx="24" cy="-2" rx="11" ry="13" fill="${INK}"/>
        <circle cx="21" cy="-7" r="4.5" fill="#ffffff"/>
        <circle cx="28" cy="3" r="2.2" fill="#ffffff"/>
        <!-- Confident Eyebrows & Rosy Cheeks -->
        <path d="M-38,-20 Q-24,-28 -12,-20" fill="none" stroke="#5c2c0e" stroke-width="6" stroke-linecap="round"/>
        <path d="M12,-20 Q24,-28 38,-20" fill="none" stroke="#5c2c0e" stroke-width="6" stroke-linecap="round"/>
        <ellipse cx="-40" cy="14" rx="12" ry="6.5" fill="rgba(255,110,145,0.45)"/>
        <ellipse cx="40" cy="14" rx="12" ry="6.5" fill="rgba(255,110,145,0.45)"/>
        <!-- Big Cheerful Grin -->
        <path d="M-20,16 Q0,36 20,16 Z" fill="#ffffff" stroke="${INK}" stroke-width="6" stroke-linejoin="round"/>
        <!-- Oversized Brass & Cyan Forge Goggles on Forehead -->
        <rect x="-68" y="-60" width="136" height="20" rx="8" fill="#5c2c0e" stroke="${INK}" stroke-width="7"/>
        <circle cx="-28" cy="-52" r="26" fill="#ff9f43" stroke="${INK}" stroke-width="8"/>
        <circle cx="-28" cy="-52" r="16" fill="#4fd1e8" stroke="${INK}" stroke-width="5"/>
        <ellipse cx="-33" cy="-57" rx="7" ry="4" transform="rotate(-30 -33 -57)" fill="#ffffff"/>
        <circle cx="28" cy="-52" r="26" fill="#ff9f43" stroke="${INK}" stroke-width="8"/>
        <circle cx="28" cy="-52" r="16" fill="#4fd1e8" stroke="${INK}" stroke-width="5"/>
        <ellipse cx="23" cy="-57" rx="7" ry="4" transform="rotate(-30 23 -57)" fill="#ffffff"/>
      </g>
    </svg>
  `,

  avatar_player_defeat: `
    <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 256 256">
      <defs>
        <linearGradient id="plHairD" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stop-color="#b86b35"/>
          <stop offset="100%" stop-color="#5c2c0e"/>
        </linearGradient>
        <linearGradient id="plSkinD" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stop-color="#ffebd2"/>
          <stop offset="100%" stop-color="#edb585"/>
        </linearGradient>
      </defs>
      <g transform="translate(128 138)">
        <!-- Shoulders -->
        <path d="M-74,94 C-74,52 -44,36 0,36 C44,36 74,52 74,94 Z" fill="#3a4361" stroke="${INK}" stroke-width="9"/>
        <path d="M-40,42 H40 L48,94 H-48 Z" fill="#2aaec2" stroke="${INK}" stroke-width="7"/>
        <!-- Hair + Big Cartoon Head Bump! -->
        <path d="M-84,-6 L-98,-40 L-68,-44 L-76,-84 L-32,-70 L-8,-102 L24,-74 L68,-88 L62,-48 L96,-36 L78,-2 Z" fill="url(#plHairD)" stroke="${INK}" stroke-width="9" stroke-linejoin="round"/>
        <circle cx="30" cy="-88" r="20" fill="#ff8f99" stroke="${INK}" stroke-width="7"/>
        <ellipse cx="24" cy="-94" rx="6" ry="3.5" fill="#ffd6db"/>
        <!-- Face -->
        <rect x="-60" y="-56" width="120" height="106" rx="50" fill="url(#plSkinD)" stroke="${INK}" stroke-width="9"/>
        <!-- Soot Smudge & Band-Aid on Cheek -->
        <ellipse cx="-38" cy="18" rx="14" ry="8" fill="rgba(45,40,56,0.38)"/>
        <rect x="24" y="8" width="26" height="14" rx="5" transform="rotate(-18 37 15)" fill="#ffe0a8" stroke="${INK}" stroke-width="4.5"/>
        <!-- Squeezed Crying > < Eyes & Tear Streams -->
        <path d="M-40,-8 L-16,2 L-40,12" fill="none" stroke="${INK}" stroke-width="7" stroke-linecap="round" stroke-linejoin="round"/>
        <path d="M40,-8 L16,2 L40,12" fill="none" stroke="${INK}" stroke-width="7" stroke-linecap="round" stroke-linejoin="round"/>
        <path d="M-42,8 C-62,14 -72,30 -78,44" fill="none" stroke="#6ae8ff" stroke-width="10" stroke-linecap="round"/>
        <path d="M42,8 C62,14 72,30 78,44" fill="none" stroke="#6ae8ff" stroke-width="10" stroke-linecap="round"/>
        <!-- Wobbly Crying Mouth -->
        <path d="M-24,32 C-16,14 16,14 24,32 C12,38 -12,38 -24,32 Z" fill="#d94558" stroke="${INK}" stroke-width="6" stroke-linejoin="round"/>
        <!-- Crooked Goggles -->
        <g transform="rotate(-10 0 -52)">
          <rect x="-66" y="-60" width="132" height="18" rx="7" fill="#5c2c0e" stroke="${INK}" stroke-width="7"/>
          <circle cx="-28" cy="-52" r="24" fill="#ff9f43" stroke="${INK}" stroke-width="7"/>
          <circle cx="-28" cy="-52" r="14" fill="#4fd1e8" stroke="${INK}" stroke-width="4.5"/>
          <circle cx="28" cy="-52" r="24" fill="#ff9f43" stroke="${INK}" stroke-width="7"/>
          <circle cx="28" cy="-52" r="14" fill="#4fd1e8" stroke="${INK}" stroke-width="4.5"/>
          <path d="M22,-60 L34,-44" stroke="${INK}" stroke-width="3.5"/>
        </g>
      </g>
    </svg>
  `,

  avatar_swimmer: `
    <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 256 256">
      <defs>
        <linearGradient id="swSkin" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stop-color="#f7c896"/>
          <stop offset="100%" stop-color="#cf8e57"/>
        </linearGradient>
        <linearGradient id="swHair" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stop-color="#fff07a"/>
          <stop offset="100%" stop-color="#e39c14"/>
        </linearGradient>
      </defs>
      <g transform="translate(128 134)">
        <!-- Tanned Swimmer Shoulders & Striped Pool Towel -->
        <path d="M-74,98 C-74,56 -44,38 0,38 C44,38 74,56 74,98 Z" fill="url(#swSkin)" stroke="${INK}" stroke-width="9"/>
        <path d="M-56,48 C-40,80 -22,86 0,86 C22,86 40,80 56,48 L42,98 H-42 Z" fill="#4fd1e8" stroke="${INK}" stroke-width="7"/>
        <!-- Whistle Lanyard -->
        <path d="M-24,44 L0,76 L24,44" fill="none" stroke="#ff4757" stroke-width="7" stroke-linecap="round"/>
        <circle cx="0" cy="78" r="11" fill="#ffca3a" stroke="${INK}" stroke-width="5"/>
        <!-- Spiky Sun-Bleached Blond Hair -->
        <path d="M-74,-16 L-88,-54 L-54,-56 L-44,-96 L-6,-74 L24,-102 L48,-66 L86,-62 L74,-14 Z" fill="url(#swHair)" stroke="${INK}" stroke-width="9" stroke-linejoin="round"/>
        <!-- Ears & Face -->
        <circle cx="-62" cy="-4" r="15" fill="#f7c896" stroke="${INK}" stroke-width="7"/>
        <circle cx="62" cy="-4" r="15" fill="#f7c896" stroke="${INK}" stroke-width="7"/>
        <rect x="-58" y="-54" width="116" height="104" rx="48" fill="url(#swSkin)" stroke="${INK}" stroke-width="9"/>
        <!-- Confident Eyes (One Wink!) & Mega Grin -->
        <ellipse cx="-22" cy="-2" rx="10" ry="12" fill="${INK}"/>
        <circle cx="-25" cy="-6" r="4" fill="#ffffff"/>
        <path d="M12,-2 Q24,-14 36,-2" fill="none" stroke="${INK}" stroke-width="7" stroke-linecap="round"/>
        <path d="M-22,16 Q0,38 22,16 Z" fill="#ffffff" stroke="${INK}" stroke-width="6" stroke-linejoin="round"/>
        <!-- Bright Cyan Swim Goggles on Forehead -->
        <rect x="-64" y="-58" width="128" height="16" rx="6" fill="#ff4757" stroke="${INK}" stroke-width="6"/>
        <ellipse cx="-26" cy="-50" rx="26" ry="18" fill="#4fd1e8" stroke="${INK}" stroke-width="7"/>
        <ellipse cx="-32" cy="-54" rx="9" ry="4.5" fill="#ffffff"/>
        <ellipse cx="26" cy="-50" rx="26" ry="18" fill="#4fd1e8" stroke="${INK}" stroke-width="7"/>
        <ellipse cx="20" cy="-54" rx="9" ry="4.5" fill="#ffffff"/>
      </g>
    </svg>
  `,

  avatar_swimmer_defeat: `
    <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 256 256">
      <g transform="translate(128 138)">
        <path d="M-74,94 C-74,56 -44,38 0,38 C44,38 74,56 74,94 Z" fill="#e8b37d" stroke="${INK}" stroke-width="9"/>
        <path d="M-54,48 L42,94 H-42 Z" fill="#4fd1e8" stroke="${INK}" stroke-width="7"/>
        <!-- Droopy Wet Blond Hair -->
        <path d="M-76,-12 C-86,-66 -46,-92 0,-88 C46,-92 86,-66 76,-12 Z" fill="#e6b830" stroke="${INK}" stroke-width="9"/>
        <!-- Head Bump -->
        <circle cx="-28" cy="-86" r="19" fill="#ff8f99" stroke="${INK}" stroke-width="7"/>
        <!-- Face -->
        <rect x="-58" y="-54" width="116" height="104" rx="48" fill="#f7c896" stroke="${INK}" stroke-width="9"/>
        <!-- Draped Green Pool Seaweed Flop -->
        <path d="M10,-80 C34,-66 56,-42 46,-10 C38,-28 24,-34 12,-20 C6,-42 0,-60 10,-80 Z" fill="#38b057" stroke="${INK}" stroke-width="6" stroke-linejoin="round"/>
        <!-- Crying Eyes & Tears -->
        <path d="M-38,-8 L-14,2 L-38,12" fill="none" stroke="${INK}" stroke-width="7" stroke-linecap="round" stroke-linejoin="round"/>
        <path d="M38,-8 L14,2 L38,12" fill="none" stroke="${INK}" stroke-width="7" stroke-linecap="round" stroke-linejoin="round"/>
        <path d="M-40,10 C-62,18 -72,34 -78,46" fill="none" stroke="#6ae8ff" stroke-width="10" stroke-linecap="round"/>
        <path d="M40,10 C62,18 72,34 78,46" fill="none" stroke="#6ae8ff" stroke-width="10" stroke-linecap="round"/>
        <path d="M-22,32 C-12,14 12,14 22,32 C8,38 -8,38 -22,32 Z" fill="#d94558" stroke="${INK}" stroke-width="6"/>
        <!-- Crooked Goggles -->
        <g transform="rotate(9 0 -50)">
          <ellipse cx="-26" cy="-50" rx="24" ry="16" fill="#4fd1e8" stroke="${INK}" stroke-width="7"/>
          <ellipse cx="26" cy="-50" rx="24" ry="16" fill="#4fd1e8" stroke="${INK}" stroke-width="7"/>
        </g>
      </g>
    </svg>
  `
};

// Full-Bleed Illustrated Warm Cartoon Blacksmith Workshop Backdrop for Main Menu (540x960 -> 720x1280 viewBox)
export const MAIN_MENU_WORKSHOP_SVG = `
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 720 1280" width="720" height="1280">
  <defs>
    <radialGradient id="wsHearth" cx="50%" cy="66%" r="60%">
      <stop offset="0%" stop-color="#ffaa3b" stop-opacity="0.62"/>
      <stop offset="35%" stop-color="#c94f24" stop-opacity="0.34"/>
      <stop offset="72%" stop-color="#3c1f24" stop-opacity="0.14"/>
      <stop offset="100%" stop-color="#17121c" stop-opacity="0"/>
    </radialGradient>
    <radialGradient id="wsFireCore" cx="50%" cy="70%" r="55%">
      <stop offset="0%" stop-color="#fff6b8" stop-opacity="0.95"/>
      <stop offset="45%" stop-color="#ff9f43" stop-opacity="0.8"/>
      <stop offset="80%" stop-color="#d93829" stop-opacity="0.45"/>
      <stop offset="100%" stop-color="#59181c" stop-opacity="0"/>
    </radialGradient>
    <linearGradient id="wsWall" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0%" stop-color="#1c1522"/>
      <stop offset="38%" stop-color="#2b1f27"/>
      <stop offset="76%" stop-color="#3d2724"/>
      <stop offset="100%" stop-color="#1b1216"/>
    </linearGradient>
    <linearGradient id="wsWood" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0%" stop-color="#6b422d"/>
      <stop offset="45%" stop-color="#4d2d1f"/>
      <stop offset="100%" stop-color="#291612"/>
    </linearGradient>
    <radialGradient id="wsBulb" cx="50%" cy="50%" r="50%">
      <stop offset="0%" stop-color="#fff7b8" stop-opacity="0.85"/>
      <stop offset="38%" stop-color="#ffca3a" stop-opacity="0.28"/>
      <stop offset="100%" stop-color="#ffca3a" stop-opacity="0"/>
    </radialGradient>
    <linearGradient id="wsCone" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0%" stop-color="#ffdf78" stop-opacity="0.16"/>
      <stop offset="100%" stop-color="#ffdf78" stop-opacity="0"/>
    </linearGradient>
    <radialGradient id="wsVignette" cx="50%" cy="48%" r="74%">
      <stop offset="38%" stop-color="#0d0a12" stop-opacity="0"/>
      <stop offset="100%" stop-color="#0a070f" stop-opacity="0.72"/>
    </radialGradient>
    <pattern id="wsPeg" width="28" height="28" patternUnits="userSpaceOnUse">
      <circle cx="14" cy="14" r="2.5" fill="#181118" opacity="0.58"/>
    </pattern>
  </defs>

  <!-- Warm Brick & Timber Workshop Wall -->
  <rect width="720" height="1280" fill="url(#wsWall)"/>

  <!-- Warm Stone/Brick Texture Accents -->
  <g fill="#4a312e" opacity="0.48">
    <rect x="22" y="132" width="112" height="36" rx="6"/>
    <rect x="150" y="132" width="96" height="36" rx="6"/>
    <rect x="502" y="148" width="124" height="36" rx="6"/>
    <rect x="54" y="182" width="126" height="36" rx="6"/>
    <rect x="554" y="198" width="120" height="36" rx="6"/>
    <rect x="20" y="794" width="122" height="36" rx="6"/>
    <rect x="570" y="806" width="126" height="36" rx="6"/>
    <rect x="44" y="844" width="102" height="36" rx="6"/>
    <rect x="544" y="856" width="110" height="36" rx="6"/>
  </g>

  <!-- Overhead Workshop Timber Beams -->
  <rect x="0" y="0" width="720" height="76" fill="#231719"/>
  <rect x="0" y="68" width="720" height="10" fill="#3b2624"/>
  <path d="M-16,72 L156,214 L196,184 L40,56 Z" fill="#32201f" stroke="#140d12" stroke-width="6"/>
  <path d="M736,72 L564,214 L524,184 L680,56 Z" fill="#32201f" stroke="#140d12" stroke-width="6"/>

  <!-- Soft Light Cones from Hanging String Bulbs -->
  <polygon points="118,160 12,560 226,560" fill="url(#wsCone)"/>
  <polygon points="272,164 152,580 392,580" fill="url(#wsCone)"/>
  <polygon points="448,158 328,580 568,580" fill="url(#wsCone)"/>
  <polygon points="604,148 498,560 710,560" fill="url(#wsCone)"/>

  <!-- Left & Right Workshop Pegboards with Colorful Silly Silhouettes -->
  <g opacity="0.92">
    <rect x="22" y="246" width="182" height="476" rx="18" fill="#452f28" stroke="#140d12" stroke-width="7"/>
    <rect x="30" y="254" width="166" height="460" rx="12" fill="url(#wsPeg)"/>
    <!-- Wooden Mini Shelf -->
    <rect x="26" y="458" width="174" height="18" rx="6" fill="#6b422d" stroke="#140d12" stroke-width="5"/>
    <!-- Hanging Silver Duct Tape Roll -->
    <circle cx="144" cy="346" r="34" fill="#6b758c" stroke="#140d12" stroke-width="6" opacity="0.62"/>
    <circle cx="144" cy="346" r="14" fill="#452f28" stroke="#140d12" stroke-width="5"/>
    <!-- Hanging Wooden Bat -->
    <g transform="translate(76 364) rotate(-14)" opacity="0.65">
      <rect x="-12" y="-68" width="24" height="126" rx="11" fill="#8f5c34" stroke="#140d12" stroke-width="6"/>
      <rect x="-14" y="34" width="28" height="22" rx="6" fill="#34384a" stroke="#140d12" stroke-width="5"/>
    </g>
    <!-- Hanging Mallet & Spark Flask on Lower Pegs -->
    <g transform="translate(96 564) rotate(12)" opacity="0.62">
      <rect x="-10" y="-12" width="20" height="104" rx="8" fill="#8f5c34" stroke="#140d12" stroke-width="6"/>
      <rect x="-42" y="-44" width="84" height="42" rx="10" fill="#5e6885" stroke="#140d12" stroke-width="6"/>
    </g>

    <rect x="516" y="246" width="182" height="476" rx="18" fill="#452f28" stroke="#140d12" stroke-width="7"/>
    <rect x="524" y="254" width="166" height="460" rx="12" fill="url(#wsPeg)"/>
    <rect x="520" y="458" width="174" height="18" rx="6" fill="#6b422d" stroke="#140d12" stroke-width="5"/>
    <!-- Hanging Crimson Plunger -->
    <g transform="translate(578 366) rotate(10)" opacity="0.66">
      <rect x="-8" y="-70" width="16" height="118" rx="8" fill="#9c6338" stroke="#140d12" stroke-width="6"/>
      <path d="M-34,48 C-34,14 34,14 34,48 Z" fill="#b83745" stroke="#140d12" stroke-width="6"/>
    </g>
    <!-- Hanging Cast-Iron Skillet -->
    <g transform="translate(642 560)" opacity="0.65">
      <rect x="-8" y="-82" width="16" height="58" rx="7" fill="#3f465c" stroke="#140d12" stroke-width="6"/>
      <circle cx="0" cy="8" r="42" fill="#363c50" stroke="#140d12" stroke-width="6"/>
      <circle cx="0" cy="8" r="28" fill="#2a2f40"/>
    </g>
  </g>

  <!-- Central Arched Brick Blacksmith Forge Hearth -->
  <path d="M168,972 V506 C168,366 552,366 552,506 V972 Z" fill="#332224" stroke="#140d12" stroke-width="8"/>
  <!-- Decorative Stone Arch Bricks -->
  <path d="M192,972 V522 C192,406 528,406 528,522 V972 Z" fill="#4a2e2a" stroke="#140d12" stroke-width="6" stroke-dasharray="46 12"/>
  <path d="M222,972 V540 C222,440 498,440 498,540 V972 Z" fill="#241317" stroke="#140d12" stroke-width="7"/>

  <!-- Warm Roaring Cartoon Hearth Fire & Glowing Coal Bed (No Flat Ovals!) -->
  <ellipse cx="360" cy="896" rx="146" ry="74" fill="url(#wsFireCore)"/>
  <path d="M244,968 C240,912 268,856 292,882 C304,820 342,786 356,846 C378,798 418,828 424,884 C452,854 480,906 476,968 Z" fill="#ff7a29" opacity="0.72"/>
  <path d="M276,968 C278,924 304,884 324,904 C338,856 376,848 392,900 C414,882 444,918 444,968 Z" fill="#ffca3a" opacity="0.82"/>
  <path d="M308,968 C314,936 338,914 360,926 C382,912 406,936 412,968 Z" fill="#fff6b8" opacity="0.9"/>
  <!-- Glowing Charcoal Chunks at Base -->
  <g fill="#2b1514" stroke="#ff9f43" stroke-width="3" opacity="0.88">
    <polygon points="248,966 270,942 302,948 310,968"/>
    <polygon points="316,968 338,944 374,946 388,968"/>
    <polygon points="396,968 416,942 454,946 472,968"/>
  </g>
  <rect width="720" height="1280" fill="url(#wsHearth)"/>

  <!-- Festive Hanging Workshop String Lights -->
  <path d="M0,114 Q180,192 360,152 T720,122" fill="none" stroke="#140d12" stroke-width="6"/>
  <g>
    <circle cx="118" cy="160" r="76" fill="url(#wsBulb)"/>
    <circle cx="118" cy="160" r="12" fill="#fff7b2" stroke="#140d12" stroke-width="4.5"/>
    <circle cx="272" cy="164" r="84" fill="url(#wsBulb)"/>
    <circle cx="272" cy="164" r="13" fill="#ffca3a" stroke="#140d12" stroke-width="4.5"/>
    <circle cx="448" cy="158" r="84" fill="url(#wsBulb)"/>
    <circle cx="448" cy="158" r="13" fill="#fff7b2" stroke="#140d12" stroke-width="4.5"/>
    <circle cx="604" cy="148" r="76" fill="url(#wsBulb)"/>
    <circle cx="604" cy="148" r="12" fill="#ffca3a" stroke="#140d12" stroke-width="4.5"/>
  </g>

  <!-- Heavy Oak Foreground Workbench & Warm Lit Rim -->
  <rect x="-10" y="968" width="740" height="320" fill="url(#wsWood)" stroke="#140d12" stroke-width="8"/>
  <rect x="-10" y="968" width="740" height="28" fill="#8c573c" stroke="#140d12" stroke-width="6"/>
  <line x1="0" y1="974" x2="720" y2="974" stroke="rgba(255,214,130,0.45)" stroke-width="4"/>
  <line x1="0" y1="1064" x2="720" y2="1064" stroke="#241510" stroke-width="5" opacity="0.72"/>
  <line x1="0" y1="1158" x2="720" y2="1158" stroke="#241510" stroke-width="5" opacity="0.72"/>

  <!-- Heavy Blacksmith Anvil Resting on Foreground Bench (Warm Rim Lit!) -->
  <g transform="translate(360 1076)" opacity="0.82">
    <path d="M-126,-26 L126,-26 L170,-8 L96,12 L68,58 L104,76 L104,92 L-104,92 L-104,76 L-68,58 L-92,12 L-170,-6 Z" fill="#252436" stroke="#0c0a12" stroke-width="8" stroke-linejoin="round"/>
    <path d="M-118,-24 L118,-24 L152,-10 L86,-2 L-86,-2 L-148,-8 Z" fill="#5e678a"/>
    <path d="M-108,-22 H108" stroke="rgba(255,202,58,0.55)" stroke-width="5" stroke-linecap="round"/>
  </g>

  <!-- Warm Drifting Furnace Embers -->
  <g opacity="0.88">
    <circle cx="144" cy="760" r="5" fill="#ffca3a"/>
    <circle cx="230" cy="690" r="4" fill="#ff9f43"/>
    <circle cx="512" cy="720" r="5.5" fill="#fff3a1"/>
    <circle cx="586" cy="640" r="4.5" fill="#ff9f43"/>
    <circle cx="192" cy="340" r="4" fill="#ffca3a"/>
    <circle cx="496" cy="310" r="4.5" fill="#ffca3a"/>
    <circle cx="322" cy="242" r="3.5" fill="#fff3a1"/>
    <circle cx="628" cy="860" r="5" fill="#ff9f43"/>
    <circle cx="288" cy="806" r="4" fill="#fff3a1"/>
    <circle cx="436" cy="792" r="4.5" fill="#ffca3a"/>
  </g>

  <!-- Soft Cinematic Framing Vignette -->
  <rect width="720" height="1280" fill="url(#wsVignette)"/>
</svg>
`;
