use anyhow::{Result, ensure};
use serde::{Deserialize, Serialize};

use crate::{
    goods::{Crop, Good, Good::*},
    trade::{self, CREW_COSTS, CREW_UNLOCK, Crew, EXPORTS, county, county_name, mix, town_name},
    village::{Action, Village},
};

#[derive(Debug, Clone, Copy, PartialEq, Eq, Deserialize)]
#[serde(rename_all = "lowercase")]
pub(crate) enum Steward {
    Pip,
    Bea,
    Otto,
}

#[derive(Debug, Clone, Copy, Default, PartialEq, Eq, Serialize, Deserialize)]
pub(crate) struct Council {
    pub(crate) pip: u32,
    pub(crate) bea: u32,
    pub(crate) otto: u32,
}

pub(crate) const PARCEL_BONUS: u32 = 8;

#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize)]
pub(crate) struct Journey {
    pub(crate) level: u32,
    pub(crate) progress: u32,
    pub(crate) stars: u32,
    pub(crate) trades: u32,
    pub(crate) crews: [Option<Crew>; 5],
    pub(crate) council: Council,
}

impl Default for Journey {
    fn default() -> Self {
        Self {
            level: 1,
            progress: 0,
            stars: 0,
            trades: 0,
            crews: [None; 5],
            council: Council::default(),
        }
    }
}

#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize)]
#[serde(tag = "kind", rename_all = "lowercase")]
pub(crate) enum Task {
    Harvest { crop: Option<Crop> },
    Orders,
    Ride,
    Craft { item: Good },
    Trade { town: usize },
    Cargo,
    Restore,
}

#[derive(Debug, Serialize)]
pub(crate) struct Goal {
    pub(crate) number: u32,
    pub(crate) title: String,
    #[serde(flatten)]
    pub(crate) task: Task,
    pub(crate) target: u32,
    pub(crate) needs: Vec<(Good, u32)>,
    pub(crate) coins: u32,
    pub(crate) wood: u32,
    pub(crate) stars: u32,
    pub(crate) payout: u32,
    pub(crate) story: String,
}

#[derive(Debug, Serialize)]
pub(crate) struct Chapter {
    pub(crate) index: u32,
    county: String,
    pub(crate) goal: Goal,
    road: Vec<Goal>,
    seats: u32,
}

impl Journey {
    pub(crate) fn chapter(&self) -> Chapter {
        let first = (self.level - 1) / 10 * 10 + 1;
        let index = county(self.level);
        Chapter {
            index,
            county: county_name(index),
            goal: Goal::at(self.level),
            road: (first..=first.saturating_add(9)).map(Goal::at).collect(),
            seats: self
                .seats()
                .expect("validated council must fit the unlocked counties"),
        }
    }

    fn seats(&self) -> Result<u32> {
        let granted = county(self.level) + u32::from(self.level > 4);
        let Council { pip, bea, otto } = self.council;
        granted
            .checked_sub(pip)
            .and_then(|n| n.checked_sub(bea))
            .and_then(|n| n.checked_sub(otto))
            .ok_or_else(|| anyhow::anyhow!("Too many council appointments"))
    }

    pub(crate) fn appoint(&mut self, steward: Steward) -> Result<()> {
        ensure!(
            self.seats()? > 0,
            "Open another county to earn a council seat"
        );
        match steward {
            Steward::Pip => self.council.pip += 1,
            Steward::Bea => self.council.bea += 1,
            Steward::Otto => self.council.otto += 1,
        }
        Ok(())
    }

    pub(crate) fn validate(&self) -> Result<()> {
        ensure!(self.level != 0, "Invalid journey level");
        self.seats()?;
        ensure!(
            self.progress < Goal::at(self.level).target,
            "Invalid contract progress"
        );
        for (i, crew) in self.crews.iter().enumerate() {
            if let Some(crew) = crew {
                ensure!(
                    self.level > CREW_UNLOCK
                        && self.level > trade::opens_after(0, i)
                        && (1..=CREW_COSTS.len()).contains(&(crew.rank as usize)),
                    "Invalid freight crew"
                );
            }
        }
        Ok(())
    }

