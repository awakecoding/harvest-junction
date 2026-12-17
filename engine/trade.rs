use anyhow::{Result, ensure};
use serde::{Deserialize, Serialize};

use crate::goods::{Good, Good::*, Stock};

pub(crate) const EXPORTS: [Good; 5] = [Furniture, Fish, Iron, Syrup, Cloth];
pub(crate) const COUNTY_SIZE: u32 = 50;
pub(crate) const FREIGHT_SECONDS: u32 = 90;
pub(crate) const FREIGHT_CAP: u32 = 12;
pub(crate) const FREIGHT_COINS: u32 = 4;
pub(crate) const CREW_COSTS: [u32; 4] = [3, 6, 10, 15];
pub(crate) const CREW_UNLOCK: u32 = 8;
const HOMETOWNS: [&str; 5] = [
    "Timber Hollow",
    "Port Marigold",
    "Silverpeak",
    "Maple Falls",
    "Grand Union",
];
const WORKS: [&str; 5] = [
    "Sawmill",
    "Fishing quay",
    "Ore lift",
    "Sugar house",
    "Weaving hall",
];

pub(crate) fn county(level: u32) -> u32 {
    level.saturating_sub(1) / COUNTY_SIZE
}

// Only the first railhead needs Harvest Junction's market. Each later county opens
// with a working timber town; the next four towns need their own restoration.
pub(crate) fn opens_after(region: u32, town: usize) -> u32 {
    if region == 0 && town == 0 {
        return 4;
    }
    region
        .saturating_mul(COUNTY_SIZE)
        .saturating_add((town as u32) * 10)
}

pub(crate) fn unlocked(level: u32, item: Good) -> bool {
    match item {
        Furniture => level > 4,
        Fish | Chowder => level > 10,
        Iron | Tools => level > 20,
        Syrup | Waffles => level > 30,
        Cloth | Lantern => level > 40,
        _ => true,
    }
}

/// A stable mix, independent of the train dice and of execution order.
pub(crate) fn mix(mut value: u32) -> u32 {
    value ^= value >> 16;
    value = value.wrapping_mul(0x7feb_352d);
    value ^= value >> 15;
    value = value.wrapping_mul(0x846c_a68b);
    value ^ (value >> 16)
}

const ROOTS: [&str; 32] = [
    "Honey", "Briar", "Sugar", "Lake", "Cherry", "Moss", "Amber", "Chestnut", "Juniper", "Apple",
    "Pine", "Alder", "Oak", "Wind", "Copper", "Peach", "Cedar", "Snow", "Hazel", "Birch", "Laurel",
    "Holly", "Coral", "Butter", "Rain", "Willow", "Berry", "Bloom", "Hearth", "Sage", "Olive",
    "Sun",
];

pub(crate) fn county_name(id: u32) -> String {
    if id == 0 {
        return "Clover Valley".into();
    }
    const LANDS: [&str; 12] = [
        "Vale", "Bluffs", "Reach", "Marsh", "Glen", "Downs", "Valley", "Ridge", "Prairie",
        "Lowlands", "Springs", "Coast",
    ];
    let serial = id as usize;
    let root = ROOTS[(serial * 13) % ROOTS.len()];
    let land = LANDS[(serial / ROOTS.len() + serial % ROOTS.len()) % LANDS.len()];
    format!("{root} {land}")
}

pub(crate) fn town_name(region: u32, town: usize) -> String {
    if region == 0 {
        return HOMETOWNS[town].into();
    }
    let root = ROOTS[(mix(region) as usize).wrapping_add(town * 7) % ROOTS.len()];
    let suffix = [
        [" Hollow", "wood", " Grove"],
        [" Bay", " Harbor", " Quay"],
        [" Peak", " Bluff", " Hill"],
        [" Falls", " Brook", " Bend"],
        [" Square", " Cross", " Gate"],
    ][town][(region as usize + town) % 3];
    format!("{root}{suffix}")
}

#[derive(Debug, Serialize)]
pub(crate) struct Offer {
    pub(crate) needs: Vec<(Good, u32)>,
    pub(crate) amount: u32,
    pub(crate) coins: u32,
    pub(crate) wood: u32,
}

#[derive(Debug, Serialize)]
pub(crate) struct Partner {
    pub(crate) name: String,
    pub(crate) trade: Good,
    pub(crate) business: &'static str,
    pub(crate) milestone: u32,
    pub(crate) open: bool,
    pub(crate) offers: [Offer; 2],
}

impl Partner {
    pub(crate) fn at(level: u32, region: u32, town: usize) -> Result<Self> {
        ensure!(
            town < EXPORTS.len() && region <= county(level),
            "That destination is not on your map"
        );
        let milestone = opens_after(region, town);
        let roll = mix(region.wrapping_mul(11) + town as u32);
        let local = [Carrot, Wheat, Berry, Carrot, Wheat][town];
        let staple = if region == 0 {
            local
        } else {
            [Wheat, Carrot, Berry][roll as usize % 3]
        };
        // Every region offers a crop-only exchange, independent of purchased lots,
        // dice, production queues and the other trade routes.
        let basic = Offer {
            needs: vec![(
                staple,
                if region == 0 {
                    2 + (town as u32 / 2)
                } else {
                    2 + roll % 4
                },
            )],
            amount: 1,
            coins: 8 + roll % 8,
            wood: 1,
        };
        let needs = if region == 0 {
            [
                [(Flour, 1), (Berry, 2)],
                [(Furniture, 1), (Egg, 1)],
                [(Chowder, 1), (Wheat, 2)],
                [(Tools, 1), (Bread, 1)],
                [(Waffles, 1), (Syrup, 1)],
            ][town]
                .to_vec()
        } else {
            let crafted = [Tools, Cake, Chowder, Lantern, Waffles, Bread][(roll as usize / 13) % 6];
            vec![(crafted, 1 + roll / 5 % 2), (local, 2)]
        };
        let premium = Offer {
            needs,
            amount: 3 + roll / 8 % 2,
            coins: 30 + roll % 18,
            wood: 2,
        };
        Ok(Self {
            name: town_name(region, town),
            trade: EXPORTS[town],
            business: WORKS[town],
            milestone,
            open: level > milestone,
            offers: [basic, premium],
        })
    }
}

#[derive(Debug, Serialize)]
pub(crate) struct Atlas {
    index: u32,
    name: String,
    towns: Vec<Partner>,
}

impl Atlas {
    pub(crate) fn page(level: u32, index: u32) -> Result<Self> {
        let towns = (0..EXPORTS.len())
            .map(|town| Partner::at(level, index, town))
            .collect::<Result<_>>()?;
        Ok(Self {
            index,
            name: county_name(index),
            towns,
        })
    }
}

#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize)]
pub(crate) struct Crew {
    pub(crate) rank: u32,
    pub(crate) since: u32,
}

impl Crew {
    pub(crate) fn ready(&self, now: u32) -> u32 {
        (now.saturating_sub(self.since) / FREIGHT_SECONDS).min(FREIGHT_CAP)
    }

    pub(crate) fn unload(&mut self, now: u32, stock: &mut Stock, item: Good) -> u32 {
        let trips = self.ready(now);
        if trips > 0 {
            // Keep the partial trip but never let a return after many days
            // drain the capped depot over and over.
            self.since = now - (now - self.since) % FREIGHT_SECONDS;
            let held = stock.entry(item).or_default();
            *held = held.saturating_add(trips * self.rank);
        }
        trips * self.rank
    }
}
