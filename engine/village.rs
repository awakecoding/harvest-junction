use std::collections::BTreeMap;

use anyhow::{Context, Result, ensure};
use serde::{Deserialize, Serialize};

use crate::{
    goods::{self, Batch, Bundle, Crop, Good, Good::*, PRICES, Plant, Station, Stock},
    journey::{Goal, Journey, PARCEL_BONUS, Steward, Task},
    rail::{ALBUM_COINS, LAP_COINS, LAP_WOOD, Rail},
    trade::{self, EXPORTS, Partner},
};

#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "lowercase")]
pub(crate) enum Building {
    Cottage,
    Bakery,
    Dairy,
}

#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "lowercase")]
pub(crate) enum Project {
    Cottage,
    Bakery,
    Dairy,
    Fields,
    Fair,
}

#[derive(Debug, Clone, Copy, Serialize)]
pub(crate) struct Plan {
    pub(crate) project: Project,
    pub(crate) coins: u32,
    pub(crate) wood: u32,
    pub(crate) needs: Bundle,
    pub(crate) owned: bool,
}

#[derive(Debug, Clone, Copy, Serialize)]
pub(crate) struct Order {
    pub(crate) name: &'static str,
    pub(crate) needs: Bundle,
    pub(crate) coins: u32,
    pub(crate) wood: u32,
    pub(crate) tickets: u32,
}

const fn order(name: &'static str, needs: Bundle, coins: u32, wood: u32, tickets: u32) -> Order {
    Order {
        name,
        needs,
        coins,
        wood,
        tickets,
    }
}

// Each customer has their own rotation. The first will always accept field crops.
const ORDERS: [&[Order]; 3] = [
    &[
        order("Pip", &[(Wheat, 4)], 24, 1, 1),
        order("Pip", &[(Carrot, 4)], 30, 1, 1),
        order("Pip", &[(Wheat, 2), (Berry, 2)], 32, 1, 1),
        order("Pip", &[(Wheat, 6), (Carrot, 2)], 44, 1, 1),
        order("Pip", &[(Berry, 4)], 36, 1, 1),
    ],
    &[
        order("Bea", &[(Carrot, 2), (Berry, 2)], 34, 1, 1),
        order("Bea", &[(Egg, 2), (Wheat, 2)], 42, 2, 1),
        order("Bea", &[(Milk, 2), (Berry, 2)], 65, 2, 2),
        order("Bea", &[(Flour, 2), (Carrot, 2)], 48, 2, 1),
        order("Bea", &[(Bread, 2), (Berry, 2)], 75, 2, 2),
    ],
    &[
        order("Otto", &[(Egg, 2), (Flour, 1)], 50, 2, 2),
        order("Otto", &[(Bread, 2)], 67, 2, 2),
        order("Otto", &[(Milk, 1), (Egg, 2)], 54, 2, 2),
        order("Otto", &[(Flour, 2), (Berry, 4)], 61, 2, 2),
        order("Otto", &[(Cake, 1)], 88, 3, 2),
        order("Otto", &[(Egg, 2), (Carrot, 4)], 54, 2, 2),
    ],
];

const INITIAL_PLOTS: usize = 9;
const EXPANDED_PLOTS: usize = 12;
pub(crate) const YIELD: u32 = 2;
pub(crate) const COTTAGE_BONUS: u32 = 6;
const FAIR_MENU: [Bundle; 3] = [
    &[(Bread, 2), (Cake, 1)],
    &[(Milk, 4), (Bread, 4), (Berry, 6)],
    &[(Cake, 2), (Egg, 4), (Carrot, 6)],
];

#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize)]
pub(crate) struct Village {
    version: u8,
    pub(crate) coins: u32,
    pub(crate) wood: u32,
    pub(crate) tickets: u32,
    pub(crate) stock: Stock,
    pub(crate) plots: Vec<Option<Plant>>,
    pub(crate) batches: BTreeMap<Station, Batch>,
    pub(crate) lots: [Option<Building>; 3],
    pub(crate) fairs: u32,
    pub(crate) harvests: u32,
    pub(crate) deliveries: u32,
    order_indices: [usize; 3],
    pub(crate) rail: Rail,
    pub(crate) muted: bool,
    pub(crate) reduced: bool,
    pub(crate) journey: Journey,
}

