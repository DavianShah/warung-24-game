# WARUNG 24 — Game Design Document (v0.1)

## 1. Concept

You are the child of a warung owner in a Madura-style neighborhood in
Indonesia. The shop never closes: 24 hours, fluorescent light buzzing, the
kettle on, someone always needs a sachet of coffee at 2 AM.

The game is a **first-person simulation**: walk around your small shop, serve
customers, keep shelves stocked, decide what to buy, and slowly grow from one
narrow shop into the neighborhood's anchor store. It is a cozy, slow game with
a slightly eerie late-night atmosphere.

## 2. Player fantasy

"Rumah kedua untuk tetangga" — being the reliable 24-hour corner store of the
kampung. Small talk over the counter, knowing what people want, the smell of
instant noodles at night.

## 3. Core loop (prototype)

1. Look around the shop in first person.
2. Approach a shelf / fridge / checkout counter, press E (or tap).
3. Inspect products and their stock in a compact panel.
4. Restock from storage, adjust quantities.
5. State persists in localStorage between sessions.

Later milestones add customers, money, purchasing, day/night cycle.

## 4. Scene: the vertical slice

One narrow shop, roughly 5 m wide x 9 m deep x 3 m high, Madura-style:

- Open front with rolling shutter (partly raised) and a counter near the door.
- One glass display counter (kaca meja kasir) with the cash register.
- Two or three metal shelves (rak besi) against the walls, stacked with
  sachets, noodles, bottles, biscuit tins, soap.
- One drink refrigerator with a glowing interior and sliding glass door.
- Checkout counter with a calculator, a hanging plastic bag strip, a small
  fan, an ashtray of coins.
- Stacked cardboard boxes (kardus) in the back corner.
- Hanging sachet strips (kopi, keripik) dangling near the counter.
- Fluorescent tubes on the ceiling (two), plus one warm bulb near the back.
- Back room doorway with a curtain (kain).
- Tiled floor, wall posters, a tattered calendar, a small Quran shelf or
  wall clock as cultural detail.

## 5. Characters / NPCs

Deferred past the slice. Design notes for later: customers waiting at the
counter, kids buying snacks after school, the same old man who buys cigarettes
and instant noodles every night.

## 6. Player verbs

- Move (WASD / joystick)
- Look (mouse / touch drag)
- Interact (E / tap)
- Inspect, stock, restock (through the interaction panel)
- Sprint (desktop, optional)

## 7. Economy & progression (later)

Money (rupiah), supplier orders, price setting, shelf capacity per product,
customer demand per hour of day, reputation. Prototype only stores inventory
counts.

## 8. Tone & audio direction

- Lo-fi Indonesian radio from a cheap speaker, gamelan-tinged muzak, the
  fridge compressor, rain outside, the mosquito lamp.
- Audio is deferred until the slice is visually stable.

## 9. UI principles

- The 3D world is the main visual element. Panels are compact, semi-transparent,
  and never take more than ~40% of the screen.
- Readable on a phone in landscape. Tap targets >= 44 px.
- Modern game UI look (Tailwind) layered over the retro 3D world.

## 10. Fictional brands only

All packaging brands in the game are invented (see `ART_BIBLE.md`). This
avoids trademark issues and is a deliberate creative rule.
