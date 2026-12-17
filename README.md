# Harvest Junction

Rebuild Harvest Junction, trade with neighboring towns and extend your railway
into new counties. The numbered journey continues after the Clover Fair.
Your home, upgrades, inventory and existing trade links stay in place.
Single-player, no ads, energy meter, account or purchases.

## Play the included release

**Computer:** open `Harvest Junction.html` directly in a recent desktop browser.
Everything is embedded, including the database engine. If your browser
restricts local file storage, run the server below instead.

**Tablet or phone:** put the computer and device on the same trusted Wi-Fi.
With Node.js 22+ installed, extract the ZIP, open a terminal in the folder
containing this README, and run:

```powershell
node scripts\serve.mjs --lan
```

Open the printed Wi-Fi address (not `127.0.0.1`) in Safari or Chrome on the
device. Keep the terminal open. `--lan` makes the game assets accessible to
other devices on that network; the server does not hold your save. Omit
`--lan` for computer-only use. Stop with Ctrl+C. Set `$env:PORT` if port
4391 is occupied. No npm install or Rust toolchain is needed to serve the
included `dist` build.

**Installable web app:** serve the contents of `dist` on a static HTTPS
origin with the `.wasm` MIME type `application/wasm`. In iOS Safari use
Share > Add to Home Screen. Load online once and let the service worker finish
caching. Offline reload requires HTTPS or localhost, not an ordinary Wi-Fi
HTTP address. This is a mobile browser game, not an App Store binary.

## Your first trip

1. Tap two golden wheat beds, sweep across them, or use **Pick all**.
2. Tap **Orders > Send to Pip**. The first delivery earns a train ticket.
3. Tap **Train > Roll**. Pick one of the two destinations. Only that die
   moves the train. Sun stops instantly finish crops and batches. Passing
   Harvest Junction pays a lap bonus. Tap the star counter to see the stamp book.
4. Return to **Farm**. Tap Pip or your level badge, then **Restore Old
   Market**. Tap **Trade** to send carrots to Timber Hollow for furniture.
5. Choose a seed and tap bare soil, or use **Plant all**. Water growing
   plots once to halve their remaining time. Wheat, carrots and berries
   take 7, 12 and 18 seconds. Seeds cost nothing and crops never wither.
6. Use **Make** to feed hens, mill flour, produce milk and bake. Tap
   finished batches to collect them. Tap ingredients for directions.
   **Barn** sells surplus; there is no storage cap.
7. Build Rose Cottage, the bakery, the dairy and the east field in any
   order. Buildings can move or swap lots at no cost. Complete a lap and
   deliver the fair menu from **Build** to open the carousel.

On wide tablets, the fields and seed controls remain active while the order
book, journey or a workshop is open. Drag grass to pan, pinch to zoom, or use
the camera controls to zoom and recenter. The gear opens the field guide,
sound, motion and save transfer. A mouse also works;
use Tab/Enter, 1–3 for seeds, Space for the bulk action and Escape to go back.

## How the journey works

Each level has one job. Tap the level badge to see the current requirement,
progress and next landmark. Harvesting, collecting a batch, riding, sending
an order or trading automatically counts toward the active job. A batch counts
when collected, not when it starts. To supply a crate or finish a repair, tap
the action in the journey book. Only delivered goods are spent.

| Finish level | What changes |
|---|---|
| 4 | The Old Market opens the furniture trade and your first council seat. |
| 8 | Hire and train freight crews at the restored shed. |
| 10 | The crossing connects Port Marigold. Trade for fish and cook chowder. |
| 15 | The glasshouse gives one extra crop on every plot. |
| 20 | Silverpeak supplies iron. Combine iron and furniture to forge tools. |
| 30 | Maple Falls supplies syrup for the kitchen's waffles. |
| 40 | Grand Union supplies cloth for the forge's lanterns. |
| 50 | After hosting a fair, restore Harvest Junction Station and open a new county. |
| Each subsequent 10 | Revive another trading town or connect a new county. |