#[derive(Debug, Clone, Copy, Deserialize)]
#[serde(tag = "type", rename_all = "lowercase", deny_unknown_fields)]
pub(crate) enum Action {
    Tend {
        plot: usize,
        seed: Crop,
    },
    Harvest,
    Sow {
        seed: Crop,
    },
    Make {
        item: Good,
    },
    Collect {
        station: Station,
    },
    Sell {
        item: Good,
        count: u32,
    },
    Deliver {
        lane: usize,
    },
    Roll,
    Ride {
        choice: usize,
    },
    Build {
        project: Project,
        lot: Option<usize>,
    },
    Move {
        from: usize,
        to: usize,
    },
    Complete {
        level: u32,
    },
    Trade {
        region: u32,
        town: usize,
        offer: usize,
    },
    Hire {
        town: usize,
    },
    Unload,
    Rush,
    Appoint {
        steward: Steward,
    },
    Sound,
    Motion,
}

impl Village {
    pub(crate) fn new(now: u32, seed: u32, reduced: bool) -> Self {
        use Crop::{Berry, Carrot, Wheat};
        let field = [
            Some(Carrot),
            Some(Wheat),
            Some(Wheat),
            Some(Wheat),
            None,
            Some(Berry),
            Some(Berry),
            Some(Carrot),
            None,
        ];
        Self {
            version: 2,
            coins: 30,
            wood: 1,
            tickets: 0,
            stock: PRICES.iter().map(|&(item, _)| (item, 0)).collect(),
            plots: field
                .into_iter()
                .map(|c| c.map(|crop| Plant::ripe(crop, now)))
                .collect(),
            batches: BTreeMap::new(),
            lots: [None; 3],
            fairs: 0,
            harvests: 0,
            deliveries: 0,
            order_indices: [0; 3],
            rail: Rail::new(seed),
            muted: false,
            reduced,
            journey: Journey::default(),
        }
    }

    pub(crate) fn restore(text: &str) -> Result<Self> {
        let mut saved: serde_json::Value = serde_json::from_str(text)?;
        let legacy = saved["version"] == 1;
        if legacy {
            saved["journey"] = serde_json::to_value(Journey::default())?;
        }
        let mut village: Self = serde_json::from_value(saved)?;
        if legacy {
            // Credit the three introductory jobs without replaying or changing an
            // existing town's crops, buildings, balances or pending die choice.
            village.version = 2;
            for &(item, _) in &PRICES[8..] {
                village.stock.entry(item).or_default();
            }
            let j = &mut village.journey;
            j.level = if village.rail.trips > 0 {
                4
            } else if village.deliveries > 0 {
                3
            } else if village.harvests >= 2 {
                2
            } else {
                1
            };
            j.stars = j.level - 1;
            if j.level == 1 {
                j.progress = village.harvests;
            }
        }
        Ok(village)
    }

    pub(crate) fn validate(&self) -> Result<()> {
        ensure!(self.version == 2, "Unsupported town version");
        self.journey.validate()?;
        ensure!(self.rail.valid(), "Invalid railway save");
        ensure!(
            PRICES.iter().all(|(item, _)| self.stock.contains_key(item)),
            "Incomplete stock"
        );
        ensure!(
            matches!(self.plots.len(), INITIAL_PLOTS | EXPANDED_PLOTS),
            "Invalid fields"
        );
        for plant in self.plots.iter().flatten() {
            ensure!(
                plant.ready >= plant.planted && plant.ready - plant.planted <= plant.crop.seconds(),
                "Invalid growing time"
            );
        }
        for (i, lot) in self.lots.iter().enumerate() {
            ensure!(
                lot.is_none() || !self.lots[..i].contains(lot),
                "Duplicate building"
            );
        }
        for (station, batch) in &self.batches {
            ensure!(
                self.unlocked(batch.item)
                    && goods::recipe(batch.item).is_some_and(|r| r.station == *station),
                "Invalid workshop"
            );
        }
        for (lane, index) in self.order_indices.iter().enumerate() {
            ensure!(
                ORDERS[lane]
                    .get(*index)
                    .is_some_and(|o| self.can_request(o)),
                "Invalid order"
            );
        }
        ensure!(
            self.fairs == 0 || (self.complete() && self.rail.laps > 0),
            "Invalid fairground"
        );
        Ok(())
    }

