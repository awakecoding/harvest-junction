use super::*;
use goods::{
    Good::{Berry, Bread, Cake, Carrot, Egg, Flour, Milk, Wheat},
    Station,
};
use village::{
    Action::{self, Build, Collect, Deliver, Harvest, Make, Move, Ride, Roll, Sell, Sow, Tend},
    Building,
    Project::{self, Bakery, Cottage, Dairy, Fair, Fields},
};

// The first two faces would tie. The offered routes [5, 6] then [6, 1] reach 11 or 12.
const SEED: u32 = 955;

fn harvested() -> Result<Village> {
    let mut town = Village::new(0, SEED, false);
    town.act(Harvest, 0)?;
    Ok(town)
}

fn build(project: Project, lot: Option<usize>) -> Action {
    Build { project, lot }
}

fn collect(station: Station) -> Action {
    Collect { station }
}

fn sell(item: Good, count: u32) -> Action {
    Sell { item, count }
}

#[track_caller]
fn reject(town: &mut Village, action: Action, now: u32) {
    let before = town.clone();
    let error = town.act(action, now).expect_err("action should be refused");
    assert_eq!(*town, before, "refusal changed the town: {error}");
}

#[test]
fn watering_advances_one_crop_and_harvest_skips_unripe_plots() -> Result<()> {
    let mut town = Village::new(100, SEED, false);
    let tend = |seed| Tend { plot: 4, seed };
    town.act(tend(Crop::Carrot), 100)?;
    reject(&mut town, tend(Crop::Carrot), 99);
    town.act(Sow { seed: Crop::Wheat }, 101)?;
    reject(&mut town, Sow { seed: Crop::Berry }, 101);

    // Nine seconds remain on the carrot. Watering leaves four, not six.
    town.act(tend(Crop::Berry), 103)?;
    reject(&mut town, tend(Crop::Berry), 105);
    town.act(Harvest, 106)?;
    assert_eq!(town.harvests, 7);
    assert_eq!(
        (town.stock[&Wheat], town.stock[&Carrot], town.stock[&Berry]),
        (6, 4, 4)
    );
    town.act(tend(Crop::Berry), 107)?;
    assert_eq!((town.plots[4], town.stock[&Carrot]), (None, 6));
    town.act(Harvest, 108)?;
    assert_eq!((town.harvests, town.stock[&Wheat]), (9, 8));
    reject(&mut town, Harvest, 108);
    Ok(())
}

#[test]
fn workshops_charge_at_start_and_release_each_batch_once() -> Result<()> {
    let mut town = harvested()?;
    reject(&mut town, Make { item: Wheat }, 0);
    reject(&mut town, Make { item: Milk }, 0);
    town.act(Make { item: Flour }, 0)?;
    assert_eq!(town.stock[&Wheat], 4);
    town.act(Make { item: Egg }, 0)?;
    assert_eq!(
        (town.stock[&Wheat], town.stock[&Flour], town.stock[&Egg]),
        (3, 0, 0)
    );
    reject(&mut town, Make { item: Flour }, 1);
    reject(&mut town, collect(Station::Coop), 7);
    town.act(collect(Station::Coop), 8)?;
    reject(&mut town, collect(Station::Mill), 9);
    town.act(collect(Station::Mill), 10)?;
    assert_eq!(
        (town.stock[&Wheat], town.stock[&Flour], town.stock[&Egg]),
        (3, 2, 2)
    );
    reject(&mut town, collect(Station::Mill), 10);
    reject(&mut town, Make { item: Bread }, 10);
    Ok(())
}

#[test]
fn deliveries_pay_and_rotate_only_the_selected_lane() -> Result<()> {
    let mut town = harvested()?;
    let initial = town.orders().map(|order| order.needs);
    town.act(Deliver { lane: 1 }, 0)?;
    assert_eq!((town.stock[&Carrot], town.stock[&Berry]), (2, 2));
    assert_eq!((town.coins, town.wood, town.tickets), (64, 2, 1));
    assert_eq!(town.orders()[1].needs, &[(Egg, 2), (Wheat, 2)]);

    town.act(Make { item: Egg }, 0)?;
    town.act(Make { item: Flour }, 0)?;
    for station in [Station::Coop, Station::Mill] {
        town.act(Collect { station }, 10)?;
    }
    town.act(Deliver { lane: 1 }, 10)?;
    assert_eq!(town.orders()[1].needs, &[(Flour, 2), (Carrot, 2)]);

    let mut with_bakery = town.clone();
    with_bakery.act(build(Bakery, Some(0)), 10)?;
    with_bakery.act(Deliver { lane: 1 }, 10)?;
    assert_eq!(with_bakery.orders()[1].needs, &[(Bread, 2), (Berry, 2)]);

    town.act(Deliver { lane: 1 }, 10)?;
    assert_eq!((town.stock[&Flour], town.stock[&Carrot]), (0, 0));
    assert_eq!(town.orders().map(|order| order.needs), initial);
    assert_eq!(
        (town.coins, town.wood, town.tickets, town.deliveries),
        (154, 6, 3, 3)
    );
    Ok(())
}

