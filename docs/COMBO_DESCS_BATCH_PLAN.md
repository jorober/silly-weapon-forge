# Bespoke Combination Humor — Full 13-Batch Plan

Silly Weapon Forge has **111 items**. Self-pairs (`A+A`) are uncraftable (re-tapping an item unslots it), giving **6,105 distinct weapon combinations** (`111 * 110 / 2`).

- **Already bespoke in `src/recipes.js`:** `112` (`90` Star Recipes + `12` Anti-Synergy Blunders + `10` Easter Eggs)
- **Remaining combinations to hand-write in `src/combo_descs.js`:** `5,993`
- **Target format:** Single punchy ASCII line per pair, `40-115` chars (sweet spot `62-90` chars, matching `STAR_RECIPES`), depicting a specific physical sight gag involving both exact items. Zero duplicate descriptions and zero formulaic openings (`"Blends..."`, `"Combines..."`, `"Fuses..."`, `"Overclocked..."`).

---

## Batch Roadmap (`112` -> `485` -> `6,105`)

| Batch | Scope | New Entries | Cumulative Bespoke | % of 6,105 | Est. Size Added (`src/combo_descs.js`) | Status |
|---:|---|---:|---:|---:|---:|---|
| 0 | `STAR_RECIPES` + `ANTI_RECIPES` + `EASTER_EGG_RECIPES` | 112 | 112 | 1.8% | 0 KB (in `recipes.js`) | Complete |
| **1** | **All remaining `T1xT1` (259) + all remaining HD-art outside T1 (114)** | **373** | **485** | **7.9%** | **~41 KB (grounded rewrite)** | **Complete** |
| **2** | **Remaining `T1xT2`** | **527** | **1,012** | **16.6%** | **~57 KB (98.4 KB total)** | **Complete** |
| **3** | **Remaining `T2xT2` *(100% T1-T2 complete!)*** | **238** | **1,250** | **20.5%** | **+26.7 KB (125.1 KB total)** | **Complete** |
| **4** | **Remaining `T1xT3`** | **530** | **1,780** | **29.2%** | **~59 KB (184 KB total)** | **Complete** |
| **5** | **Remaining `T2xT3`** | **531** | **2,311** | **37.9%** | **~62 KB** | **Complete** |
| **6** | **Remaining `T3xT3` *(100% T1-T3 complete!)*** | **243** | **2,554** | **41.8%** | **~28 KB (~280 KB total)** | **Complete** |
| **7** | **Remaining `T1xT4`** | **473** | **3,027** | **49.6%** | **~56 KB** | **Complete** |
| **8** | **Remaining `T2xT4`** | **468** | **3,495** | **57.2%** | **~55 KB (390.4 KB total)** | **Complete** |
| 9 | Remaining `T3xT4` (445) + `T4xT4` (189) *(100% T1-T4 complete!)* | 634 | 4,129 | 67.6% | ~63 KB | Planned |
| 10 | Remaining `T1xT5` | 474 | 4,603 | 75.4% | ~47 KB | Planned |
| 11 | Remaining `T2xT5` | 469 | 5,072 | 83.1% | ~47 KB | Planned |
| 12 | Remaining `T3xT5` | 448 | 5,520 | 90.4% | ~45 KB | Planned |
| 13 | Remaining `T4xT5` (398) + `T5xT5` (187) *(100% ALL combos!)* | 585 | 6,105 | 100.0% | ~59 KB | Planned |

> Note: Counts for Batches 2-13 assume current `assets/hd_weapons_cutout/` (262 PNGs). If new HD weapon cutouts are packed later, `tools/next_desc_batch.mjs` automatically tracks coverage from disk and excludes any pair already written in `src/combo_descs.js`.

---

## Bundle Size Note

- Root single-file offline `index.html` is ~4,720 KB after Batches 7–8 (with 390.4 KB in `src/combo_descs.js`); the `verify.ps1` ceiling was raised from `4500 KB` to `5500 KB` to accommodate all remaining batches.
- At 100% completion (`5,993` entries in `src/combo_descs.js`), total raw JS text is ~600 KB (~160-200 KB gzipped), which loads instantaneously on mobile.

---

## CLI Workflow (`tools/next_desc_batch.mjs`)

Check live coverage across Starter-8, HD-art, and every tier bucket:
```powershell
node tools/next_desc_batch.mjs --stats
```

Export the next uncovered batch (e.g. Batch 2 = remaining `T1xT2`) as JSON for authoring or parallel subagent chunks:
```powershell
node tools/next_desc_batch.mjs --batch 2 --json --out batch2_pairs.json
```

Merge and validate one or more `{ "a+b": "funny description" }` JSON files into sorted `src/combo_descs.js`:
```powershell
node tools/next_desc_batch.mjs --merge chunk1.json chunk2.json chunk3.json chunk4.json
```

Validate the full `src/combo_descs.js` file (canonical keys, zero dupes, zero overlaps, length 40-115, ASCII only, zero banned formula phrases):
```powershell
node tools/next_desc_batch.mjs --validate
```

After merging a batch, rebuild and run the verification suite:
```powershell
powershell -ExecutionPolicy Bypass -File build.ps1
powershell -ExecutionPolicy Bypass -File verify.ps1
```

## Authoring Style Rules (Grounded Comedy Standard)
1. **Funny and silly, never random:** Every line must make immediate physical sense based on what the **two real-world objects actually are** if someone taped, bolted, stuffed, or used them together. Do NOT mash item flavor text or inject random non-sequiturs (no bedtime, curfew, chili, pretzels, raccoons, roses, shadow puppets, 2019, 2042, spacetime, orbit, zip codes, doghouses, librarians, mailboxes, pennies, ballet, Einstein, mystery dishwater, picture day, potato wedges).
2. **Good vs. Bad:**
   - *Bad (random flavor-mashing):* `"Upgrades grandma's chili stirrer to jet speed, painting the doghouse orange."`
   - *Good (grounded wit):* `"Half spoon, half whisk, and completely unable to decide whether it is fighting or baking."`
   - *Bad (nonsense):* `"Dumps targets tail-first into plush sofa foam, politely coughing up two lost pennies."`
   - *Good (physical cause-and-effect):* `"Makes you slip right off your feet, then politely catches you on a couch cushion."`
   - *Good (deadpan practicality):* `"A flashlight taped to a toaster so you can see exactly how badly you burned the bread."`
3. **Varied sentence structure:** At least ~45% of entries should NOT open with a present-tense 3rd-person verb (`Swings...`, `Tapes...`, `Sends...`). Mix noun phrases (`"A..."`, `"Half A, half B..."`), two-beat setup/punchlines (`"X. Y."`), `"Great for X, terrible for Y."`, `"Technically..."`, `"Looks like..."`, and `"You..."`.
4. **Length:** `52-100` characters (hard validator bounds: `40-115`).
5. **Plain ASCII:** No smart quotes, em-dashes, or emoji.
6. **No formulaic openings:** Avoid `"Blends..."`, `"Combines..."`, `"Fuses..."`, `"A mix of..."`, `"Overclocked..."`.
7. **Booster combos:** Show a grounded mechanical exaggeration of that exact booster (`Mini Guitar Amp`, `Car Turbocharger`, `Nitro Injection Kit`) powering up that specific host item.