    pub(crate) fn owns(&self, building: Building) -> bool {
        self.lots.contains(&Some(building))
    }

    pub(crate) fn complete(&self) -> bool {
        self.plots.len() == EXPANDED_PLOTS && self.lots.iter().all(Option::is_some)
    }

    pub(crate) fn unlocked(&self, good: Good) -> bool {
        match good {
            Milk => self.owns(Building::Dairy),
            Bread => self.owns(Building::Bakery),
            Cake => self.owns(Building::Dairy) && self.owns(Building::Bakery),
            _ => trade::unlocked(self.journey.level, good),
        }
    }

    fn can_request(&self, order: &Order) -> bool {
        order.needs.iter().all(|&(good, _)| self.unlocked(good))
    }

    pub(crate) fn orders(&self) -> [Order; 3] {
        std::array::from_fn(|i| {
            let mut order = ORDERS[i][self.order_indices[i]];
            if self.owns(Building::Cottage) {
                order.coins += COTTAGE_BONUS;
            }
            order.coins += self.journey.council.pip * PARCEL_BONUS;
            order
        })
    }

    pub(crate) fn plans(&self) -> [Plan; 5] {
        use Project::{Bakery, Cottage, Dairy, Fair, Fields};
        let menu = FAIR_MENU[self.fairs as usize % FAIR_MENU.len()];
        [
            Plan {
                project: Cottage,
                coins: 50,
                wood: 2,
                needs: &[],
                owned: self.owns(Building::Cottage),
            },
            Plan {
                project: Bakery,
                coins: 85,
                wood: 3,
                needs: &[],
                owned: self.owns(Building::Bakery),
            },
            Plan {
                project: Dairy,
                coins: 105,
                wood: 4,
                needs: &[],
                owned: self.owns(Building::Dairy),
            },
            Plan {
                project: Fields,
                coins: 70,
                wood: 3,
                needs: &[],
                owned: self.plots.len() == EXPANDED_PLOTS,
            },
            Plan {
                project: Fair,
                coins: 160,
                wood: 5,
                needs: menu,
                owned: false,
            },
        ]
    }

    pub(crate) fn yield_per_plot(&self) -> u32 {
        YIELD + u32::from(self.journey.level > 15) + self.journey.council.bea
    }

    fn harvest(&mut self, plot: usize, crop: Crop) {
        self.plots[plot] = None;
        self.harvests = self.harvests.saturating_add(1);
        let amount = self.yield_per_plot();
        let count = self.stock.entry(crop.good()).or_default();
        *count = count.saturating_add(amount);
    }

    fn finish_work(&mut self, now: u32) {
        for plant in self.plots.iter_mut().flatten() {
            plant.ready = now.clamp(plant.planted, plant.ready);
        }
        for batch in self.batches.values_mut() {
            batch.ready = now;
        }
    }

    fn ship(&mut self, region: u32, town: usize, offer: usize) -> Result<()> {
        let partner = Partner::at(self.journey.level, region, town)?;
        ensure!(partner.open, "Restore the route to {} first", partner.name);
        let offer = partner.offers.get(offer).context("Unknown exchange")?;
        goods::take(&mut self.stock, &offer.needs)?;
        let imported = self.stock.entry(partner.trade).or_default();
        *imported = imported.saturating_add(offer.amount);
        self.coins = self.coins.saturating_add(offer.coins);
        self.wood = self.wood.saturating_add(offer.wood);
        self.journey.trades = self.journey.trades.saturating_add(1);
        Ok(())
    }

