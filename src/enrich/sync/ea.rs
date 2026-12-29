//! The EA app's installed games, read from Windows' Apps list.

use super::{Library, SyncRun, installs_ready, sync_installed};
use crate::config::Config;
use crate::db::SyncSummary;
use crate::ea;
use crate::enrich::{Clients, Progress};
use anyhow::Result;
use async_trait::async_trait;

pub struct EaApp;

#[async_trait]
impl Library for EaApp {
    fn id(&self) -> &'static str {
        "ea"
    }
    fn label(&self) -> &'static str {
        "EA app"
    }
    fn blocked(&self, _cfg: &Config, _clients: &Clients) -> Option<&'static str> {
        ea::installed(&crate::installs::uninstall_entries()).is_empty().then_some("no EA app games installed here")
    }
    fn ready(&self, run: &SyncRun<'_>) -> bool {
        installs_ready(self, run, ea::SOURCE)
    }

    async fn sync(&self, run: &SyncRun<'_>, _progress: &mut Progress) -> Result<Vec<SyncSummary>> {
        sync_installed(run, self.label(), ea::SOURCE, ea::installed(&crate::installs::uninstall_entries()).iter().map(ea::copy).collect())
    }
}