#[test]
fn sales_credit_only_the_quantity_sold() -> Result<()> {
    let mut town = harvested()?;
    reject(&mut town, sell(Berry, 0), 0);
    reject(&mut town, sell(Berry, 5), 0);
    town.act(sell(Berry, 3), 0)?;
    assert_eq!((town.stock[&Berry], town.coins), (1, 45));
    town.act(sell(Berry, 1), 0)?;
    assert_eq!((town.stock[&Berry], town.coins), (0, 50));
    reject(&mut town, sell(Berry, 1), 0);
    Ok(())
}

#[test]
fn missing_ingredients_never_partially_pay_an_order_or_recipe() -> Result<()> {
    let mut town = harvested()?;
    town.act(Make { item: Egg }, 0)?;
    town.act(collect(Station::Coop), 8)?;
    reject(&mut town, Deliver { lane: 2 }, 8);

    town.act(Make { item: Flour }, 8)?;
    town.act(collect(Station::Mill), 18)?;
    town.act(Deliver { lane: 2 }, 18)?;
    assert_eq!((town.coins, town.wood, town.tickets), (80, 3, 2));
    reject(&mut town, build(Bakery, Some(0)), 18);
    town.act(sell(Berry, 1), 18)?;
    town.act(build(Bakery, Some(0)), 18)?;
    assert_eq!((town.stock[&Flour], town.stock[&Egg]), (1, 0));
    reject(&mut town, Make { item: Bread }, 18);
    Ok(())
}

#[test]
fn tickets_lock_two_routes_and_an_exact_lap_pays_once() -> Result<()> {
    let mut town = harvested()?;
    reject(&mut town, Roll, 0);
    town.act(Deliver { lane: 0 }, 0)?;
    town.act(Deliver { lane: 1 }, 0)?;
    town.act(Sow { seed: Crop::Berry }, 0)?;
    town.act(Make { item: Flour }, 0)?;
    town.act(Roll, 0)?;
    assert_eq!((town.tickets, town.rail.rolls), (1, Some([5, 6])));
    reject(&mut town, Roll, 0);
    reject(&mut town, Ride { choice: 2 }, 0);

    let mut short = town.clone();
    short.act(Ride { choice: 0 }, 0)?;
    short.act(Roll, 1)?;
    short.act(Ride { choice: 0 }, 1)?;
    assert_eq!((short.rail.position, short.rail.laps), (11, 0));
    assert_eq!((short.coins, short.wood), (113, 6));

    town.act(Ride { choice: 1 }, 0)?;
    assert_eq!(
        (town.rail.position, town.rail.laps, town.coins),
        (6, 0, 143)
    );
    reject(&mut town, Ride { choice: 0 }, 0);
    reject(&mut town, Harvest, 0);
    reject(&mut town, collect(Station::Mill), 0);

    town.act(Roll, 1)?;
    assert_eq!((town.tickets, town.rail.rolls), (0, Some([6, 1])));
    town.act(Ride { choice: 0 }, 1)?;
    let rail = &town.rail;
    assert_eq!((rail.position, rail.laps, rail.trips), (0, 1, 2));
    assert_eq!((rail.stamps, rail.rolls), (0b100_0001, None));
    assert_eq!((town.coins, town.wood), (198, 5));
    reject(&mut town, Ride { choice: 0 }, 1);
    Ok(())
}

#[test]
fn passing_central_finishes_work_and_pays_the_album_once() -> Result<()> {
    let mut town = harvested()?;
    town.rail.position = 9;
    town.rail.laps = 1;
    town.rail.trips = 12;
    town.rail.stamps = 0b1111_1111_0111; // Only Sunbeam Hill is missing.
    town.act(Deliver { lane: 0 }, 0)?;
    town.act(Deliver { lane: 1 }, 0)?;
    town.act(Sow { seed: Crop::Berry }, 0)?;
    town.act(Make { item: Flour }, 0)?;
    town.act(Roll, 0)?;
    town.act(Ride { choice: 1 }, 1)?;
    assert_eq!((town.rail.position, town.rail.laps), (3, 2));
    assert_eq!((town.coins, town.wood), (244, 5));
    town.act(Harvest, 1)?;
    town.act(collect(Station::Mill), 1)?;
    assert_eq!((town.stock[&Berry], town.stock[&Flour]), (20, 2));

    town.act(Roll, 2)?;
    town.act(Ride { choice: 1 }, 2)?;
    assert_eq!(
        (town.rail.position, town.stock[&Flour], town.coins),
        (4, 5, 244)
    );
    Ok(())
}

