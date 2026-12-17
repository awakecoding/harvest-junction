use super::*;
use anyhow::Context;
use goods::{
    Good::{
        Berry, Cake, Carrot, Chowder, Cloth, Egg, Fish, Flour, Furniture, Iron, Lantern, Syrup,
        Tools, Waffles, Wheat,
    },
    Station,
};
use journey::{Goal, Task};
use trade::{Atlas, Partner};
use village::{
    Action::{
        self, Appoint, Build, Collect, Complete, Deliver, Harvest, Hire, Make, Ride, Roll, Rush,
        Sell, Sow, Tend, Trade, Unload,
    },
    Project::{Cottage, Fair},
};

struct Player {
    game: Game,
    now: u32,
}

impl Player {
    fn at(level: u32) -> Result<Self> {
        let mut player = Self {
            game: Game::open(&[], 0, 955, false)?,
            now: 0,
        };
        player.reach(level)?;
        Ok(player)
    }

    fn town(&self) -> &Village {
        &self.game.village
    }

    fn act(&mut self, action: Action) -> Result<()> {
        let level = self.town().journey.level;
        self.game
            .village
            .act(action, self.now)
            .with_context(|| format!("level {level}: {action:?}"))
    }

    #[track_caller]
    fn reject(&mut self, action: Action) {
        let before = self.town().clone();
        assert!(self.act(action).is_err(), "accepted {action:?}");
        assert_eq!(self.town(), &before, "refused {action:?} changed the town");
    }

    #[track_caller]
    fn reject_commands(&mut self, commands: &[&str]) {
        let before = self.town().clone();
        for command in commands {
            let result = self.game.apply(command, self.now);
            assert!(result.is_err(), "accepted {command}");
            assert_eq!(self.town(), &before, "refused {command} changed the town");
        }
    }

    fn reopen(&mut self, away: u32) -> Result<()> {
        let image = self.game.save()?;
        self.now += away;
        self.game = Game::open(&image, self.now, 1, false)?;
        Ok(())
    }

    fn harvest(&mut self, crop: Option<Crop>) -> Result<()> {
        if let Some(seed) = crop {
            self.act(Sow { seed })?;
            self.now += seed.seconds();
        }
        self.act(Harvest)
    }

    fn craft(&mut self, item: Good) -> Result<()> {
        let recipe = goods::recipe(item).context("missing workshop recipe")?;
        self.supply(recipe.needs)?;
        self.act(Make { item })?;
        self.now += recipe.seconds;
        let station = recipe.station;
        self.act(Collect { station })
    }

    fn exchange(&mut self, region: u32, town: usize) -> Result<()> {
        let [basic, _] = Partner::at(self.town().journey.level, region, town)?.offers;
        self.supply(&basic.needs)?;
        let (crop, cost) = basic.needs[0];
        let v = self.town();
        let expected = (
            v.stock[&crop] - cost,
            v.coins + basic.coins,
            v.wood + basic.wood,
        );
        self.act(Trade {
            region,
            town,
            offer: 0,
        })?;
        let v = self.town();
        assert_eq!(
            (v.stock[&crop], v.coins, v.wood),
            expected,
            "route {region}/{town}"
        );
        Ok(())
    }

    fn supply(&mut self, needs: &[(Good, u32)]) -> Result<()> {
        // Recheck the whole crate: making waffles can spend flour it also needs to ship.
        while let Some(&(item, _)) = needs.iter().find(|(g, n)| self.town().stock[g] < *n) {
            let before = self.town().stock[&item];
            if let Some(seed) = [Crop::Wheat, Crop::Carrot, Crop::Berry]
                .into_iter()
                .find(|c| c.good() == item)
            {
                self.harvest(Some(seed))?;
            } else if let Some(town) = trade::EXPORTS.iter().position(|&g| g == item) {
                self.exchange(0, town)?;
            } else {
                self.craft(item)?;
            }
            assert!(self.town().stock[&item] > before, "no {item:?} received");
        }
        Ok(())
    }

    fn order(&mut self) -> Result<()> {
        self.supply(self.town().orders()[0].needs)?;
        self.act(Deliver { lane: 0 })
    }