    fn complete_contract(&mut self, goal: &Goal, level: u32) -> Result<()> {
        ensure!(
            goal.number == level && matches!(goal.task, Task::Restore | Task::Cargo),
            "Check your current contract"
        );
        ensure!(level != 50 || self.fairs > 0, "Host the Clover Fair first");
        ensure!(
            self.coins >= goal.coins && self.wood >= goal.wood,
            "Earn more coins and timber first"
        );
        goods::take(&mut self.stock, &goal.needs)?;
        self.coins -= goal.coins;
        self.wood -= goal.wood;
        Ok(())
    }

    fn unload(&mut self, now: u32) -> Result<()> {
        let mut cargo = 0;
        for (crew, item) in self.journey.crews.iter_mut().zip(EXPORTS) {
            if let Some(crew) = crew {
                cargo += crew.unload(now, &mut self.stock, item);
            }
        }
        ensure!(cargo > 0, "No freight has arrived yet");
        self.coins = self.coins.saturating_add(cargo * trade::FREIGHT_COINS);
        Ok(())
    }

    fn build(&mut self, project: Project, lot: Option<usize>) -> Result<()> {
        use Project::{Bakery, Cottage, Dairy, Fair, Fields};
        let plan = self
            .plans()
            .into_iter()
            .find(|p| p.project == project)
            .context("Unknown project")?;
        ensure!(!plan.owned, "Already built");
        ensure!(
            self.coins >= plan.coins && self.wood >= plan.wood,
            "Fill more orders for coins and timber"
        );
        match project {
            Fair => {
                ensure!(
                    lot.is_none() && self.complete(),
                    "Finish the four village projects first"
                );
                ensure!(self.rail.laps > 0, "Finish one lap of the railway");
                goods::take(&mut self.stock, plan.needs)?;
                self.fairs = self.fairs.saturating_add(1);
                self.tickets = self.tickets.saturating_add(3);
            }
            Fields => {
                ensure!(lot.is_none(), "The field extension has a fixed site");
                self.plots.resize(EXPANDED_PLOTS, None);
            }
            Cottage | Dairy | Bakery => {
                let site = lot
                    .and_then(|i| self.lots.get_mut(i))
                    .context("Choose a town lot")?;
                ensure!(site.is_none(), "That lot is occupied");
                *site = Some(match project {
                    Dairy => Building::Dairy,
                    Bakery => Building::Bakery,
                    _ => Building::Cottage,
                });
            }
        }
        self.coins -= plan.coins;
        self.wood -= plan.wood;
        Ok(())
    }

