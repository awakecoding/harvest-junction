---
name: Harvest Junction
description: A pop-up railway village for direct touch.
colors:
  primary: "#268052"
  route-green: "#165949"
  county-paper: "#ecc282"
  seal-gold: "#ffdb61"
  secondary: "#ffdc7b"
  signal: "#c63229"
  ink: "#4c3021"
  edge: "#643a21"
  paper: "#fff3d2"
typography:
  display:
    fontFamily: "Lilita One, ui-rounded, Arial Rounded MT Bold, sans-serif"
    fontWeight: 400
    fontSize: "clamp(28px, 3.2vw, 39px)"
    lineHeight: 1
  headline:
    fontFamily: "Lilita One, ui-rounded, Arial Rounded MT Bold, sans-serif"
    fontWeight: 400
    fontSize: "31px"
  body:
    fontFamily: "Nunito, ui-rounded, Segoe UI, sans-serif"
    fontWeight: 800
    fontSize: "15px"
    lineHeight: 1.36
  map-label:
    fontFamily: "Nunito, ui-rounded, Segoe UI, sans-serif"
    fontWeight: 1000
    fontSize: "clamp(12px, 1.34vw, 16px)"
    lineHeight: 1
  compact-counter:
    fontFamily: "Lilita One, ui-rounded, Arial Rounded MT Bold, sans-serif"
    fontWeight: 400
    fontSize: "14px"
    lineHeight: 1
rounded:
  action: "15px"
  book: "28px"
  seed: "18px"
  compact-book: "16px"
spacing:
  tab-gap: "13px"
  inset: "clamp(14px, 2.1vw, 32px)"
components:
  button-primary:
    backgroundColor: "{colors.primary}"
    textColor: "#ffffff"
    rounded: "{rounded.action}"
    padding: "8px 12px"
  button-secondary:
    backgroundColor: "{colors.secondary}"
    textColor: "#67361e"
    rounded: "{rounded.action}"
  book:
    backgroundColor: "{colors.paper}"
    textColor: "{colors.ink}"
    rounded: "{rounded.book}"
  route-pin:
    backgroundColor: "{colors.route-green}"
    textColor: "#ffffff"
    typography: "{typography.map-label}"
  level-badge:
    backgroundColor: "{colors.seal-gold}"
    textColor: "{colors.ink}"
    rounded: "{rounded.action}"
---

# Design System: Harvest Junction

## Overview

**Creative North Star: "A pop-up book on a model railway"**

The village is the board. A field can be touched directly, and pulling back
the camera reveals the same train moving around the same valley. The controls
are painted objects that belong beside the miniature buildings.

**Key characteristics:** legible silhouettes, small groups of thumb controls,
and rewards anchored where the player earned them.

## Colors

Use green for actions the player can take now. Honey-yellow links lead to
missing ingredients or other destinations. Cherry-red badges indicate new
activity. Use dark brown ink and edges against warm paper, not against grass.

## Typography

Lilita One provides the round sign lettering, counters and short commands.
Nunito carries directions, recipes and totals. Preserve tabular quantities
and let a long item name wrap before shrinking the control.

## Layout

Keep the fields visible between the status strip and the seed caddy. At
900 × 650 CSS pixels and above, routine books dock at the right and the
camera remaps the farm into the remaining space. On narrow portrait screens
the caddy moves above the two groups of controls. Short landscape screens
use a compact single row. Preserve safe-area padding on every side.
The county atlas opens as a two-page spread on a wide screen, and stacks
the map above the selected partner on a portrait phone. The Harvest Junction hub
returns to the journey book. The level stays legible when the name is hidden.

## Elevation & Depth

The 3D objects cast directional shadows and have soft ground contact.
Controls have a full perimeter, a lit upper lip and a lower edge that
compresses on press. These edges belong to the whole object, never a
colored stripe beside content.

## Shapes

Cutouts use a continuous brown contour. Circular route tokens mark single
locations. The stamp book uses a perforated outline around each stamp.
Missing stamps stay identifiable by name even when their ink is pale.

## Components

- **Seed caddy:** show quantities, raise the selected seed, and make the
  widest control perform the next available bulk action.
- **Field book:** a dark green header, red close button and scrollable paper
  pages. Keep the cost and return beside the action. Use checkmarks as well
  as color.
- **Route pair:** both dice and the destination payouts are visible before
  committing. Provide the same action on the map and in the large buttons.
- **Journey:** use a gold level seal, ten linked chapter stops, and a
  checkmark on each completed stop. The next restoration uses a house icon.
- **Trade atlas:** names and silhouettes identify towns. Derelict sites
  have faded boards and a lock; open towns have a product and working
  railway. Use the painted landscape palette for the map, including seasonal
  variations. The moving train markings are optional, the price and cargo
  labels are not.

## Do's and Don'ts

- Do keep a tap alternative for gestures and preserve keyboard focus.
- Do honor reduced motion without losing readiness or progress feedback.
- Don't use a loading screen as a lobby or hide the field behind a tutorial.