    fn prepare(&mut self, coins: u32, wood: u32, needs: &[(Good, u32)]) -> Result<()> {
        while self.town().coins < coins || self.town().wood < wood {
            let (cash, timber) = (self.town().coins, self.town().wood);
            self.order()?;
            let v = self.town();
            assert!(v.coins > cash && v.wood > timber, "unpaid Pip order");
        }
        self.supply(needs)
    }

    fn reach(&mut self, destination: u32) -> Result<()> {
        for level in self.town().journey.level..destination {
            let Chapter { index, goal, .. } = self.town().journey.chapter();
            assert_eq!((goal.number, index), (level, (level - 1) / 50));
            let harvest = self.town().yield_per_plot();
            let stars = self.town().journey.stars;

            // Establish the town before generated recipes start; host the fair before restoring the station.
            if level == 20 || level == 50 {
                for (site, plan) in self.town().plans().into_iter().enumerate() {
                    let project = plan.project;
                    if plan.owned || (project == Fair && level != 50) {
                        continue;
                    }
                    self.prepare(plan.coins, plan.wood, plan.needs)?;
                    let lot = (site < 3).then_some(site);
                    self.act(Build { project, lot })?;
                }
            }

            for unit in self.town().journey.progress + 1..=goal.target {
                match goal.task {
                    Task::Harvest { crop } => {
                        self.harvest(crop)?;
                        break; // Pick all completes the whole plot goal.
                    }
                    Task::Orders => self.order()?,
                    Task::Ride => {
                        if self.town().tickets == 0 {
                            self.order()?;
                        }
                        self.act(Roll)?;
                        self.act(Ride { choice: 0 })?;
                    }
                    Task::Craft { item } => self.craft(item)?,
                    Task::Trade { town } => self.exchange(index, town)?,
                    Task::Cargo | Task::Restore => {
                        self.prepare(goal.coins, goal.wood, &goal.needs)?;
                        let coins = self.town().coins - goal.coins + goal.payout;
                        let wood = self.town().wood - goal.wood;
                        self.act(Complete { level })?;
                        let v = self.town();
                        assert_eq!((v.coins, v.wood), (coins, wood), "level {level}");
                    }
                }
                if unit < goal.target {
                    let j = &self.town().journey;
                    assert_eq!((j.level, j.progress), (level, unit), "{goal:?}");
                }
            }
            let bonus = u32::from(level == 15);
            assert_eq!(
                self.town().yield_per_plot(),
                harvest + bonus,
                "level {level}"
            );
            let j = &self.town().journey;
            assert_eq!(
                (j.level, j.progress, j.stars),
                (level + 1, 0, stars + goal.stars),
                "{goal:?}"
            );
        }
        Ok(())
    }
}

#[test]
fn twenty_counties_stay_tradable_past_level_1001() -> Result<()> {
    let trade_level = (1_001..1_010)
        .find(|&n| matches!(Goal::at(n).task, Task::Trade { town: 0 }))
        .context("no timber trade in the new county's first district")?;
    let mut p = Player::at(trade_level)?;
    let trades = p.town().journey.trades;
    let imports = [Furniture, Fish, Iron, Syrup, Cloth];
    for region in 0..20 {
        for (town, item) in imports.into_iter().enumerate() {
            let held = p.town().stock[&item];
            p.exchange(region, town)?;
            assert_eq!(p.town().stock[&item], held + 1, "route {region}/{town}");
        }
    }
    let j = &p.town().journey;
    assert_eq!(
        (j.trades, j.level, j.progress),
        (trades + 100, trade_level, 0)
    );

    p.reach(1_051)?;
    p.reopen(0)?;
    let j = &p.town().journey;
    assert_eq!((j.level, j.chapter().index), (1_051, 21));
    Ok(())
}