**No campaign reset.** Each county spans 50 levels. After the opening
sequence, the Rust engine shuffles a mix of nine jobs between landmark
projects. Recipes, goods, destinations, cargo combinations and regional
terms vary with the level. Quantities stay bounded. This is generated
progression, not a thousand hand-authored maps. Old maps remain available
from the arrows in **Trade**. For a named trade objective, send freight to
the specific town in the latest county. Buy any missing imports from earlier
counties if necessary. Every open town offers a crop-only deal.

**Permanent choices.** In the journey book, choose **Town council**. Each
new county brings another appointment. Pip adds eight coins per resident
order, Bea adds one crop per plot and Otto adds one item per batch. You can
save seats or stack bonuses by appointing someone more than once.

**Freight and time.** Use a star to finish all growing crops and workshop
batches, or invest stars in a crew on a trade route. Each of the five
industries has a shared crew across counties. Crews earn one shipment every
90 seconds, holding at most 12 trips per line. Higher ranks increase the
goods per trip. No inventory is consumed while away. Tap **Unload** to
collect all lines in one action. Crews don't complete active trade jobs.

## Your town and backups

The actual Turso database runs inside the Rust WebAssembly module. The Rust
ledger writes the town with a bound SQL statement, checkpoints the WAL and
exports a complete database image. IndexedDB is the browser's byte store for
that file and the previous good image, not a second game-state implementation.
The two images rotate in one transaction with a revision check. An interrupted
turn can replay from the tab's session journal only if both the revision and
the parent file checksum match. The journal clears on commit. If another
tab won the race, saving pauses rather than overwriting its work. Database
initialization errors offer a clearly marked, non-saving guest session.

Progress belongs to the current browser and origin (including host and port).
There is **no cloud account or automatic cross-device sync**. Use **Settings >
Download town file**, move `harvest-junction.db` to another device and choose
**Restore a town file**. Check the town totals before confirming replacement.
Keep a copy before clearing site data, switching addresses or reinstalling.
Private browsing and device storage cleanup may remove browser data.

The name change preserves existing browser saves at the same address.
Previously downloaded `.db` files still work without renaming them.
First-edition Turso files upgrade automatically. The first three jobs credit
earlier harvesting, order and train progress; restoration starts at the
Old Market. Export a first-edition backup before upgrading, since the old
game cannot read new saves. Safari and an installed iPad Home Screen app have
separate storage. Use the transfer controls to move between them.

## Build from source

Use Node.js 22+, Rust stable with native build tools, the WebAssembly target
and a wasm-bindgen CLI matching `Cargo.lock`:

```powershell
rustup target add wasm32-unknown-unknown
cargo install wasm-bindgen-cli --version 0.2.130 --locked
npm ci
npm run dev
```

`npm run build` creates the static `dist` site. `npm run portable` also
creates `portable\Harvest Junction.html`. `npm run preview` serves the static site
at `http://127.0.0.1:4391/`. A rebuild of the Rust module is needed after
editing `engine` during development (`npm run wasm`). The generated bindings
are not required in the source tree.

## What was checked

`npm test` runs the native Rust and WebAssembly/Vitest suites. After building,
use `npm run playtest` with installed Chrome and Playwright WebKit. If the
WebKit runtime is missing, set `$env:PLAYWRIGHT_SKIP_BROWSER_GC='1'` and run
`npx playwright install webkit`. The tests run on a dedicated loopback server
on port 4392 with isolated browser contexts.

The browser scenarios run on Chrome and WebKit. They cover portrait and landscape
viewports from 320×568 to 1440×900, not physical iPad or iPhone hardware.
The extended playthrough advances wall time for crops and production, not
inventory or currency. The sweep test also observes a real growing timer.
The two files in `tests\fixtures` come from actual game actions: a first-edition
town with a pending train ticket and a level 1,051 town in county 22. Tests
load them in isolated browser profiles. They are not player data. Restoring
either through Settings replaces the current town if you confirm.

