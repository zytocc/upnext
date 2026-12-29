//! Ubisoft Connect's installed games, read from the registry.

use super::{Library, SyncRun, installs_ready, sync_installed};
use crate::config::Config;
use crate::db::SyncSummary;
use crate::enrich::{Clients, Progress};
use crate::ubisoft;
use anyhow::Result;
use async_trait::async_trait;

pub struct UbisoftConnect;

fn found() -> Vec<ubisoft::UbisoftInstall> {
    let installs = crate::installs::machine_subkey_values(ubisoft::INSTALLS_KEY, "InstallDir");
    if installs.is_empty() {
        return vec![];
    }
    ubisoft::installed(&installs, &crate::installs::uninstall_entries())
}

#[async_trait]
impl Library for UbisoftConnect {
    fn id(&self) -> &'static str {
        "ubisoft"
    }
    fn label(&self) -> &'static str {
        "Ubisoft Connect"
    }
    fn blocked(&self, _cfg: &Config, _clients: &Clients) -> Option<&'static str> {
        found().is_empty().then_some("no Ubisoft Connect games installed here")
    }
    fn ready(&self, run: &SyncRun<'_>) -> bool {
        installs_ready(self, run, ubisoft::SOURCE)
    }

    async fn sync(&self, run: &SyncRun<'_>, _progress: &mut Progress) -> Result<Vec<SyncSummary>> {
        sync_installed(run, self.label(), ubisoft::SOURCE, found().iter().map(ubisoft::copy).collect())
    }
}