    pub(crate) fn hire(&mut self, town: usize, now: u32) -> Result<()> {
        ensure!(self.level > CREW_UNLOCK, "Repair the freight shed first");
        let slot = self
            .crews
            .get_mut(town)
            .ok_or_else(|| anyhow::anyhow!("Unknown freight line"))?;
        ensure!(
            self.level > trade::opens_after(0, town),
            "Restore this trade link first"
        );
        let crew = slot.unwrap_or(Crew {
            rank: 0,
            since: now,
        });
        ensure!(
            crew.ready(now) == 0,
            "Unload the waiting freight before upgrading"
        );
        let Some(&price) = CREW_COSTS.get(crew.rank as usize) else {
            anyhow::bail!("This crew is fully trained");
        };
        ensure!(self.stars >= price, "Finish more levels for stars");
        self.stars -= price;
        *slot = Some(Crew {
            rank: crew.rank + 1,
            ..crew
        });
        Ok(())
    }

    pub(crate) fn advance(&mut self, goal: &Goal, units: u32) -> u32 {
        self.progress += units;
        if self.progress < goal.target {
            return 0;
        }
        self.level = self.level.saturating_add(1);
        self.progress = 0;
        self.stars = self.stars.saturating_add(goal.stars);
        goal.payout
    }
}

