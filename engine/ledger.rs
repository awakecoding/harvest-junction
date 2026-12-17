use std::{num::NonZeroUsize, sync::Arc};

use anyhow::{Context, Result, ensure};
use turso_core::{
    Buffer, CheckpointMode, Completion, Connection, Database, File, IO, OpenFlags, SqliteDialect,
    Value,
};

const FILE: &str = ":memory:harvest-junction";
const MAX_SIZE: usize = 512 * 1024;

// std::time::Instant and SystemTime panic on wasm32-unknown-unknown. Give Turso
// the two distinct browser clocks while keeping its page and WAL implementation.
#[cfg(target_arch = "wasm32")]
mod browser {
    use std::sync::Arc;
    use turso_core::{
        Clock, File, IO, MemoryIO, MonotonicInstant, OpenFlags, Result, WallClockInstant,
        io::FileId,
    };
    use wasm_bindgen::prelude::*;

    #[wasm_bindgen]
    extern "C" {
        #[wasm_bindgen(js_namespace = performance, js_name = now)]
        fn monotonic_ms() -> f64;
        #[wasm_bindgen(js_namespace = Date, js_name = now)]
        fn wall_ms() -> f64;
    }

    #[derive(Default)]
    pub(super) struct BrowserIo(MemoryIO);

    impl Clock for BrowserIo {
        fn current_time_monotonic(&self) -> MonotonicInstant {
            MonotonicInstant::from_nanos((monotonic_ms() * 1_000_000.0) as u128)
        }

        fn current_time_wall_clock(&self) -> WallClockInstant {
            let millis = wall_ms() as i64;
            WallClockInstant {
                secs: millis / 1000,
                micros: (millis % 1000) as u32 * 1000,
            }
        }
    }

    impl IO for BrowserIo {
        fn open_file(&self, path: &str, flags: OpenFlags, direct: bool) -> Result<Arc<dyn File>> {
            self.0.open_file(path, flags, direct)
        }

        fn remove_file(&self, path: &str) -> Result<()> {
            self.0.remove_file(path)
        }

        fn file_id(&self, path: &str) -> Result<FileId> {
            self.0.file_id(path)
        }
    }
}

/// A complete, checkpointed Turso file fits in a single browser storage transaction.
/// Using MemoryIO here also works in Safari without shared memory or worker locks.
pub(crate) struct Ledger {
    connection: Arc<Connection>,
    file: Arc<dyn File>,
}

impl Ledger {
    pub(crate) fn open(bytes: &[u8]) -> Result<Self> {
        #[cfg(target_arch = "wasm32")]
        let io = Arc::new(browser::BrowserIo::default());
        #[cfg(not(target_arch = "wasm32"))]
        let io = Arc::new(turso_core::MemoryIO::new());
        let file = io.open_file(FILE, OpenFlags::Create, false)?;
        if !bytes.is_empty() {
            ensure!(
                bytes.len() <= MAX_SIZE && bytes.starts_with(b"SQLite format 3\0"),
                "Not a Harvest Junction database"
            );
            let buffer = Arc::new(Buffer::new_temporary(bytes.len()));
            buffer.as_mut_slice().copy_from_slice(bytes);
            let write = file.pwrite(0, buffer, Completion::new_write(|_| {}))?;
            io.wait_for_completion(write)?;
            ensure!(file.size()? == bytes.len() as u64, "Incomplete database");
        }
        let db = Database::open_file(io, FILE, Arc::new(SqliteDialect))?;
        let connection = db.connect()?;
        if bytes.is_empty() {
            connection
                .execute("CREATE TABLE town (id INTEGER PRIMARY KEY, state TEXT NOT NULL)")?;
        }
        Ok(Self { connection, file })
    }

    pub(crate) fn state(&self) -> Result<String> {
        let mut query = self
            .connection
            .prepare("SELECT state FROM town WHERE id=1")?;
        let rows = query.run_collect_rows()?;
        Ok(rows
            .first()
            .and_then(|row| row.first())
            .and_then(Value::to_text)
            .context("The town is missing from this database")?
            .to_owned())
    }

    pub(crate) fn save(&self, state: String) -> Result<Vec<u8>> {
        let mut stmt = self
            .connection
            .prepare("INSERT OR REPLACE INTO town (id, state) VALUES (1, ?1)")?;
        stmt.bind_at(NonZeroUsize::MIN, Value::from_text(state))?;
        stmt.run_ignore_rows()?;
        drop(stmt);
        self.connection.checkpoint(CheckpointMode::Truncate {
            upper_bound_inclusive: None,
        })?;
        let size = usize::try_from(self.file.size()?)?;
        ensure!((1..=MAX_SIZE).contains(&size), "Unexpected database size");
        let buffer = Arc::new(Buffer::new_temporary(size));
        let read = self.file.pread(
            0,
            Completion::new_read(buffer.clone(), |result| result.err()),
        )?;
        ensure!(read.succeeded(), "Could not read the Turso checkpoint");
        Ok(buffer.as_slice().to_vec())
    }
}
