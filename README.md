# OP-1 anatomy

An interactive exploded-view prototype of the teenage engineering OP-1, in the style of its structure guide. It is the sibling of the key switch prototype one folder up, but it has no build step.

## Run it

Open `index.html` with Live Server (VS Code: right-click, "Open with Live Server"). Any static server works too:

```
cd op-1-anatomy
python3 -m http.server 5599
```

Then visit `http://127.0.0.1:5599`. The page must be served over http. Opening `index.html` straight from disk (`file://`) will not work, because browsers block ES modules there.

## Interactions

| Step | Input | Result |
| --- | --- | --- |
| Any | `line` / `polished` switch, or `P` | Swap the render style (saved in `localStorage` as `op1-style`) |
| Assembled | Drag, or Shift + arrow keys | Orbit the whole device freely |
| Assembled | Hover the device | Encoders lift slightly |
| Assembled | Click the device, or Enter / Space | Camera glides to the fixed exploded perspective; parts separate top to bottom with a stagger; dashed axes and leader labels fade in |
| Exploded | Drag | Nothing: the exploded view keeps one defined perspective |
| Exploded | Hover a part or its label | Label becomes a white chip; other parts, lines and labels dim |
| Exploded | Click a part or label | Camera glides to an isolated view with sub-part labels and a detail panel |
| Exploded | Click empty space, or Esc | Parts collapse back to assembled |
| Detail | Drag, or Shift + arrow keys | Orbit the part; leader lines stay pinned to their anchors |
| Detail (encoders) | Click a knob | The knob turns a quarter turn |
| Detail (keys) | Click a key | The key presses down and returns |
| Detail | Esc, or the back button | Return to the exploded view |

## Parts

From the top of the stack down: screen protector, display and speaker, encoders, keys, top plate, keyboard PCB, battery and main board, I/O board, bottom shell.

## Render styles

- **line** is the original line-art look: page-coloured fills with white hairlines.
- **polished** is modelled on the Figma OP-1 render (`303:1802`): frosted light-grey body, black wells, coloured encoders, printed key glyphs and the real screen artwork. It uses physically based materials, an image-based environment, ACES tone mapping and soft shadows. Parts rebuild when the style changes, so switching works mid-explosion and in the detail view.

To give a builder a polished look, branch on `isPolished()` from `js/look.js` and pass `{ role, tint, bevel }` to `solid`, `slab` and friends. Roles are defined in `look.js` (`ROLES`). `solid` ignores them in line style, so line output is untouched.

Assets exported from Figma: `assets/top/screen.png` (display) and `assets/keys/icons.png` (key glyphs, sliced per key by UV window so each print presses with its key). They load over http, so the folder must be served, as above.

## Structure

- `index.html`: markup and an import map that points `three` at the vendored build.
- `css/styles.css`: layout, theme, the style switch, and the Univers Next Pro `@font-face` rules.
- `js/look.js`: render style state, polished material roles, grain texture, and the polished stage (environment, lights, shadows).
- `js/parts.js`: positions, labels, anchors, copy and stats. Edit this to change content.
- `js/layout.js`: the 17 × 6 grid of 15.4 mm cells measured from `reference/op1-reference.svg`. Every key, knob, cutout and pad position comes from here.
- `js/helpers.js`: shared drawing helpers (`BG`, slabs, holes, boxes, cylinders). `BG` must match `--paper` in the CSS.
- `js/geometry.js`: collects the builders into `BUILDERS`. The builders live in `geometry-top.js` (screen protector, display and speaker, encoders), `geometry-middle.js` (keys, top plate, keyboard PCB) and `geometry-bottom.js` (battery and main board, I/O board, bottom shell).
- `js/scene.js`: scene controller (orthographic iso camera, assembled orbit, explode stagger, picking, hover, detail focus, key and knob actions, `setStyle`).
- `js/labels.js`: SVG leader lines and label chips, positioned every frame.
- `js/main.js`: wires the scene to the DOM, the keyboard and the detail panel.
- `vendor/three.module.min.js`: three.js r170, tree-shaken to the symbols the app uses (about 515 KB, down from 675 KB) so the folder is self-contained. If you start using a new `THREE.*` symbol, add it to `tools/three-entry.js` and run `tools/build-three.sh` (needs Node). The site itself still has no build step; the output is committed.
- `fonts/`: Univers Next Pro (Thin, Light, Regular, Medium, Bold) copied from `../fonts/univers-next-pro/`.

## Font

The stylesheet tries an installed Univers Next Pro first (`local()`), then the files in `fonts/`, then Univers, Helvetica Neue, Arial. The font is commercial. Check your licence before publishing this folder anywhere public.

## Notes

- The model is simplified procedural geometry, not CAD. Specs in the copy come from the OP-1 manual and teenage engineering's product page: 320 × 160 px AMOLED at 60 fps, 24 keys, 1800 mAh Li-ion, 16 hours, 400 MHz, 64 MB SDRAM, 512 MB NAND, 24-bit 96 kHz, 8 Ω 1 W speaker, 2 × M6 mounts, 282 × 102 × 13.5 mm.
- This models the original OP-1, as in the reference sheet, not the OP-1 Field.
- `window.op1` exposes the scene in the browser console for debugging.