impl Goal {
    pub(crate) fn at(number: u32) -> Self {
        use Task::*;
        let region = county(number);
        let job = |task, target, title: &str, story: &str| Self {
            number,
            title: title.into(),
            task,
            target,
            needs: vec![],
            coins: 0,
            wood: 0,
            stars: 1,
            payout: 0,
            story: story.into(),
        };
        let delivery = |title: &str, needs, story: &str| Self {
            needs,
            payout: 24 + number.min(60),
            stars: 2,
            ..job(Cargo, 1, title, story)
        };
        let restore = |title: &str, coins, wood, needs, story: &str| Self {
            coins,
            wood,
            needs,
            stars: 3,
            ..job(Restore, 1, title, story)
        };
        let exchange = |town, count| {
            job(
                Trade { town },
                count,
                &format!("Trade with {}", town_name(region, town)),
                "Choose a crop shipment or a bigger premium deal on the map.",
            )
        };
        let gather = |crop, count| {
            job(
                Harvest { crop: Some(crop) },
                count,
                "Orchard rounds",
                "Pick these plots yourself or use Pick all. You can water each plot once.",
            )
        };
        let craft = |item, count| {
            job(
                Craft { item },
                count,
                "Made in Harvest Junction",
                "Start a batch at the workshop and collect it when it’s ready.",
            )
        };
        let ride = |count| {
            job(
                Ride,
                count,
                "All aboard",
                "Send orders for tickets. Roll and ride to either stop.",
            )
        };
        let orders = |count| {
            job(
                Orders,
                count,
                "The morning mail",
                "Fulfil resident orders. Pip always accepts farm crops.",
            )
        };
        match number {
            1 => job(
                Harvest { crop: None },
                2,
                "Welcome to Harvest Junction",
                "Help Pip load the first train. Pick two ripe plots or tap Pick all.",
            ),
            2 => orders(1),
            3 => ride(1),
            4 => restore(
                "Old Market",
                20,
                1,
                vec![],
                "Raise the awnings, open trade with Timber Hollow and earn your first council seat.",
            ),
            5 => exchange(0, 1),
            6 => craft(Flour, 1),
            7 => delivery(
                "A table for two",
                vec![(Furniture, 1), (Flour, 2)],
                "Send a table and fresh flour to Bea’s breakfast club.",
            ),
            8 => restore(
                "Freight shed",
                30,
                1,
                vec![],
                "Reopen the siding. Hire freight crews with stars for regular imports, even while away.",
            ),
            9 => gather(Crop::Carrot, 3),
            10 => restore(
                "Marigold crossing",
                40,
                2,
                vec![(Furniture, 2)],
                "Repair the old crossing. Reach Port Marigold for fresh fish and open the market kitchen.",
            ),
            11 => exchange(1, 1),
            12 => craft(Chowder, 1),
            13 => orders(2),
            14 => delivery(
                "A dockside lunch",
                vec![(Chowder, 2), (Berry, 4)],
                "Supply the dockworkers before they start on the new glasshouse.",
            ),
            15 => restore(
                "Glasshouse",
                65,
                3,
                vec![(Furniture, 2), (Wheat, 4)],
                "Grow one extra crop on every plot. This stacks with Bea’s council bonus.",
            ),
            16 => gather(Crop::Wheat, 4),
            17 => ride(2),
            18 => craft(Egg, 1),
            19 => exchange(1, 2),
            20 => restore(
                "Silverpeak lift",
                80,
                4,
                vec![(Chowder, 2), (Furniture, 2)],
                "Restart the ore lift. Trade for iron and make tools at the new forge.",
            ),
            30 => restore(
                "Maple sugar house",
                105,
                4,
                vec![(Tools, 2), (Bread, 2)],
                "Connect Maple Falls. Import syrup and cook waffles at the kitchen.",
            ),
            40 => restore(
                "Union textile hall",
                125,
                5,
                vec![(Waffles, 2), (Milk, 2)],
                "Open the Grand Union line. Trade for cloth and make lanterns at the forge.",
            ),
            50 => restore(
                "Harvest Junction Station",
                150,
                5,
                vec![(Lantern, 2), (Cake, 1)],
                "Host the Clover Fair, light the station tower and open your second county. Everything you built stays.",
            ),
            n if n.is_multiple_of(10) => {
                let town = (n % trade::COUNTY_SIZE / 10) as usize;
                let destination = town_name(county(n + 1), town);
                let (work, need) = [
                    ("Great terminus", Lantern),
                    ("Breakwater", Furniture),
                    ("Mountain tram", Chowder),
                    ("Sap pipeline", Tools),
                    ("Textile arcade", Waffles),
                ][town];
                let bonus = [Cake, Bread, Milk, Flour, Egg][mix(n) as usize % 5];
                restore(
                    work,
                    110 + mix(n) % 61,
                    4 + mix(n + 1) % 3,
                    vec![(need, 2), (bonus, 2 + n / 10 % 2)],
                    &format!(
                        "Restore the line to {destination}. Its exchange joins your map permanently."
                    ),
                )
            }
            _ => {
                // A shuffled nine-job deck per district ensures no long streaks of one
                // activity. Quantities plateau, but recipes, routes and combinations change.
                let roll = mix(number);
                let mut deck = [0, 1, 2, 3, 4, 5, 6, 7, 8];
                for i in (1..deck.len()).rev() {
                    let j = mix(number / 10 + i as u32 * 977) as usize % (i + 1);
                    deck.swap(i, j);
                }
                let crops = [Crop::Wheat, Crop::Carrot, Crop::Berry];
                let crop = crops[roll as usize % crops.len()];
                let open = ((number - 1) % trade::COUNTY_SIZE / 10 + 1) as usize;
                let town = roll as usize % open;
                let regional = [Chowder, Tools, Waffles, Lantern];
                let processed =
                    regional[(roll / 11) as usize % ((number - 1) / 10).min(4) as usize];
                let local = [Flour, Egg, Bread, Milk, Cake][(roll / 17) as usize % 5];
                let amount = 1 + (roll / 31) % 2;
                let partner = town_name(county(number), town);
                match deck[(number % 10 - 1) as usize] {
                    0 => gather(crop, 3 + roll % 6),
                    1 => orders(1 + roll % 3),
                    2 => ride(amount),
                    3 => craft(local, amount),
                    4 => exchange(town, amount),
                    5 => craft(processed, amount),
                    6 => delivery(
                        "Market day",
                        vec![(EXPORTS[town], 1 + amount), (crop.good(), 4 + roll % 4)],
                        &format!("Send a mixed market crate to the families of {partner}."),
                    ),
                    7 => delivery(
                        "The travelling inn",
                        vec![(local, amount), (processed, 2)],
                        &format!("Stock the overnight express bound for {partner}."),
                    ),
                    _ => delivery(
                        "Founders’ commission",
                        vec![(processed, 1), (EXPORTS[town], amount), (crop.good(), 4)],
                        &format!(
                            "Supply the artisans of {partner} with goods from across your network."
                        ),
                    ),
                }
            }
        }
    }

    // Measure before mutation (the crop/batch no longer exists afterwards).
    // Village::act applies this credit only after the action succeeds.
    pub(crate) fn credit(&self, v: &Village, action: Action, now: u32) -> u32 {
        match (self.task, action) {
            (Task::Harvest { crop }, Action::Harvest | Action::Tend { .. }) => {
                let picked = v
                    .plots
                    .iter()
                    .enumerate()
                    .filter(|(i, p)| {
                        (!matches!(action, Action::Tend { plot, .. } if plot != *i))
                            && p.is_some_and(|p| p.ready <= now && crop.is_none_or(|c| c == p.crop))
                    })
                    .count();
                picked as u32
            }
            (Task::Orders, Action::Deliver { .. }) | (Task::Ride, Action::Ride { .. }) => 1,
            (Task::Craft { item }, Action::Collect { station }) => u32::from(
                v.batches
                    .get(&station)
                    .is_some_and(|batch| batch.item == item),
            ),
            (
                Task::Trade { town },
                Action::Trade {
                    region, town: dest, ..
                },
            ) => u32::from(town == dest && region == county(self.number)),
            (Task::Cargo | Task::Restore, Action::Complete { .. }) => 1,
            _ => 0,
        }
    }
}
