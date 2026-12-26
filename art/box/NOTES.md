# Harrow Moss signal box

## Integration

The observer is at (0, 1.55, 0) metres in three.js coordinates. Each view is a 90° square perspective image. Use the files as seen from inside the box, upright on the wall in question. Front is −Z, right +X, back +Z, left −X. On **up** (+Y) the **bottom** edge meets front. On **down** (−Y) the **top** edge meets front. Right is +X in both. No extra horizontal reflection. The three front windows are transparent including at dawn. Keep the glass and exterior behind the room.

Load the GLB with no root transform. Each Lever_n pivots on its local X axis at (x, 0.20, −1.10) and starts vertical. Tips are at local Y 0.85. Brass plate centres are local (0, 0.57, 0.027), with front surfaces at local Z 0.031. Plunger origin (0.40, 1.32, −1.414), top at 1.36. Bolt origin (0, 0.04, 0.995), travels in X. Board centre (0, 2.50, −1.45), outside 1.16 × 0.50 m. BoardFace is its child, 1.08 × 0.42 m, offset 0.031 m toward the player in mesh coordinates. Replace its material with the live canvas. Use flipY=false for a canvas texture on glTF UVs loaded through GLTFLoader.

### Dawn

Use the included **down_dawn.webp** along with back_dawn.webp when the hatch is open. At eye height 1.55 m the far edge of the hole is exactly on the seam between the floor and back view. The back image contains the raised hatch lid and doorway, while the floor image shows the empty opening. Hide the bolt during this state. The open door swings out onto the landing.

### Lighting and surfaces

Blender 5.3, factory startup, Cycles on the Apple M4 Max Metal device. The camera has an 18 mm lens on a 36 mm square gate, no shift. AgX Medium Low Contrast, 48 samples with denoising for room faces. The prop bake uses 56 samples, combined lighting viewed from the fixed camera. It has its own exposure compensation for the lower frame. The single unlit JPEG atlas carries the six levers, the plunger, bolt and board frame. The room images exclude all moving meshes.

| Mode | Pendant | Window | Stove | Door | Exposure |
|---|---:|---:|---:|---:|---:|
| Lamp | 140 W | 22 W | 3 W | off | +0.15 |
| Moon | off | 130 W + 18 W return | 4 W | off | +0.48 |
| Dawn | off | 105 W | off | 510 W | 0 |

The warm pendant disc sits below an enamel shade. A broad cool source outside the opening and sky bounce give the sill and metalwork a rim light. The low stove source sits just outside the grate. The dawn disc beyond the door projects onto the floor. Only the front views carry transparent openings. All other faces are opaque. Film grain and live effects belong to the game.

### Rebuild

Run from the project root on macOS with Blender 5.3 and Metal, cwebp on PATH, and Python 3 with Pillow and NumPy. Use separate invocations for the source build and the atlas bake. The compressed source scene opens in lamp state with editable procedural materials and all moving meshes hidden from the room render. The Python source is authoritative for light and door states.

```zsh
blender_bin=/Applications/Blender.app/Contents/MacOS/Blender
"$blender_bin" -b --factory-startup --python-exit-code 1 -P art/box/box.py -- faces test
"$blender_bin" -b --factory-startup --python-exit-code 1 -P art/box/box.py -- faces final save
"$blender_bin" -b --factory-startup --python-exit-code 1 -P art/box/box.py -- props final
"$blender_bin" -b --factory-startup --python-exit-code 1 -P art/box/check_props.py
python3 art/box/check_faces.py
"$blender_bin" -b --factory-startup --python-exit-code 1 -P art/box/portrait.py
```

The test run makes 512 px PNGs under art/box only. Final faces replace the WebPs one by one. To rerun a subset, use e.g. `-- faces final only front_lamp front_moon front_dawn`. The optional portrait check renders the imported props against the lamp view with a plain patch of blue through the window and a blank board. The game supplies the diagram, exterior, fog, labels and touch feedback.
