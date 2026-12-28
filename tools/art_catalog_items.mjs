// Saturday-Morning HD Cartoon SVG Catalog — Final 11 Missing Base Items (bringing ITEMS to 111/111 HD!)
// Style Bible: Bold #161020 ink outlines, vibrant two-tone cel-shading, glossy white comic highlights,
// diagonal arcade framing, zero text, zero cast shadows, 256x256 viewBox supersampled down to 112x112.

const INK = "#161020";

export const MISSING_ITEMS_SVG = {
  guitaramp: `
    <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 256 256">
      <defs>
        <linearGradient id="ampBody" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stop-color="#3c3f52"/>
          <stop offset="55%" stop-color="#252838"/>
          <stop offset="100%" stop-color="#191b28"/>
        </linearGradient>
        <linearGradient id="ampGrill" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stop-color="#f2e4c4"/>
          <stop offset="100%" stop-color="#c9b489"/>
        </linearGradient>
        <linearGradient id="ampGold" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stop-color="#ffe47a"/>
          <stop offset="100%" stop-color="#e39a1c"/>
        </linearGradient>
      </defs>
      <g transform="translate(128 134) rotate(-6)">
        <!-- Handle -->
        <path d="M-38,-68 C-38,-92 38,-92 38,-68" fill="none" stroke="${INK}" stroke-width="16" stroke-linecap="round"/>
        <path d="M-38,-68 C-38,-92 38,-92 38,-68" fill="none" stroke="#ff6b4a" stroke-width="7" stroke-linecap="round"/>
        <rect x="-46" y="-74" width="16" height="12" rx="4" fill="#d8dee9" stroke="${INK}" stroke-width="5"/>
        <rect x="30" y="-74" width="16" height="12" rx="4" fill="#d8dee9" stroke="${INK}" stroke-width="5"/>
        <!-- Main Cabinet -->
        <rect x="-86" y="-66" width="172" height="138" rx="18" fill="url(#ampBody)" stroke="${INK}" stroke-width="9"/>
        <!-- Top Specular Rim -->
        <path d="M-70,-58 H70" stroke="rgba(255,255,255,0.28)" stroke-width="5" stroke-linecap="round"/>
        <!-- Gold Control Strip -->
        <rect x="-74" y="-54" width="148" height="28" rx="8" fill="url(#ampGold)" stroke="${INK}" stroke-width="6"/>
        <circle cx="-50" cy="-40" r="8" fill="#252838" stroke="${INK}" stroke-width="4"/>
        <circle cx="-24" cy="-40" r="8" fill="#252838" stroke="${INK}" stroke-width="4"/>
        <circle cx="2" cy="-40" r="8" fill="#252838" stroke="${INK}" stroke-width="4"/>
        <circle cx="30" cy="-40" r="6" fill="#ff5964" stroke="${INK}" stroke-width="3.5"/>
        <circle cx="52" cy="-40" r="7" fill="#4fd1e8" stroke="${INK}" stroke-width="3.5"/>
        <!-- Woven Speaker Grille -->
        <rect x="-74" y="-18" width="148" height="78" rx="10" fill="url(#ampGrill)" stroke="${INK}" stroke-width="6"/>
        <!-- Grille crosshatch texture -->
        <g stroke="rgba(90,70,40,0.26)" stroke-width="3">
          <line x1="-70" y1="0" x2="70" y2="0"/><line x1="-70" y1="20" x2="70" y2="20"/><line x1="-70" y1="40" x2="70" y2="40"/>
          <line x1="-42" y1="-14" x2="-42" y2="56"/><line x1="0" y1="-14" x2="0" y2="56"/><line x1="42" y1="-14" x2="42" y2="56"/>
        </g>
        <!-- Speaker Cone Shadow -->
        <circle cx="0" cy="21" r="30" fill="rgba(25,27,40,0.28)"/>
        <circle cx="0" cy="21" r="14" fill="rgba(25,27,40,0.35)"/>
        <!-- Lightning Badge -->
        <path d="M5,-6 L-12,24 L2,24 L-7,48 L18,16 L3,16 Z" fill="#ffca3a" stroke="${INK}" stroke-width="5" stroke-linejoin="round"/>
        <!-- Brass Corner Protectors -->
        <path d="M-86,-48 V-66 H-68" fill="none" stroke="#ffca3a" stroke-width="7" stroke-linecap="round"/>
        <path d="M86,-48 V-66 H68" fill="none" stroke="#ffca3a" stroke-width="7" stroke-linecap="round"/>
        <path d="M-86,54 V72 H-68" fill="none" stroke="#ffca3a" stroke-width="7" stroke-linecap="round"/>
        <path d="M86,54 V72 H68" fill="none" stroke="#ffca3a" stroke-width="7" stroke-linecap="round"/>
        <!-- Rubber Feet -->
        <rect x="-66" y="70" width="24" height="10" rx="4" fill="#1b1d28" stroke="${INK}" stroke-width="5"/>
        <rect x="42" y="70" width="24" height="10" rx="4" fill="#1b1d28" stroke="${INK}" stroke-width="5"/>
      </g>
      <!-- Comic Sonic Vibrations -->
      <path d="M214,70 C228,82 230,104 218,118" fill="none" stroke="#4fd1e8" stroke-width="7" stroke-linecap="round"/>
      <path d="M228,58 C246,76 248,108 232,128" fill="none" stroke="#ffca3a" stroke-width="6" stroke-linecap="round"/>
    </svg>
  `,

  torch: `
    <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 256 256">
      <defs>
        <linearGradient id="tBeam" x1="0" y1="1" x2="1" y2="0">
          <stop offset="0%" stop-color="#fff8b0" stop-opacity="0.95"/>
          <stop offset="65%" stop-color="#ffca3a" stop-opacity="0.55"/>
          <stop offset="100%" stop-color="#ffca3a" stop-opacity="0"/>
        </linearGradient>
        <linearGradient id="tRed" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stop-color="#ff6b74"/>
          <stop offset="55%" stop-color="#e63946"/>
          <stop offset="100%" stop-color="#a81d2b"/>
        </linearGradient>
        <linearGradient id="tChrome" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stop-color="#f2f6ff"/>
          <stop offset="50%" stop-color="#b4c0d9"/>
          <stop offset="100%" stop-color="#6c7896"/>
        </linearGradient>
      </defs>
      <!-- Light Cone -->
      <polygon points="158,92 246,16 246,126 172,118" fill="url(#tBeam)"/>
      <g transform="translate(114 142) rotate(-42)">
        <!-- Tail Cap -->
        <rect x="-86" y="-23" width="24" height="46" rx="10" fill="url(#tChrome)" stroke="${INK}" stroke-width="8"/>
        <!-- Body Cylinder -->
        <rect x="-66" y="-25" width="114" height="50" rx="8" fill="url(#tRed)" stroke="${INK}" stroke-width="8"/>
        <!-- Grip Ribs -->
        <line x1="-42" y1="-20" x2="-42" y2="20" stroke="${INK}" stroke-width="5"/>
        <line x1="-28" y1="-20" x2="-28" y2="20" stroke="${INK}" stroke-width="5"/>
        <line x1="-14" y1="-20" x2="-14" y2="20" stroke="${INK}" stroke-width="5"/>
        <!-- Power Thumb Switch -->
        <rect x="6" y="-33" width="26" height="14" rx="5" fill="#ffca3a" stroke="${INK}" stroke-width="6"/>
        <!-- Flared Lamp Head -->
        <path d="M44,-25 L78,-42 L92,-42 L92,42 L78,42 L44,25 Z" fill="url(#tChrome)" stroke="${INK}" stroke-width="8" stroke-linejoin="round"/>
        <!-- Glowing Bulb Lens -->
        <ellipse cx="92" cy="0" rx="11" ry="38" fill="#fff7b2" stroke="${INK}" stroke-width="7"/>
        <ellipse cx="93" cy="-8" rx="5" ry="20" fill="#ffffff"/>
        <!-- Gloss Highlights -->
        <path d="M-56,-14 H36" stroke="rgba(255,255,255,0.45)" stroke-width="6" stroke-linecap="round"/>
        <path d="M54,-24 L78,-34" stroke="#ffffff" stroke-width="5" stroke-linecap="round"/>
      </g>
      <!-- Bright Comic Sparkle -->
      <path d="M214,44 L219,58 L233,63 L219,68 L214,82 L209,68 L195,63 L209,58 Z" fill="#fff7b2" stroke="${INK}" stroke-width="4" stroke-linejoin="round"/>
    </svg>
  `,

  screwdriver: `
    <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 256 256">
      <defs>
        <linearGradient id="sdHandle" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stop-color="#6ae8ff"/>
          <stop offset="55%" stop-color="#1cb5d6"/>
          <stop offset="100%" stop-color="#0d6e8c"/>
        </linearGradient>
        <linearGradient id="sdShaft" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stop-color="#ffffff"/>
          <stop offset="55%" stop-color="#b8c4db"/>
          <stop offset="100%" stop-color="#6e7a96"/>
        </linearGradient>
      </defs>
      <!-- Sonic Rings at Tip -->
      <ellipse cx="204" cy="52" rx="22" ry="12" transform="rotate(45 204 52)" fill="none" stroke="#6ae8ff" stroke-width="5"/>
      <ellipse cx="215" cy="41" rx="30" ry="15" transform="rotate(45 215 41)" fill="none" stroke="#ffca3a" stroke-width="4" stroke-dasharray="10 7"/>
      <g transform="translate(124 132) rotate(-45)">
        <!-- Metallic Shaft -->
        <rect x="6" y="-9" width="96" height="18" rx="4" fill="url(#sdShaft)" stroke="${INK}" stroke-width="7"/>
        <!-- Flared Sonic Flathead Tip -->
        <path d="M96,-9 L118,-15 L124,-8 L124,8 L118,15 L96,9 Z" fill="#6ae8ff" stroke="${INK}" stroke-width="7" stroke-linejoin="round"/>
        <circle cx="110" cy="0" r="5" fill="#ffffff"/>
        <!-- Collar -->
        <rect x="-8" y="-20" width="18" height="40" rx="6" fill="#ffca3a" stroke="${INK}" stroke-width="7"/>
        <!-- Chunky Grip Handle -->
        <rect x="-104" y="-26" width="98" height="52" rx="20" fill="url(#sdHandle)" stroke="${INK}" stroke-width="8"/>
        <!-- Dark Rubber Grip Stripes -->
        <rect x="-86" y="-12" width="66" height="9" rx="4" fill="#174157" stroke="${INK}" stroke-width="3.5"/>
        <rect x="-86" y="4" width="66" height="9" rx="4" fill="#174157" stroke="${INK}" stroke-width="3.5"/>
        <!-- Glowing Sonic Core Button -->
        <circle cx="-54" cy="0" r="10" fill="#ffca3a" stroke="${INK}" stroke-width="4.5"/>
        <circle cx="-57" cy="-3" r="3" fill="#fff7cc"/>
        <!-- Gloss Streak -->
        <path d="M-86,-18 H-20" stroke="rgba(255,255,255,0.65)" stroke-width="5" stroke-linecap="round"/>
      </g>
    </svg>
  `,

  battery: `
    <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 256 256">
      <defs>
        <linearGradient id="batGold" x1="0" y1="0" x2="1" y2="0">
          <stop offset="0%" stop-color="#ffe066"/>
          <stop offset="60%" stop-color="#ffb703"/>
          <stop offset="100%" stop-color="#d47f00"/>
        </linearGradient>
        <linearGradient id="batDark" x1="0" y1="0" x2="1" y2="0">
          <stop offset="0%" stop-color="#3c4257"/>
          <stop offset="65%" stop-color="#222638"/>
          <stop offset="100%" stop-color="#141724"/>
        </linearGradient>
      </defs>
      <g transform="translate(128 140) rotate(-6)">
        <!-- Silver Top Terminals -->
        <rect x="-44" y="-96" width="28" height="24" rx="6" fill="#dce4f2" stroke="${INK}" stroke-width="7"/>
        <polygon points="16,-96 44,-96 50,-84 44,-72 16,-72 10,-84" fill="#b8c4db" stroke="${INK}" stroke-width="7" stroke-linejoin="round"/>
        <!-- Electric Arc between Terminals -->
        <path d="M-16,-88 L-4,-102 L4,-82 L16,-94" fill="none" stroke="#4fd1e8" stroke-width="6" stroke-linecap="round" stroke-linejoin="round"/>
        <!-- Main Rectangular 9V Body -->
        <rect x="-66" y="-72" width="132" height="164" rx="18" fill="url(#batDark)" stroke="${INK}" stroke-width="9"/>
        <!-- Copper/Gold Top Band -->
        <path d="M-66,-22 H66 V-54 C66,-64 58,-72 48,-72 H-48 C-58,-72 -66,-64 -66,-54 Z" fill="url(#batGold)" stroke="${INK}" stroke-width="8"/>
        <!-- Red Accent Stripe -->
        <rect x="-62" y="-22" width="124" height="14" fill="#ff5964" stroke="${INK}" stroke-width="5"/>
        <!-- Bold Cartoon Lightning Bolt Emblem -->
        <path d="M8,4 L-26,48 L-2,48 L-14,82 L28,36 L4,36 Z" fill="#ffca3a" stroke="${INK}" stroke-width="6" stroke-linejoin="round"/>
        <!-- Plus & Minus Embossed Symbols -->
        <path d="M-40,-48 H-24 M-32,-56 V-40" stroke="${INK}" stroke-width="6" stroke-linecap="round"/>
        <path d="M24,-48 H40" stroke="${INK}" stroke-width="6" stroke-linecap="round"/>
        <!-- Glossy Left Highlight -->
        <path d="M-50,-56 V76" stroke="rgba(255,255,255,0.32)" stroke-width="8" stroke-linecap="round"/>
      </g>
      <!-- Comic Sparks -->
      <path d="M126,18 L130,30 L142,34 L130,38 L126,50 L122,38 L110,34 L122,30 Z" fill="#fff3a1" stroke="${INK}" stroke-width="3.5"/>
    </svg>
  `,

  carturbo: `
    <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 256 256">
      <defs>
        <radialGradient id="turboMetal" cx="38%" cy="34%" r="65%">
          <stop offset="0%" stop-color="#f5f8ff"/>
          <stop offset="55%" stop-color="#aeb9d1"/>
          <stop offset="100%" stop-color="#5d6884"/>
        </radialGradient>
        <radialGradient id="turboRed" cx="42%" cy="38%" r="60%">
          <stop offset="0%" stop-color="#ff7a82"/>
          <stop offset="65%" stop-color="#e0313f"/>
          <stop offset="100%" stop-color="#8c1520"/>
        </radialGradient>
      </defs>
      <g transform="translate(128 130)">
        <!-- Exhaust Outlet Pipe -->
        <path d="M18,-86 L86,-86 L92,-40 L48,-36 Z" fill="url(#turboMetal)" stroke="${INK}" stroke-width="9" stroke-linejoin="round"/>
        <rect x="82" y="-92" width="16" height="58" rx="6" fill="#ff9f43" stroke="${INK}" stroke-width="7"/>
        <!-- Outer Snail Housing -->
        <circle cx="-6" cy="10" r="84" fill="url(#turboMetal)" stroke="${INK}" stroke-width="9"/>
        <!-- Housing Bolts -->
        <g fill="#424a63" stroke="${INK}" stroke-width="3">
          <circle cx="-6" cy="-58" r="6"/><circle cx="52" cy="-22" r="6"/><circle cx="56" cy="40" r="6"/>
          <circle cx="-6" cy="78" r="6"/><circle cx="-68" cy="40" r="6"/><circle cx="-64" cy="-22" r="6"/>
        </g>
        <!-- Inner Red Anodized Intake Ring -->
        <circle cx="-6" cy="10" r="52" fill="url(#turboRed)" stroke="${INK}" stroke-width="8"/>
        <!-- Deep Turbine Cavity -->
        <circle cx="-6" cy="10" r="38" fill="#1d2233" stroke="${INK}" stroke-width="6"/>
        <!-- Curved Impeller Blades -->
        <g transform="translate(-6 10)" stroke="${INK}" stroke-width="4" stroke-linejoin="round">
          <path d="M0,0 C10,-16 26,-24 34,-12 C22,-4 12,4 0,0 Z" fill="#4fd1e8"/>
          <path d="M0,0 C10,-16 26,-24 34,-12 C22,-4 12,4 0,0 Z" fill="#4fd1e8" transform="rotate(60)"/>
          <path d="M0,0 C10,-16 26,-24 34,-12 C22,-4 12,4 0,0 Z" fill="#4fd1e8" transform="rotate(120)"/>
          <path d="M0,0 C10,-16 26,-24 34,-12 C22,-4 12,4 0,0 Z" fill="#4fd1e8" transform="rotate(180)"/>
          <path d="M0,0 C10,-16 26,-24 34,-12 C22,-4 12,4 0,0 Z" fill="#4fd1e8" transform="rotate(240)"/>
          <path d="M0,0 C10,-16 26,-24 34,-12 C22,-4 12,4 0,0 Z" fill="#4fd1e8" transform="rotate(300)"/>
          <!-- Center Nut -->
          <circle cx="0" cy="0" r="12" fill="#ffca3a" stroke="${INK}" stroke-width="5"/>
          <circle cx="-3" cy="-3" r="3.5" fill="#fff7cc" stroke="none"/>
        </g>
        <!-- Glossy Rim Highlight -->
        <path d="M-60,-46 A74,74 0 0,1 26,-62" fill="none" stroke="rgba(255,255,255,0.65)" stroke-width="8" stroke-linecap="round"/>
      </g>
    </svg>
  `,

  hammer: `
    <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 256 256">
      <defs>
        <linearGradient id="hamWood" x1="0" y1="0" x2="1" y2="0">
          <stop offset="0%" stop-color="#f2ba77"/>
          <stop offset="55%" stop-color="#c97d3b"/>
          <stop offset="100%" stop-color="#8c4e1c"/>
        </linearGradient>
        <linearGradient id="hamSteel" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stop-color="#f0f5ff"/>
          <stop offset="50%" stop-color="#9aa7c4"/>
          <stop offset="100%" stop-color="#535d78"/>
        </linearGradient>
      </defs>
      <g transform="translate(128 134) rotate(-42)">
        <!-- Hickory Handle -->
        <rect x="-15" y="-56" width="30" height="162" rx="12" fill="url(#hamWood)" stroke="${INK}" stroke-width="8"/>
        <!-- Red Rubber Bottom Grip -->
        <rect x="-17" y="42" width="34" height="66" rx="12" fill="#ff5964" stroke="${INK}" stroke-width="8"/>
        <line x1="-12" y1="62" x2="12" y2="62" stroke="${INK}" stroke-width="4.5"/>
        <line x1="-12" y1="78" x2="12" y2="78" stroke="${INK}" stroke-width="4.5"/>
        <line x1="-12" y1="94" x2="12" y2="94" stroke="${INK}" stroke-width="4.5"/>
        <!-- Heavy Steel Claw Head -->
        <path d="M-54,-82 L28,-82 C54,-82 74,-68 86,-42 C68,-54 50,-56 32,-50 L24,-40 L-22,-40 L-36,-48 L-54,-46 L-64,-40 L-64,-88 L-54,-82 Z" fill="url(#hamSteel)" stroke="${INK}" stroke-width="8" stroke-linejoin="round"/>
        <!-- Striking Face Cap -->
        <rect x="-74" y="-92" width="16" height="56" rx="5" fill="#dce4f5" stroke="${INK}" stroke-width="7"/>
        <!-- Glossy Specular Highlights -->
        <path d="M-46,-74 H24" stroke="#ffffff" stroke-width="6" stroke-linecap="round"/>
        <path d="M-6,-34 V32" stroke="rgba(255,255,255,0.4)" stroke-width="5" stroke-linecap="round"/>
      </g>
    </svg>
  `,

  hammock: `
    <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 256 256">
      <defs>
        <linearGradient id="hamCloth" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stop-color="#4fd1e8"/>
          <stop offset="45%" stop-color="#ffca3a"/>
          <stop offset="100%" stop-color="#ff6eb4"/>
        </linearGradient>
      </defs>
      <g transform="translate(128 134) rotate(-8)">
        <!-- Rope Loops & Wooden Spreader Bars -->
        <circle cx="-94" cy="-34" r="14" fill="none" stroke="${INK}" stroke-width="11"/>
        <circle cx="-94" cy="-34" r="14" fill="none" stroke="#e6c38c" stroke-width="5"/>
        <circle cx="94" cy="-34" r="14" fill="none" stroke="${INK}" stroke-width="11"/>
        <circle cx="94" cy="-34" r="14" fill="none" stroke="#e6c38c" stroke-width="5"/>
        <!-- Ropes -->
        <g stroke="${INK}" stroke-width="8" stroke-linecap="round">
          <line x1="-84" y1="-28" x2="-60" y2="-40"/><line x1="-84" y1="-26" x2="-64" y2="-6"/>
          <line x1="84" y1="-28" x2="60" y2="-40"/><line x1="84" y1="-26" x2="64" y2="-6"/>
        </g>
        <g stroke="#f0d29c" stroke-width="3.5" stroke-linecap="round">
          <line x1="-84" y1="-28" x2="-60" y2="-40"/><line x1="-84" y1="-26" x2="-64" y2="-6"/>
          <line x1="84" y1="-28" x2="60" y2="-40"/><line x1="84" y1="-26" x2="64" y2="-6"/>
        </g>
        <!-- Spreader Bars -->
        <rect x="-70" y="-44" width="12" height="44" rx="5" fill="#b86b35" stroke="${INK}" stroke-width="6"/>
        <rect x="58" y="-44" width="12" height="44" rx="5" fill="#b86b35" stroke="${INK}" stroke-width="6"/>
        <!-- Swinging Striped Fabric Body -->
        <path d="M-60,-34 C-22,12 22,12 60,-34 C68,26 42,68 0,68 C-42,68 -68,26 -60,-34 Z" fill="url(#hamCloth)" stroke="${INK}" stroke-width="8" stroke-linejoin="round"/>
        <!-- Bold Cartoon Stripes -->
        <path d="M-54,0 C-18,32 18,32 54,0" fill="none" stroke="#ffffff" stroke-width="9" stroke-linecap="round"/>
        <path d="M-44,28 C-14,50 14,50 44,28" fill="none" stroke="#ff5964" stroke-width="9" stroke-linecap="round"/>
        <!-- Tiny Cozy Pillow tucked inside -->
        <ellipse cx="-26" cy="-4" rx="22" ry="13" transform="rotate(18 -26 -4)" fill="#fff8e6" stroke="${INK}" stroke-width="6"/>
        <ellipse cx="-30" cy="-7" rx="9" ry="4" transform="rotate(18 -30 -7)" fill="#ffffff"/>
      </g>
    </svg>
  `,

  hedgehog: `
    <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 256 256">
      <defs>
        <radialGradient id="hedgieBlue" cx="38%" cy="34%" r="68%">
          <stop offset="0%" stop-color="#58b8ff"/>
          <stop offset="55%" stop-color="#2272e6"/>
          <stop offset="100%" stop-color="#133d8c"/>
        </radialGradient>
      </defs>
      <!-- Floating Golden Speed Ring -->
      <ellipse cx="198" cy="60" rx="20" ry="26" transform="rotate(18 198 60)" fill="none" stroke="${INK}" stroke-width="14"/>
      <ellipse cx="198" cy="60" rx="20" ry="26" transform="rotate(18 198 60)" fill="none" stroke="#ffca3a" stroke-width="7"/>
      <g transform="translate(122 136)">
        <!-- Red Sneakers -->
        <ellipse cx="-30" cy="70" rx="26" ry="15" fill="#ff4757" stroke="${INK}" stroke-width="7"/>
        <path d="M-46,70 H-14" stroke="#ffffff" stroke-width="5"/>
        <ellipse cx="28" cy="70" rx="26" ry="15" fill="#ff4757" stroke="${INK}" stroke-width="7"/>
        <path d="M12,70 H44" stroke="#ffffff" stroke-width="5"/>
        <!-- Spiky Blue Plush Back Quills -->
        <path d="M-24,-74 L-68,-64 L-44,-26 L-84,-10 L-50,22 L-72,50 L-10,56 C46,56 76,22 72,-18 C68,-62 28,-84 -24,-74 Z" fill="url(#hedgieBlue)" stroke="${INK}" stroke-width="9" stroke-linejoin="round"/>
        <!-- Plush Belly Patch -->
        <ellipse cx="16" cy="24" rx="34" ry="30" fill="#ffd8a8" stroke="${INK}" stroke-width="6"/>
        <!-- Cute Plush Snout & Face -->
        <path d="M-8,-14 C-16,-44 12,-56 38,-44 C56,-36 66,-18 60,-2 C54,14 26,18 6,10 Z" fill="#ffe2bd" stroke="${INK}" stroke-width="7"/>
        <!-- Plush Stitched Eyes -->
        <ellipse cx="14" cy="-22" rx="10" ry="13" fill="#ffffff" stroke="${INK}" stroke-width="5"/>
        <circle cx="17" cy="-22" r="5.5" fill="${INK}"/><circle cx="15" cy="-25" r="2.2" fill="#ffffff"/>
        <ellipse cx="38" cy="-20" rx="9" ry="12" fill="#ffffff" stroke="${INK}" stroke-width="5"/>
        <circle cx="40" cy="-20" r="5" fill="${INK}"/><circle cx="38" cy="-23" r="2" fill="#ffffff"/>
        <!-- Boopable Black Nose & Grin -->
        <ellipse cx="58" cy="-6" rx="8" ry="6" fill="${INK}"/>
        <circle cx="56" cy="-8" r="2.2" fill="#ffffff"/>
        <path d="M18,2 Q32,12 46,2" fill="none" stroke="${INK}" stroke-width="5" stroke-linecap="round"/>
        <!-- Cute Plush Seam Stitches -->
        <path d="M-36,-44 L-26,-38 M-44,-8 L-34,-4" stroke="rgba(255,255,255,0.45)" stroke-width="5" stroke-linecap="round"/>
      </g>
    </svg>
  `,

  nitrokit: `
    <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 256 256">
      <defs>
        <linearGradient id="nitBlue" x1="0" y1="0" x2="1" y2="0">
          <stop offset="0%" stop-color="#6ae8ff"/>
          <stop offset="45%" stop-color="#1d9bf0"/>
          <stop offset="100%" stop-color="#0d4e96"/>
        </linearGradient>
      </defs>
      <g transform="translate(128 134) rotate(14)">
        <!-- Braided Hose Curve -->
        <path d="M16,-78 C64,-78 72,-16 44,24" fill="none" stroke="${INK}" stroke-width="14" stroke-linecap="round"/>
        <path d="M16,-78 C64,-78 72,-16 44,24" fill="none" stroke="#d8dee9" stroke-width="6" stroke-linecap="round" stroke-dasharray="6 6"/>
        <!-- Brass Neck & Red Valve Wheel -->
        <rect x="-14" y="-84" width="28" height="24" rx="5" fill="#ffca3a" stroke="${INK}" stroke-width="7"/>
        <rect x="-32" y="-100" width="64" height="18" rx="8" fill="#ff4757" stroke="${INK}" stroke-width="7"/>
        <!-- Pressure Gauge Dial -->
        <circle cx="34" cy="-64" r="18" fill="#fff8e6" stroke="${INK}" stroke-width="6"/>
        <path d="M34,-64 L44,-72" stroke="#ff4757" stroke-width="4.5" stroke-linecap="round"/>
        <circle cx="34" cy="-64" r="3.5" fill="${INK}"/>
        <!-- Main Nitro Bottle -->
        <rect x="-48" y="-58" width="96" height="148" rx="44" fill="url(#nitBlue)" stroke="${INK}" stroke-width="9"/>
        <!-- Chrome Mounting Straps -->
        <rect x="-52" y="-16" width="104" height="14" rx="4" fill="#d8dee9" stroke="${INK}" stroke-width="5.5"/>
        <rect x="-52" y="42" width="104" height="14" rx="4" fill="#d8dee9" stroke="${INK}" stroke-width="5.5"/>
        <!-- Flame Boost Emblem -->
        <path d="M0,-8 C18,6 22,26 0,38 C-22,26 -18,6 0,-8 Z" fill="#ffca3a" stroke="${INK}" stroke-width="5"/>
        <path d="M0,8 C8,16 8,26 0,32 C-8,26 -8,16 0,8 Z" fill="#ffffff"/>
        <!-- Specular Gloss Streak -->
        <path d="M-28,-38 V66" stroke="rgba(255,255,255,0.58)" stroke-width="9" stroke-linecap="round"/>
      </g>
    </svg>
  `,

  calipers: `
    <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 256 256">
      <defs>
        <linearGradient id="calSteel" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stop-color="#f2f6ff"/>
          <stop offset="55%" stop-color="#a8b5cf"/>
          <stop offset="100%" stop-color="#606c8a"/>
        </linearGradient>
      </defs>
      <g transform="translate(130 132) rotate(-32)">
        <!-- Long Graduated Ruler Spine -->
        <rect x="-98" y="-14" width="204" height="28" rx="6" fill="url(#calSteel)" stroke="${INK}" stroke-width="8"/>
        <!-- Tick marks -->
        <g stroke="${INK}" stroke-width="3.5">
          <line x1="-10" y1="-12" x2="-10" y2="-2"/><line x1="8" y1="-12" x2="8" y2="2"/>
          <line x1="26" y1="-12" x2="26" y2="-2"/><line x1="44" y1="-12" x2="44" y2="2"/>
          <line x1="62" y1="-12" x2="62" y2="-2"/><line x1="80" y1="-12" x2="80" y2="2"/>
        </g>
        <!-- Fixed Left Jaw -->
        <path d="M-98,-14 L-98,74 L-76,48 L-68,14 L-68,-14 L-76,-48 L-98,-58 Z" fill="url(#calSteel)" stroke="${INK}" stroke-width="8" stroke-linejoin="round"/>
        <!-- Sliding Digital Head & Moving Jaw -->
        <path d="M-38,-14 L-38,74 L-16,48 L-8,14 L-8,-14 L-16,-48 L-38,-58 Z" fill="url(#calSteel)" stroke="${INK}" stroke-width="8" stroke-linejoin="round"/>
        <rect x="-40" y="-26" width="70" height="52" rx="10" fill="#262b40" stroke="${INK}" stroke-width="7"/>
        <!-- Glowing Emerald LCD Readout -->
        <rect x="-30" y="-14" width="50" height="22" rx="4" fill="#4ce08a" stroke="${INK}" stroke-width="4"/>
        <path d="M-22,-3 H12" stroke="#083019" stroke-width="4" stroke-dasharray="8 4"/>
        <!-- Red Thumb Wheel -->
        <circle cx="12" cy="18" r="8" fill="#ff5964" stroke="${INK}" stroke-width="4"/>
        <!-- Hot Pink Laser Measure Beam between Jaws -->
        <line x1="-76" y1="54" x2="-38" y2="54" stroke="#ff4db8" stroke-width="6" stroke-linecap="round"/>
        <circle cx="-57" cy="54" r="7" fill="#fff0fa" stroke="#ff4db8" stroke-width="3"/>
      </g>
    </svg>
  `,

  sabretooth: `
    <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 256 256">
      <defs>
        <linearGradient id="fangIvory" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stop-color="#fffef5"/>
          <stop offset="55%" stop-color="#f5e3be"/>
          <stop offset="100%" stop-color="#c4a26e"/>
        </linearGradient>
        <linearGradient id="fangGold" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stop-color="#ffe885"/>
          <stop offset="55%" stop-color="#ffaa2b"/>
          <stop offset="100%" stop-color="#b8650a"/>
        </linearGradient>
      </defs>
      <g transform="translate(128 128)">
        <!-- Dramatic Curved Prehistoric Ivory Fang -->
        <path d="M-46,-68 C-64,12 -32,76 54,96 C12,50 6,-2 24,-54 Z" fill="url(#fangIvory)" stroke="${INK}" stroke-width="9" stroke-linejoin="round"/>
        <!-- Inner Cel Shadow along concave curve -->
        <path d="M-12,-48 C-14,14 2,54 38,84 C8,52 4,-2 20,-48 Z" fill="rgba(140,98,50,0.28)"/>
        <!-- Specular Enamel Glint -->
        <path d="M-36,-32 C-42,16 -24,52 14,72" fill="none" stroke="#ffffff" stroke-width="7" stroke-linecap="round"/>
        <!-- Ornate Royal Gold Collar Cap -->
        <path d="M-64,-68 C-34,-94 14,-86 38,-56 L22,-32 C-6,-54 -36,-58 -58,-44 Z" fill="url(#fangGold)" stroke="${INK}" stroke-width="8" stroke-linejoin="round"/>
        <!-- Ruby Gem on Collar -->
        <circle cx="-12" cy="-62" r="14" fill="#ff4757" stroke="${INK}" stroke-width="6"/>
        <circle cx="-16" cy="-66" r="4.5" fill="#ffc2c8"/>
        <!-- Razor Sparkle at Fang Tip -->
        <path d="M62,74 L67,86 L79,91 L67,96 L62,108 L57,96 L45,91 L57,86 Z" fill="#fff7b2" stroke="${INK}" stroke-width="4" stroke-linejoin="round"/>
      </g>
    </svg>
  `
};
