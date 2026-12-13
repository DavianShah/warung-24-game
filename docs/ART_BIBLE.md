# WARUNG 24 — Art Bible (v0.1)

The single source of truth for how WARUNG 24 looks.

## 1. Visual identity

Retro 3D, PSX / fifth-generation console inspired, but *warm*. Low-poly
geometry, low-resolution pixel textures, vertex-ish lighting, dithering. Not
realistic, not 2D pixel art. The mood is "a real Indonesian warung remembered
from childhood", not a horror game, though the night mood can be slightly
uneasy.

Rules of thumb:

- Silhouette > detail. A cardboard box must *read* as a cardboard box from
  4 m away.
- Every surface gets a texture, no flat untextured primitives except where
  intentionally stylized.
- Slight imperfection: uneven shelf boards, taped labels, faded posters.

## 2. Geometry

- Budget-driven. Simple boxes, quads, a few lathe/cylinder shapes for bottles.
- No bevelled edges on the main geometry; use texture to imply detail.
- Shelves, counters, fridge: 1 unit = 1 meter, real-world proportions.
- Repeated items (bottles, sachets, cans) use InstancedMesh.
- Poly budget for the slice: see PERFORMANCE_BUDGET.md.

## 3. Textures

- Pixel art, nearest-neighbor filtering, no mipmaps for pixel-perfect look
  where aliasing is acceptable; mipmaps allowed on large surfaces.
- Base resolutions: 64x64 for small props, 128x128 for packaging and posters,
  256x256 maximum for walls/floor tiles.
- Palette: limited, slightly desaturated, warm.
- Generate procedurally first (canvas or Blender Python later). No downloaded
  copyrighted textures.

## 4. Colour language

Warm and lived-in:

- Fluorescent white-green light: #e8ffe0 (cool, slightly sickly)
- Warm bulb: #ffbe78
- Warung walls: pale mint #b7cbb2, faded cream #e3d9bf
- Tiled floor: grey-beige #9b948a with grout #6f6a62
- Metal shelves: #8d9497
- Cardboard: #b98a5c
- Fridge body: #cfd8d4, interior glow #d8f4ff
- Madura accents: red #b5423a, green #2f6b4f

## 5. Lighting

- At most 3-4 lights in the shop: 2 fluorescent tubes, 1 warm back bulb,
  ambient/hemisphere fill.
- No real-time shadow maps for the slice. Bake fake contact shadows as dark
  quads or vertex colors.
- Fog / dark vignette outside the open front to imply night.
- Refrigerator interior emissive plane as fake glow.

## 6. Post-processing

Keep it cheap: optional dithering/color-quantize pass, slight vignette, mild
scanline-free CRT-ish grain. No bloom-heavy stack on mobile. Resolution is
rendered internally at 0.5-0.75x and upscaled with nearest filtering for the
PSX look (adaptive).

## 7. Indonesian reference details (checklist)

Architecture / shop interior:
- [ ] Narrow aisle, everything reachable by hand
- [ ] Metal bolt-together shelves, often mismatched
- [ ] Glass display counter with sliding back
- [ ] Old refrigerator with stickers and a sliding glass door
- [ ] Wall calendar with a landscape photo
- [ ] Cardboard boxes stacked and taped
- [ ] Plastic bag roll hanging on a nail
- [ ] Small fan or mosfet, mosquito racket, ashtray
- [ ] Tiled floor, often mismatched tiles
- [ ] Cigarette display behind the counter (fictional brand)
- [ ] Kettle / thermos, small stool
- [ ] Door curtain (kain) to the back room

Products (fictional brands):
- [ ] Instant noodle packets (Mie Instan "DODONMI")
- [ ] Bottled water ("GAQWAT")
- [ ] Sachet coffee ("KOPI NGEBUT")
- [ ] Biscuits ("BISKUIT RAME")
- [ ] Cooking oil pouches ("MINYAK GORENG")
- [ ] Soap ("SABUN WANGI")
- [ ] Eggs in a tray
- [ ] Rice sacks
- [ ] Detergent ("CUCIWANGI")
- [ ] Snacks / chips ("KERIPIK")

Madura flavor: checkered sarong fabrics, teak-ish wood, a small Quran on a
shelf, hanging prayer beads, a framed family photo.

## 8. Typography

Signage uses hand-painted warung lettering feel: chunky, slightly uneven
sans-serif, white on red/blue. UI uses a clean system/monospace-adjacent font.

## 9. UI style

Kertas bon identity: receipt-paper panels/order ticket (cream #f7efd8,
monospace, red-pen ticks), cardboard interaction tag, chalkboard cash
readout, Warung Green (#1e7a4f) sign-board headers. Crosshair is a small
dot + tick marks, green when targeted. Interaction prompt is short
("E  Rak Makanan"). Max three HUD elements during normal play.

## 10. Do not

- No realistic PBR photos.
- No real brand names or logos.
- No gore, no horror jump scares.
- No stock-photo human faces.