#[test]
fn lot_rules_and_moves_preserve_the_cottage_bonus() -> Result<()> {
    let mut town = harvested()?;
    town.coins = 135;
    reject(&mut town, build(Cottage, Some(2)), 0);
    town.wood = 5;
    reject(&mut town, build(Cottage, None), 0);
    reject(&mut town, build(Cottage, Some(3)), 0);
    town.act(build(Cottage, Some(2)), 0)?;
    assert_eq!((town.coins, town.wood), (85, 3));
    reject(&mut town, build(Cottage, Some(1)), 0);
    reject(&mut town, build(Bakery, Some(2)), 0);
    reject(&mut town, build(Fields, Some(1)), 0);
    town.act(build(Bakery, Some(0)), 0)?;
    assert_eq!((town.coins, town.wood), (0, 0));

    town.act(Move { from: 2, to: 1 }, 0)?;
    town.act(Move { from: 1, to: 0 }, 0)?;
    assert_eq!(
        town.lots,
        [Some(Building::Cottage), Some(Building::Bakery), None]
    );
    reject(&mut town, Move { from: 2, to: 0 }, 0);
    reject(&mut town, Move { from: 0, to: 0 }, 0);
    reject(&mut town, Move { from: 0, to: 3 }, 0);
    assert_eq!(town.orders()[0].coins, 30);
    town.act(Deliver { lane: 0 }, 0)?;
    assert_eq!((town.coins, town.wood, town.tickets), (30, 1, 1));
    Ok(())
}

#[test]
fn a_new_village_can_celebrate_the_fair_through_play() -> Result<()> {
    let mut town = harvested()?;
    let mut now = 0;
    for seed in [Crop::Wheat, Crop::Wheat, Crop::Carrot, Crop::Berry] {
        town.act(Sow { seed }, now)?;
        now += 20;
        town.act(Harvest, now)?;
    }
    // Three rotations for Pip and one order for Bea fund every project.
    for _ in 0..15 {
        town.act(Deliver { lane: 0 }, now)?;
    }
    town.act(Deliver { lane: 1 }, now)?;
    for (lot, project) in [Cottage, Bakery, Dairy].into_iter().enumerate() {
        town.act(build(project, Some(lot)), now)?;
    }

    for item in [Egg, Flour, Milk] {
        town.act(Make { item }, now)?;
    }
    assert_eq!((town.stock[&Wheat], town.stock[&Carrot]), (3, 0));
    reject(&mut town, collect(Station::Dairy), now + 11);
    now += 12;
    for station in [Station::Coop, Station::Mill, Station::Dairy] {
        town.act(Collect { station }, now)?;
    }
    town.act(Make { item: Bread }, now)?;
    reject(&mut town, Make { item: Cake }, now);
    reject(&mut town, collect(Station::Bakery), now + 14);
    now += 15;
    town.act(collect(Station::Bakery), now)?;
    assert_eq!(town.stock[&Flour], 1);
    town.act(Make { item: Cake }, now)?;
    assert_eq!(town.stock[&Flour], 0);
    reject(&mut town, collect(Station::Bakery), now + 19);
    now += 20;
    town.act(collect(Station::Bakery), now)?;
    assert_eq!((town.stock[&Bread], town.stock[&Cake]), (2, 1));
    assert_eq!(
        (town.stock[&Egg], town.stock[&Milk], town.stock[&Berry]),
        (1, 1, 0)
    );

    // Try the last two prerequisites in either order, with the full menu in stock.
    let mut no_lap = town.clone();
    no_lap.act(build(Fields, None), now)?;
    assert_eq!((no_lap.coins, no_lap.wood), (252, 5));
    reject(&mut no_lap, build(Fair, None), now);
    for choice in [1, 0] {
        town.act(Roll, now)?;
        town.act(Ride { choice }, now)?;
    }
    reject(&mut town, build(Fair, None), now);
    town.act(build(Fields, None), now)?;
    assert_eq!(town.plots.len(), 12);
    reject(&mut town, build(Fair, Some(0)), now);

    let mut sold_out = town.clone();
    sold_out.act(sell(Cake, 1), now)?;
    assert_eq!((sold_out.stock[&Cake], sold_out.coins), (0, 394));
    reject(&mut sold_out, build(Fair, None), now);

    town.act(build(Fair, None), now)?;
    assert_eq!(
        (town.fairs, town.stock[&Bread], town.stock[&Cake]),
        (1, 0, 0)
    );
    assert_eq!((town.coins, town.wood, town.tickets), (202, 2, 17));
    let next = town
        .plans()
        .into_iter()
        .find(|p| p.project == Fair)
        .expect("a second fair should be available");
    assert!(!next.owned, "the fair can be held again");
    assert_eq!(next.needs, &[(Milk, 4), (Bread, 4), (Berry, 6)]);
    town.validate()
}

