//! The Xbox app's installed games, read from its install folders.

use super::{Library, SyncRun, installs_ready, sync_installed};
use crate::config::Config;
use crate::db::SyncSummary;
use crate::enrich::{Clients, Progress};
use crate::xbox;
use anyhow::Result;
use async_trait::async_trait;

pub struct XboxApp;

fn found() -> Vec<xbox::XboxInstall> {
    let roots = xbox::roots();
    if roots.is_empty() {
        return vec![];
    }
    xbox::installed(&roots)
}

#[async_trait]
impl Library for XboxApp {
    fn id(&self) -> &'static str {
        "xbox"
    }
    fn label(&self) -> &'static str {
        "Xbox app"
    }
    fn blocked(&self, _cfg: &Config, _clients: &Clients) -> Option<&'static str> {
        found().is_empty().then_some("no Xbox app games installed here")
    }
    fn ready(&self, run: &SyncRun<'_>) -> bool {
        installs_ready(self, run, xbox::SOURCE)
    }

    async fn sync(&self, run: &SyncRun<'_>, _progress: &mut Progress) -> Result<Vec<SyncSummary>> {
        sync_installed(run, self.label(), xbox::SOURCE, found().iter().map(xbox::copy).collect())
    }
}