#[test]
fn central_requires_the_first_fair_and_keeps_earlier_unlocks() -> Result<()> {
    let links: [(u32, &[Good]); 5] = [
        (4, &[Furniture]),
        (10, &[Fish, Chowder]),
        (20, &[Iron, Tools]),
        (30, &[Syrup, Waffles]),
        (40, &[Cloth, Lantern]),
    ];
    let mut p = Player::at(1)?;
    for (town, (level, goods)) in links.into_iter().enumerate() {
        for (at, open) in [(level, false), (level + 1, true)] {
            p.reach(at)?;
            assert_eq!(Partner::at(at, 0, town)?.open, open, "town {town} at {at}");
            for &item in goods {
                assert_eq!(p.town().unlocked(item), open, "{item:?} at {at}");
            }
        }
    }
    p.reach(50)?;
    p.prepare(150, 5, &[(Lantern, 2), (Cake, 1)])?;
    assert_eq!(p.town().fairs, 0);
    p.reject(Complete { level: 50 });
    assert!(Atlas::page(p.town().journey.level, 1).is_err());

    p.reach(51)?;
    p.reopen(0)?;
    let v = p.town();
    assert_eq!((v.fairs, v.complete(), v.yield_per_plot()), (1, true, 3));
    assert!(PRICES.iter().all(|&(g, _)| v.unlocked(g)));
    let page = serde_json::to_value(Atlas::page(v.journey.level, 1)?)?;
    assert_eq!(page["index"], 1);
    assert_eq!(page["towns"][0]["open"], true);
    assert_eq!(page["towns"][1]["open"], false);
    Ok(())
}

#[test]
fn council_seats_and_bonuses_persist_across_counties() -> Result<()> {
    use journey::Steward::{Bea, Otto, Pip};

    let mut p = Player::at(4)?;
    for (level, steward) in [(4, Pip), (50, Bea), (100, Otto)] {
        let appoint = Appoint { steward };
        p.reach(level)?;
        p.reject(appoint);
        p.reach(level + 1)?;
        p.act(appoint)?;
        p.reopen(0)?;
        p.reject(appoint);
        if steward == Pip {
            let coins = p.town().coins;
            p.order()?;
            assert_eq!(p.town().coins, coins + 38); // Carrot order plus Pip's eight.
        }
    }
    let v = p.town();
    let council = v.journey.council;
    assert_eq!((council.pip, council.bea, council.otto), (1, 1, 1));
    let (wheat, flour) = (v.stock[&Wheat], v.stock[&Flour]);
    p.harvest(Some(Crop::Wheat))?;
    assert_eq!(p.town().stock[&Wheat], wheat + 48); // 12 plots, glasshouse and Bea.
    p.craft(Flour)?;
    assert_eq!(p.town().stock[&Flour], flour + 3);
    Ok(())
}

#[test]
fn old_market_needs_both_coins_and_timber() -> Result<()> {
    // After the cottage, these remedies bring coins to exactly 20 or wood to exactly 1.
    let sell_carrots = Sell {
        item: Carrot,
        count: 4,
    };
    for (choice, short, remedy, left) in [
        (0, (4, 3), sell_carrots, (0, 2)),
        (1, (59, 0), Deliver { lane: 0 }, (75, 0)),
    ] {
        let mut p = Player::at(3)?;
        p.act(Roll)?;
        p.act(Ride { choice })?;
        p.act(Build {
            project: Cottage,
            lot: Some(0),
        })?;
        assert_eq!((p.town().coins, p.town().wood), short);
        p.reject(Complete { level: 4 });
        p.act(remedy)?;
        p.act(Complete { level: 4 })?;
        let v = p.town();
        assert_eq!((v.journey.level, (v.coins, v.wood)), (5, left));
    }
    Ok(())
}

#[test]
fn malformed_stale_and_short_cargo_cannot_claim_a_reward() -> Result<()> {
    let mut p = Player::at(6)?;
    p.reject(Complete { level: 6 }); // A workshop job isn't a delivery.
    p.reach(7)?;
    p.reject_commands(&[
        r#"{"type":"complete"}"#,
        r#"{"type":"complete","level":"7"}"#,
        r#"{"type":"complete","level":7,"payout":99}"#,
    ]);
    p.reject(Complete { level: 4 });
    p.reject(Complete { level: 8 });
    p.act(Sell {
        item: Flour,
        count: 1,
    })?;
    p.reject(Complete { level: 7 });
    p.craft(Flour)?;
    let coins = p.town().coins;
    p.act(Complete { level: 7 })?;
    let v = p.town();
    assert_eq!(
        (v.stock[&Furniture], v.stock[&Flour], v.coins),
        (0, 1, coins + 31)
    );
    assert_eq!((v.journey.level, v.journey.stars), (8, 10));
    p.reject(Complete { level: 7 });
    Ok(())
}

