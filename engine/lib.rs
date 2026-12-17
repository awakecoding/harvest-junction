//! Harvest Junction's simulation and on-device Turso database.

mod goods;
mod journey;
mod ledger;
mod rail;
mod trade;
mod village;

#[cfg(test)]
mod journey_tests;
#[cfg(test)]
mod tests;

use anyhow::Result;
use serde::Serialize;
use wasm_bindgen::prelude::*;

use goods::{Bundle, Crop, Good, PRICES, RECIPES, Recipe};
use journey::Chapter;
use ledger::Ledger;
use rail::{ALBUM_COINS, LAP_COINS, LAP_WOOD, STOPS, Stop};
use village::{COTTAGE_BONUS, Order, Plan, Village, YIELD};

#[derive(Serialize)]
struct View<'a> {
    town: &'a Village,
    orders: [Order; 3],
    plans: [Plan; 5],
    chapter: Chapter,
    harvest: u32,
    available: Vec<Good>,
}

#[derive(Serialize)]
struct Almanac {
    prices: Bundle,
    recipes: &'static [Recipe],
    crops: [(Good, u32); 3],
    stops: &'static [Stop],
    harvest: u32,
    cottage_bonus: u32,
    lap_coins: u32,
    lap_wood: u32,
    album_coins: u32,
    county_size: u32,
    exports: &'static [Good],
    crew_costs: &'static [u32],
    crew_unlock: u32,
    freight_seconds: u32,
    freight_cap: u32,
    freight_coins: u32,
    parcel_bonus: u32,
}

/// The prices, timings and route rewards shared by the simulation and its controls.
///
/// # Errors
/// Returns an error if the catalog cannot be serialized.
#[wasm_bindgen]
pub fn almanac() -> Result<String, JsError> {
    Ok(serde_json::to_string(&Almanac {
        prices: PRICES,
        recipes: &RECIPES,
        crops: [Crop::Wheat, Crop::Carrot, Crop::Berry].map(|c| (c.good(), c.seconds())),
        stops: &STOPS,
        harvest: YIELD,
        cottage_bonus: COTTAGE_BONUS,
        lap_coins: LAP_COINS,
        lap_wood: LAP_WOOD,
        album_coins: ALBUM_COINS,
        county_size: trade::COUNTY_SIZE,
        exports: &trade::EXPORTS,
        crew_costs: &trade::CREW_COSTS,
        crew_unlock: trade::CREW_UNLOCK,
        freight_seconds: trade::FREIGHT_SECONDS,
        freight_cap: trade::FREIGHT_CAP,
        freight_coins: trade::FREIGHT_COINS,
        parcel_bonus: journey::PARCEL_BONUS,
    })?)
}

/// A single-player town. The host supplies wall-clock seconds, never frame counts.
#[wasm_bindgen]
pub struct Game {
    village: Village,
    ledger: Ledger,
}

impl Game {
    fn open(bytes: &[u8], now: u32, seed: u32, reduced: bool) -> Result<Self> {
        let ledger = Ledger::open(bytes)?;
        let village = if bytes.is_empty() {
            Village::new(now, seed, reduced)
        } else {
            Village::restore(&ledger.state()?)?
        };
        village.validate()?;
        Ok(Self { village, ledger })
    }

    fn apply(&mut self, command: &str, now: u32) -> Result<()> {
        self.village.act(serde_json::from_str(command)?, now)
    }

    fn save(&self) -> Result<Vec<u8>> {
        self.village.validate()?;
        self.ledger.save(serde_json::to_string(&self.village)?)
    }
}

#[wasm_bindgen]
impl Game {
    /// Open an existing Turso checkpoint, or start a game for an empty byte slice.
    ///
    /// # Errors
    /// Fails rather than resetting an invalid or incompatible town.
    #[wasm_bindgen(constructor)]
    pub fn new(bytes: &[u8], now: u32, seed: u32, reduced: bool) -> Result<Self, JsError> {
        Self::open(bytes, now, seed, reduced).map_err(|e| JsError::new(&e.to_string()))
    }

    /// Current town and its available orders and construction plans.
    ///
    /// # Errors
    /// Returns an error if the town cannot be serialized.
    pub fn view(&self) -> Result<String, JsError> {
        Ok(serde_json::to_string(&View {
            town: &self.village,
            orders: self.village.orders(),
            plans: self.village.plans(),
            chapter: self.village.journey.chapter(),
            harvest: self.village.yield_per_plot(),
            available: PRICES
                .iter()
                .filter_map(|&(good, _)| self.village.unlocked(good).then_some(good))
                .collect(),
        })?)
    }

    /// Retrieve one visited county without allocating the entire trading network.
    ///
    /// # Errors
    /// Rejects undiscovered counties or a serialization error.
    pub fn atlas(&self, index: u32) -> Result<String, JsError> {
        let page = trade::Atlas::page(self.village.journey.level, index)
            .map_err(|e| JsError::new(&e.to_string()))?;
        Ok(serde_json::to_string(&page)?)
    }

    /// Perform one player command.
    ///
    /// # Errors
    /// Rejects malformed or unavailable actions without charging the player.
    pub fn play(&mut self, command: &str, now: u32) -> Result<(), JsError> {
        self.apply(command, now)
            .map_err(|e| JsError::new(&e.to_string()))
    }

    /// Commit progress and return a self-contained Turso database image.
    ///
    /// # Errors
    /// Fails on inconsistent state, a SQL error or an incomplete checkpoint.
    pub fn checkpoint(&self) -> Result<Vec<u8>, JsError> {
        self.save().map_err(|e| JsError::new(&e.to_string()))
    }
}
