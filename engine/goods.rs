use std::collections::BTreeMap;

use anyhow::{Result, ensure};
use serde::{Deserialize, Serialize};

use Good::*;

#[derive(Debug, Clone, Copy, PartialEq, Eq, PartialOrd, Ord, Serialize, Deserialize)]
#[serde(rename_all = "lowercase")]
pub(crate) enum Good {
    Wheat,
    Carrot,
    Berry,
    Egg,
    Flour,
    Milk,
    Bread,
    Cake,
    Furniture,
    Fish,
    Iron,
    Syrup,
    Cloth,
    Chowder,
    Tools,
    Waffles,
    Lantern,
}

pub(crate) type Stock = BTreeMap<Good, u32>;
pub(crate) type Bundle = &'static [(Good, u32)];

pub(crate) const PRICES: Bundle = &[
    (Wheat, 3),
    (Carrot, 4),
    (Berry, 5),
    (Egg, 7),
    (Flour, 8),
    (Milk, 10),
    (Bread, 14),
    (Cake, 32),
    (Furniture, 12),
    (Fish, 13),
    (Iron, 15),
    (Syrup, 16),
    (Cloth, 18),
    (Chowder, 19),
    (Tools, 23),
    (Waffles, 26),
    (Lantern, 29),
];

pub(crate) fn take(stock: &mut Stock, needs: &[(Good, u32)]) -> Result<()> {
    for &(good, count) in needs {
        ensure!(stock[&good] >= count, "You need more {good:?} in the barn");
    }
    for &(good, count) in needs {
        *stock.entry(good).or_default() -= count;
    }
    Ok(())
}

#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "lowercase")]
pub(crate) enum Crop {
    Wheat,
    Carrot,
    Berry,
}

impl Crop {
    pub(crate) const fn seconds(self) -> u32 {
        match self {
            Self::Wheat => 7,
            Self::Carrot => 12,
            Self::Berry => 18,
        }
    }

    pub(crate) const fn good(self) -> Good {
        match self {
            Self::Wheat => Wheat,
            Self::Carrot => Carrot,
            Self::Berry => Berry,
        }
    }
}

#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize)]
pub(crate) struct Plant {
    pub(crate) crop: Crop,
    pub(crate) planted: u32,
    pub(crate) ready: u32,
    pub(crate) watered: bool,
}

impl Plant {
    pub(crate) fn new(crop: Crop, now: u32) -> Self {
        Self {
            crop,
            planted: now,
            ready: now.saturating_add(crop.seconds()),
            watered: false,
        }
    }

    pub(crate) fn ripe(crop: Crop, now: u32) -> Self {
        Self {
            crop,
            planted: now.saturating_sub(crop.seconds()),
            ready: now,
            watered: false,
        }
    }
}

#[derive(Debug, Clone, Copy, PartialEq, Eq, PartialOrd, Ord, Serialize, Deserialize)]
#[serde(rename_all = "lowercase")]
pub(crate) enum Station {
    Coop,
    Mill,
    Dairy,
    Bakery,
    Kitchen,
    Forge,
}

#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize)]
pub(crate) struct Batch {
    pub(crate) item: Good,
    pub(crate) ready: u32,
}

#[derive(Debug, Clone, Copy, Serialize)]
pub(crate) struct Recipe {
    pub(crate) station: Station,
    pub(crate) item: Good,
    pub(crate) amount: u32,
    pub(crate) seconds: u32,
    pub(crate) needs: Bundle,
}

pub(crate) const RECIPES: [Recipe; 9] = [
    Recipe {
        station: Station::Coop,
        item: Egg,
        amount: 2,
        seconds: 8,
        needs: &[(Wheat, 1)],
    },
    Recipe {
        station: Station::Mill,
        item: Flour,
        amount: 2,
        seconds: 10,
        needs: &[(Wheat, 2)],
    },
    Recipe {
        station: Station::Dairy,
        item: Milk,
        amount: 2,
        seconds: 12,
        needs: &[(Carrot, 2)],
    },
    Recipe {
        station: Station::Bakery,
        item: Bread,
        amount: 2,
        seconds: 15,
        needs: &[(Flour, 1), (Egg, 1)],
    },
    Recipe {
        station: Station::Bakery,
        item: Cake,
        amount: 1,
        seconds: 20,
        needs: &[(Flour, 1), (Milk, 1), (Berry, 2)],
    },
    Recipe {
        station: Station::Kitchen,
        item: Chowder,
        amount: 2,
        seconds: 14,
        needs: &[(Fish, 1), (Carrot, 2)],
    },
    Recipe {
        station: Station::Forge,
        item: Tools,
        amount: 2,
        seconds: 16,
        needs: &[(Iron, 1), (Furniture, 1)],
    },
    Recipe {
        station: Station::Kitchen,
        item: Waffles,
        amount: 2,
        seconds: 18,
        needs: &[(Syrup, 1), (Flour, 1), (Egg, 1)],
    },
    Recipe {
        station: Station::Forge,
        item: Lantern,
        amount: 2,
        seconds: 20,
        needs: &[(Cloth, 1), (Iron, 1)],
    },
];

pub(crate) fn recipe(item: Good) -> Option<&'static Recipe> {
    RECIPES.iter().find(|r| r.item == item)
}