#[test]
fn turso_resumes_offline_growth_settings_and_a_pending_ride() -> Result<()> {
    let mut game = Game::open(&[], 100, SEED, true)?;
    assert!(
        game.village.reduced,
        "new towns honor the host motion setting"
    );
    for command in [
        r#"{"type":"sound"}"#,
        r#"{"type":"motion"}"#,
        r#"{"type":"harvest"}"#,
        r#"{"type":"sow","seed":"berry"}"#,
        r#"{"type":"make","item":"flour"}"#,
        r#"{"type":"deliver","lane":0}"#,
        r#"{"type":"deliver","lane":1}"#,
        r#"{"type":"roll"}"#,
    ] {
        game.apply(command, 100)?;
    }
    let image = game.save()?;
    assert!(
        image.starts_with(b"SQLite format 3\0"),
        "expected a Turso database file"
    );
    drop(game);

    let tomorrow = 100 + 86_400;
    let mut resumed = Game::open(&image, tomorrow, 1, true)?;
    let town = &resumed.village;
    assert_eq!((town.muted, town.reduced), (true, false));
    assert_eq!((town.rail.rolls, town.tickets), (Some([5, 6]), 1));
    assert_eq!(town.orders()[0].needs, &[(Carrot, 4)]);
    assert_eq!(town.plots[0].map(|p| p.ready), Some(118));
    assert_eq!(town.batches[&Station::Mill].ready, 110);

    // The elapsed day alone must make both harvest and collection possible.
    resumed.apply(r#"{"type":"harvest"}"#, tomorrow)?;
    resumed.apply(r#"{"type":"collect","station":"mill"}"#, tomorrow)?;
    let stock = &resumed.village.stock;
    assert_eq!((stock[&Berry], stock[&Flour]), (20, 2));
    resumed.apply(r#"{"type":"ride","choice":0}"#, tomorrow)?;
    resumed.apply(r#"{"type":"roll"}"#, tomorrow)?;
    resumed.apply(r#"{"type":"sound"}"#, tomorrow)?;
    resumed.apply(r#"{"type":"motion"}"#, tomorrow)?;

    let mut latest = Game::open(&resumed.save()?, tomorrow, 2, false)?.village;
    assert_eq!((latest.muted, latest.reduced), (false, true));
    assert_eq!(
        (latest.rail.position, latest.rail.rolls, latest.tickets),
        (5, Some([6, 1]), 0)
    );
    reject(&mut latest, Harvest, tomorrow);
    reject(&mut latest, collect(Station::Mill), tomorrow);
    Ok(())
}

#[test]
fn bad_commands_and_invalid_checkpoints_are_rejected() -> Result<()> {
    let mut game = Game::open(&[], 0, SEED, false)?;
    game.apply(r#"{"type":"harvest"}"#, 0)?;
    let before = game.village.clone();
    for command in [
        "{",
        r#"{"type":"sell","item":"wheat","count":1,"price":99}"#,
        r#"{"type":"deliver","lane":3}"#,
        r#"{"type":"tend","plot":9,"seed":"carrot"}"#,
    ] {
        assert!(game.apply(command, 0).is_err(), "accepted {command}");
        assert_eq!(game.village, before, "changed state for {command}");
    }

    game.village.rail.rolls = Some([2, 2]);
    let error = game.save().expect_err("duplicate dice cannot be saved");
    assert_eq!(error.to_string(), "Invalid railway save");
    // Write the inconsistent state at the SQL layer to exercise the reader separately.
    let invalid = game.ledger.save(serde_json::to_string(&game.village)?)?;
    for (image, reason) in [
        (b"{}".as_slice(), "Not a Harvest Junction database"),
        (invalid.as_slice(), "Invalid railway save"),
    ] {
        let Err(error) = Game::open(image, 0, SEED, false) else {
            panic!("silently accepted a bad checkpoint: {reason}");
        };
        assert_eq!(error.to_string(), reason);
    }
    Ok(())
}