    pub(crate) fn act(&mut self, action: Action, now: u32) -> Result<()> {
        let goal = Goal::at(self.journey.level);
        let credit = goal.credit(self, action, now);
        match action {
            Action::Tend { plot, seed } => {
                let slot = self.plots.get_mut(plot).context("That field is not open")?;
                match slot {
                    None => *slot = Some(Plant::new(seed, now)),
                    Some(plant) if plant.ready <= now => {
                        let crop = plant.crop;
                        self.harvest(plot, crop);
                    }
                    Some(plant) => {
                        ensure!(!plant.watered, "Already watered");
                        ensure!(now >= plant.planted, "Check your device clock");
                        plant.watered = true;
                        plant.ready = now + (plant.ready - now) / 2;
                    }
                }
            }
            Action::Harvest => {
                let mut picked = false;
                for i in 0..self.plots.len() {
                    if let Some(p) = self.plots[i].filter(|p| p.ready <= now) {
                        self.harvest(i, p.crop);
                        picked = true;
                    }
                }
                ensure!(picked, "No ripe crops yet");
            }
            Action::Sow { seed } => {
                let mut sown = false;
                for plot in &mut self.plots {
                    if plot.is_none() {
                        *plot = Some(Plant::new(seed, now));
                        sown = true;
                    }
                }
                ensure!(sown, "Harvest a crop to free up a plot");
            }
            Action::Make { item } => {
                let recipe = goods::recipe(item).context("Grow this crop on the farm")?;
                ensure!(self.unlocked(item), "Build the required workshop first");
                ensure!(
                    !self.batches.contains_key(&recipe.station),
                    "Collect the current batch first"
                );
                goods::take(&mut self.stock, recipe.needs)?;
                self.batches.insert(
                    recipe.station,
                    Batch {
                        item,
                        ready: now.saturating_add(recipe.seconds),
                    },
                );
            }
            Action::Collect { station } => {
                let batch = self
                    .batches
                    .get(&station)
                    .context("Nothing in production")?;
                ensure!(batch.ready <= now, "This batch is still cooking");
                let recipe = goods::recipe(batch.item).context("Unknown recipe")?;
                let count = self.stock.entry(batch.item).or_default();
                *count = count.saturating_add(recipe.amount + self.journey.council.otto);
                self.batches.remove(&station);
            }
            Action::Sell { item, count } => {
                let price = PRICES
                    .iter()
                    .find(|(g, _)| *g == item)
                    .context("No sale price")?
                    .1;
                let held = self.stock.entry(item).or_default();
                ensure!(count > 0 && count <= *held, "Not enough stock to sell");
                *held -= count;
                self.coins = self.coins.saturating_add(count.saturating_mul(price));
            }
            Action::Deliver { lane } => {
                let order = *self.orders().get(lane).context("Unknown order")?;
                goods::take(&mut self.stock, order.needs)?;
                self.coins = self.coins.saturating_add(order.coins);
                self.tickets = self.tickets.saturating_add(order.tickets);
                self.wood = self.wood.saturating_add(order.wood);
                self.deliveries = self.deliveries.saturating_add(1);
                let deck = ORDERS[lane];
                let mut next = (self.order_indices[lane] + 1) % deck.len();
                while !self.can_request(&deck[next]) {
                    next = (next + 1) % deck.len();
                }
                self.order_indices[lane] = next;
            }
            Action::Roll => {
                ensure!(self.tickets > 0, "Fill an order to earn a ticket");
                self.rail.roll()?;
                self.tickets -= 1;
            }
            Action::Ride { choice } => {
                let arrival = self.rail.travel(choice)?;
                let stop = arrival.stop;
                self.coins = self.coins.saturating_add(stop.coins);
                self.wood = self.wood.saturating_add(stop.wood);
                for &(item, amount) in stop.goods {
                    let count = self.stock.entry(item).or_default();
                    *count = count.saturating_add(amount);
                }
                if stop.instant {
                    self.finish_work(now);
                }
                if arrival.lap {
                    self.coins = self.coins.saturating_add(LAP_COINS);
                    self.wood = self.wood.saturating_add(LAP_WOOD);
                }
                if arrival.album {
                    self.coins = self.coins.saturating_add(ALBUM_COINS);
                }
            }
            Action::Build { project, lot } => self.build(project, lot)?,
            Action::Move { from, to } => {
                ensure!(
                    self.lots.get(from).is_some_and(Option::is_some)
                        && to < self.lots.len()
                        && from != to,
                    "Choose another town lot"
                );
                self.lots.swap(from, to);
            }
            Action::Complete { level } => self.complete_contract(&goal, level)?,
            Action::Trade {
                region,
                town,
                offer,
            } => self.ship(region, town, offer)?,
            Action::Hire { town } => self.journey.hire(town, now)?,
            Action::Appoint { steward } => self.journey.appoint(steward)?,
            Action::Unload => self.unload(now)?,
            Action::Rush => {
                ensure!(self.journey.stars > 0, "Complete a level to earn a star");
                ensure!(
                    self.plots
                        .iter()
                        .flatten()
                        .any(|p| p.planted <= now && p.ready > now)
                        || self.batches.values().any(|b| b.ready > now),
                    "No work needs speeding up"
                );
                self.journey.stars -= 1;
                self.finish_work(now);
            }
            Action::Sound => self.muted = !self.muted,
            Action::Motion => self.reduced = !self.reduced,
        }
        self.coins = self
            .coins
            .saturating_add(self.journey.advance(&goal, credit));
        Ok(())
    }
}