#[test]
fn locked_and_invalid_trades_cost_nothing_before_a_premium_exchange() -> Result<()> {
    let mut p = Player::at(4)?;
    assert_eq!(p.town().stock[&Carrot], 4);
    p.reject(Trade {
        region: 0,
        town: 0,
        offer: 0,
    });
    p.reach(5)?;
    p.reject_commands(&[
        r#"{"type":"trade","region":0,"town":0,"offer":0,"amount":99}"#,
        r#"{"type":"trade","region":1,"town":0,"offer":0}"#,
        r#"{"type":"trade","region":0,"town":5,"offer":0}"#,
        r#"{"type":"trade","region":0,"town":0,"offer":2}"#,
    ]);
    let premium = Trade {
        region: 0,
        town: 0,
        offer: 1,
    };
    p.craft(Flour)?;
    p.act(Sell {
        item: Berry,
        count: 3,
    })?;
    p.reject(premium); // Flour is available, but only one berry remains.
    p.harvest(Some(Crop::Berry))?;
    p.act(premium)?;
    let v = p.town();
    assert_eq!(
        (v.stock[&Flour], v.stock[&Berry], v.stock[&Furniture]),
        (1, 17, 3)
    );
    assert_eq!((v.coins, v.wood, v.journey.trades), (79, 6, 1));
    assert_eq!((v.journey.level, v.journey.stars), (6, 7));
    Ok(())
}

#[test]
fn rush_readies_work_but_only_matching_collections_count() -> Result<()> {
    let mut p = Player::at(1)?;
    p.act(Sow { seed: Crop::Wheat })?;
    p.reject(Rush); // Work, but no stars yet.
    p.now += 7;
    p.reach(6)?;
    p.reject(Rush);
    p.act(Make { item: Flour })?;
    p.act(Make { item: Egg })?;
    let mill = Collect {
        station: Station::Mill,
    };
    p.reject(mill);
    p.act(Rush)?;
    p.reject(Rush);
    p.act(Collect {
        station: Station::Coop,
    })?;
    let j = &p.town().journey;
    assert_eq!((j.level, j.progress, j.stars), (6, 0, 6));
    p.act(mill)?;
    let v = p.town();
    assert_eq!(
        (v.journey.level, v.journey.stars, v.stock[&Flour]),
        (7, 7, 2)
    );
    Ok(())
}

#[test]
fn turso_resumes_only_matching_plot_progress() -> Result<()> {
    let mut p = Player::at(9)?;
    let tend = |plot, seed| Tend { plot, seed };
    p.act(tend(0, Crop::Carrot))?;
    p.act(tend(1, Crop::Wheat))?;
    p.now += 7;
    p.act(tend(1, Crop::Carrot))?; // Picking wheat, regardless of the selected seed.
    assert_eq!((p.town().stock[&Wheat], p.town().journey.progress), (2, 0));
    p.act(tend(2, Crop::Carrot))?;
    p.act(tend(3, Crop::Carrot))?;
    p.now += 5;
    p.act(Harvest)?;
    assert_eq!(p.town().journey.progress, 1);

    p.reopen(6)?;
    let j = &p.town().journey;
    assert_eq!((j.level, j.progress, j.stars), (9, 1, 13));
    p.reject(Harvest);
    p.now += 1;
    p.act(tend(2, Crop::Wheat))?;
    assert_eq!(p.town().journey.progress, 2);
    p.act(Harvest)?;
    let j = &p.town().journey;
    assert_eq!((j.level, j.progress, j.stars), (10, 0, 14));
    Ok(())
}