| Requirement | Evidence |
|---|---|
| Long journey and permanent links | `twenty_counties_stay_tradable_past_level_1001` |
| Four-digit save, rotation and continuation | `a four-digit town can revisit earlier counties and keep advancing` |
| Restoration, trade and scheduled shipments | `restore Harvest Junction and use standing freight to reopen the port`, `offline_freight_is_capped_once_without_trade_credit` |
| Town council | `council_seats_and_bonuses_persist_across_counties`, `the bea appointment changes the payout and cannot reuse a seat` and the corresponding Pip and Otto cases |
| Tablet and phone trading | `the county map stays usable across tablet and phone rotation` |
| First-edition migration | `a first-edition town keeps its farm and booked train when upgraded`, `v1_ride_and_batch_continue_once_after_migration` |
| Rapid reload | `an interrupted turn replays once on the same checkpoint only` |
| Graphics restart | `a lost startup graphics context can recover without losing the farm` |
| Farming, watering, workshop timing | `watering_advances_one_crop_and_harvest_skips_unripe_plots`, `workshops_charge_at_start_and_release_each_batch_once` |
| Order economy | `deliveries_pay_and_rotate_only_the_selected_lane`, `sales_credit_only_the_quantity_sold`, `missing_ingredients_never_partially_pay_an_order_or_recipe` |
| Railway choices and stamps | `tickets_lock_two_routes_and_an_exact_lap_pays_once`, `passing_central_finishes_work_and_pays_the_album_once` |
| Building, moving and fair | `lot_rules_and_moves_preserve_the_cottage_bonus`, `a fresh farm can open the fair with touch controls alone` |
| Touch on tablets and phones | `a tablet can sweep and replant with the order book still open`, `tablet, phone and rotation keep the active controls reachable` |
| Controls on desktop | `desktop mouse and keyboard can work the farm` |
| Turso durability and offline time | `turso_resumes_offline_growth_settings_and_a_pending_ride`, `Turso resumes production and a pending train choice after reload` |
| Save transfer, recovery, contention | `exported town needs explicit confirmation before replacement`, `a damaged current checkpoint recovers the last good harvest`, `two tabs never overwrite a more recent harvest` |
| Disconnected play | `installed game reopens and plays without a network` |

## Implementation and research

[Treasure Coast](https://github.com/awakecoding/treasure-coast) supplied the
technology reference: Three.js 0.180, strict TypeScript, Vite 7, Vitest and
Playwright. `engine` owns the economy, timers, random routes, construction,
validation and database. `src` renders the 3D town and responsive controls.
The map uses shared instanced geometry, baked ground detail, cached shadows,
a capped drawing buffer, and stops drawing when hidden. Reduced motion stops
ambient animation and skips the animated train journey.

| Source | Decision for Harvest Junction |
|---|---|
| [Playrix: Township gameplay](https://playrix.helpshift.com/hc/en/3-township/faq/15991-how-to-play/) | Link fields, workshops, resident orders and building projects. Keep one crop-only customer so the farm cannot run out of ways to earn timber. |
| [Zynga: planting and harvesting](https://zyngasupport.helpshift.com/hc/en/91-farmville-3/faq/14485-how-do-i-plant-and-harvest-crops/) | Allow a sweep over multiple plots, with tap and bulk alternatives. Make watering a free timing choice. |
| [MONOPOLY GO! on iOS](https://apps.apple.com/us/app/monopoly-go/id1621328561) | Turn a short roll into a strategic choice between two visible destinations on the railway. Tickets come from deliveries, with no purchase or random penalty. |
| [Apple: game controls](https://developer.apple.com/design/human-interface-guidelines/game-controls) | Put routine actions within thumb reach, reserve the top for secondary controls, respect safe areas and allow direct touch. |
| [Turso's browser architecture](https://turso.tech/blog/introducing-turso-in-the-browser) | Use the real embedded database, with a small checkpoint per action rather than requiring cross-origin-isolated shared memory or a remote service. |

The village models, map, icons, character portraits and synthesized sounds
were created for this game. No reference-game assets are used. See
`dist\notices.txt` for dependency and font notices.
