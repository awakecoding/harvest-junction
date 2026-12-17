use anyhow::{Result, ensure};
use serde::{Deserialize, Serialize};

use crate::goods::{Bundle, Good::*};

#[derive(Debug, Clone, Copy, Serialize)]
pub(crate) struct Stop {
    pub(crate) name: &'static str,
    pub(crate) coins: u32,
    pub(crate) wood: u32,
    pub(crate) goods: Bundle,
    pub(crate) instant: bool,
}

const fn stop(name: &'static str, coins: u32, wood: u32, goods: Bundle) -> Stop {
    Stop {
        name,
        coins,
        wood,
        goods,
        instant: false,
    }
}

pub(crate) const STOPS: [Stop; 12] = [
    stop("Harvest Junction", 35, 0, &[]),
    stop("Pinecut", 0, 2, &[]),
    stop("Goldrush Gulch", 42, 0, &[]),
    Stop {
        instant: true,
        ..stop("Sunbeam Hill", 16, 0, &[])
    },
    stop("Flour Falls", 0, 0, &[(Flour, 3)]),
    stop("Timber Ridge", 0, 3, &[]),
    stop("Bell Summit", 55, 0, &[]),
    stop("Berry Bend", 0, 0, &[(Berry, 6)]),
    stop("Picnic Point", 0, 0, &[(Egg, 2), (Milk, 2)]),
    stop("Willow Creek", 0, 3, &[]),
    stop("Sugarloaf", 0, 0, &[(Cake, 1)]),
    Stop {
        instant: true,
        ..stop("Sunny Bridge", 25, 0, &[])
    },
];

pub(crate) const LAP_COINS: u32 = 20;
pub(crate) const LAP_WOOD: u32 = 2;
pub(crate) const ALBUM_COINS: u32 = 120;
const ALL_STAMPS: u16 = (1 << STOPS.len()) - 1;

#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize)]
pub(crate) struct Rail {
    pub(crate) position: usize,
    pub(crate) laps: u32,
    pub(crate) rolls: Option<[usize; 2]>,
    pub(crate) stamps: u16,
    pub(crate) trips: u32,
    random: u32,
}

#[derive(Debug)]
pub(crate) struct Arrival {
    pub(crate) stop: Stop,
    pub(crate) lap: bool,
    pub(crate) album: bool,
}

impl Rail {
    pub(crate) fn new(seed: u32) -> Self {
        Self {
            position: 0,
            laps: 0,
            rolls: None,
            stamps: 1,
            trips: 0,
            random: seed.max(1),
        }
    }

    // Save the generator state and both alternatives, so reloading cannot reroll a ticket.
    fn next(&mut self) -> usize {
        let mut x = self.random;
        x ^= x << 13;
        x ^= x >> 17;
        x ^= x << 5;
        self.random = x;
        x as usize
    }

    pub(crate) fn roll(&mut self) -> Result<()> {
        ensure!(self.rolls.is_none(), "Choose one of your two routes first");
        let a = self.next() % 6 + 1;
        let b = self.next() % 5 + 1;
        self.rolls = Some([a, if b >= a { b + 1 } else { b }]);
        Ok(())
    }

    pub(crate) fn travel(&mut self, choice: usize) -> Result<Arrival> {
        let Some(distance) = self.rolls.and_then(|rolls| rolls.get(choice).copied()) else {
            anyhow::bail!("Roll a ticket and choose one of the two routes");
        };
        self.rolls = None;
        self.trips = self.trips.saturating_add(1);
        let next = self.position + distance;
        let lap = next >= STOPS.len();
        self.position = next % STOPS.len();
        if lap {
            self.laps = self.laps.saturating_add(1);
        }
        let incomplete = self.stamps != ALL_STAMPS;
        self.stamps |= 1 << self.position;
        Ok(Arrival {
            stop: STOPS[self.position],
            lap,
            album: incomplete && self.stamps == ALL_STAMPS,
        })
    }

    pub(crate) fn valid(&self) -> bool {
        self.position < STOPS.len()
            && self.random != 0
            && self.stamps <= ALL_STAMPS
            && self.stamps & (1 << self.position) != 0
            && self.laps <= self.trips
            && self
                .rolls
                .is_none_or(|[a, b]| a != b && (1..=6).contains(&a) && (1..=6).contains(&b))
    }
}