#[test]
fn crew_training_requires_open_lines_stars_and_an_empty_depot() -> Result<()> {
    let mut p = Player::at(8)?;
    let hire = Hire { town: 0 };
    p.reject(hire);
    p.reach(9)?;
    p.reject(Hire { town: 1 });
    p.reject(Hire { town: 5 });
    p.act(hire)?;
    assert_eq!(p.town().journey.stars, 10);
    p.now += 89;
    p.reject(Unload);
    p.now += 1;
    p.reject(hire);
    p.act(Unload)?;
    assert_eq!(p.town().stock[&Furniture], 1);
    p.act(hire)?;
    assert_eq!(p.town().journey.stars, 4);
    p.reject(hire);

    for (level, price) in [(13, 10), (41, 15)] {
        p.reach(level)?;
        p.now += 90;
        p.act(Unload)?;
        let stars = p.town().journey.stars;
        p.act(hire)?;
        assert_eq!(p.town().journey.stars, stars - price);
    }
    p.reject(hire);
    for (trips, units) in [(1, 4), (11, 44), (12, 48), (13, 48)] {
        let held = p.town().stock[&Furniture];
        p.now += trips * 90;
        p.act(Unload)?;
        assert_eq!(p.town().stock[&Furniture], held + units, "{trips} trips");
    }
    Ok(())
}

#[test]
fn offline_freight_is_capped_once_without_trade_credit() -> Result<()> {
    let mut p = Player::at(19)?;
    p.exchange(0, 0)?;
    p.exchange(0, 1)?;
    let j = &p.town().journey;
    assert_eq!((j.level, j.progress), (19, 1));
    let trades = j.trades;
    p.act(Hire { town: 0 })?;
    p.act(Hire { town: 1 })?;
    p.now += 30;
    p.act(Hire { town: 1 })?;

    let cargo = |v: &Village| (v.stock[&Furniture], v.stock[&Fish], v.coins);
    let (tables, fish, coins) = cargo(p.town());
    p.reopen(86_400 + 59)?;
    p.act(Unload)?;
    assert_eq!(cargo(p.town()), (tables + 12, fish + 24, coins + 144));
    p.reopen(0)?;
    p.reject(Unload);
    p.now += 1; // Both crews retain the 89 seconds of their partial trip.
    p.act(Unload)?;
    assert_eq!(cargo(p.town()), (tables + 13, fish + 26, coins + 156));
    let j = &p.town().journey;
    assert_eq!((j.level, j.progress, j.trades), (19, 1, trades));
    p.exchange(0, 1)?;
    let j = &p.town().journey;
    assert_eq!((j.level, j.progress, j.trades), (20, 0, trades + 1));
    Ok(())
}

#[test]
fn v1_ride_and_batch_continue_once_after_migration() -> Result<()> {
    let now = 1_700_000_000;
    let game = Game::open(
        include_bytes!("../tests/fixtures/cloverline-v1.db"),
        now,
        1,
        false,
    )?;
    let mut p = Player { game, now };
    let v = p.town();
    assert_eq!(
        (v.journey.level, v.journey.stars, v.journey.progress),
        (3, 2, 0)
    );
    assert_eq!((v.coins, v.wood, v.tickets), (88, 3, 1));
    assert_eq!(
        (v.harvests, v.deliveries, v.rail.rolls),
        (7, 2, Some([5, 6]))
    );
    assert_eq!((v.muted, v.reduced), (true, true));
    assert!(PRICES[8..].iter().all(|&(item, _)| v.stock[&item] == 0));

    p.act(Ride { choice: 1 })?;
    p.act(Complete { level: 4 })?;
    p.game
        .apply(r#"{"type":"trade","region":0,"town":0,"offer":0}"#, now)?;
    p.now += 10;
    p.act(Collect {
        station: Station::Mill,
    })?;
    p.reopen(8)?;
    let v = p.town();
    assert_eq!(
        (v.journey.level, v.journey.stars, v.journey.trades),
        (7, 8, 1)
    );
    assert_eq!((v.coins, v.wood, v.tickets), (131, 3, 1));
    assert_eq!(
        (v.stock[&Carrot], v.stock[&Furniture], v.stock[&Flour]),
        (0, 1, 2)
    );
    p.act(Harvest)?;
    assert_eq!(p.town().stock[&Berry], 20);
    p.game.apply(r#"{"type":"complete","level":7}"#, p.now)?;
    assert_eq!((p.town().journey.level, p.town().coins), (8, 162));
    Ok(())
}
