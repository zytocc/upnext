//! Steam: the Web API when a key and SteamID are set, else the local Steam
//! client's caches.

use super::{Library, Outcomes, SyncRun};
use crate::db::PlayerId;
use crate::db::{ImportedGame, SyncConnection, SyncSummary};
use crate::enrich::{Progress, plural};
use crate::steam::SteamClient;
use crate::steam_local::LocalSteam;
use anyhow::{Result, bail};
use async_trait::async_trait;
use std::path::Path;

pub struct Steam;

#[async_trait]
impl Library for Steam {
    fn id(&self) -> &'static str {
        "steam"
    }
    fn label(&self) -> &'static str {
        "Steam"
    }

    async fn sync(&self, run: &SyncRun<'_>, progress: &mut Progress) -> Result<Vec<SyncSummary>> {
        let mut outcomes = Outcomes::default();
        // Player 1's own first Steam account keeps the Steam profile the
        // top bar shows (`meta.profile`), as the only one did before.
        let household = run.db.own_sync_connection(PlayerId::FIRST, "steam")?.id;
        for mut conn in run.connections("steam")? {
            let profile = conn.owner == PlayerId::FIRST && conn.id == household;
            let result = sync_account(run, progress, &mut conn, profile).await;
            outcomes.add(run, "Steam", &conn, result)?;
        }
        outcomes.finish()
    }
}

/// One Steam account being synced.
struct Account<'a> {
    run: &'a SyncRun<'a>,
    conn: &'a mut SyncConnection,
    whose: String,
    include_hidden: bool,
    /// Its name and picture are the household's Steam profile.
    profile: bool,
}

/// One Steam account: the Web API when there's a key and a SteamID, else
/// the local Steam client's files. Player 1's first account falls back to the
/// SteamID in Settings or the environment, or to the user signed in to Steam;
/// another needs its own SteamID.
async fn sync_account(run: &SyncRun<'_>, progress: &mut Progress, conn: &mut SyncConnection, profile: bool) -> Result<Vec<SyncSummary>> {
    let (cfg, sink) = (run.cfg, run.sink);
    let whose = run.whose(conn);
    let own_id = conn.setting("steam_id").map(str::to_string);
    let steam_id = own_id.or_else(|| if conn.first { cfg.steam_id.clone() } else { None });
    let include_hidden = conn.flag("steam_include_hidden").unwrap_or(conn.first && cfg.steam_include_hidden);
    if steam_id.is_none() && !conn.first {
        sink.log(format!("Steam{whose} skipped: no SteamID set for this account"));
        return Ok(vec![]);
    }
    progress.message = "Fetching owned games from the Steam Web API".into();
    sink.update(progress);
    let mut account = Account { run, conn, whose, include_hidden, profile };
    let why_not = match credentials(run, steam_id.as_deref()) {
        Ok((key, id)) => {
            // Settings can change the credentials while the server runs, so the client is made here.
            let (http, base) = (run.clients.http.clone(), run.clients.base_url.as_deref());
            let steam = SteamClient::new(http, Some(key.to_string()), Some(id.to_string()), base);
            match steam.owned_games().await {
                Ok(owned) => return Ok(vec![account.sync_from_api(&steam, id, owned).await?]),
                Err(e) if crate::steam::key_refused(&e) => anyhow::anyhow!("Steam turned the Web API key down"),
                Err(e) => return Err(e),
            }
        }
        Err(e) => e,
    };
    let Some(dir) = crate::steam_local::find_steam_dir(cfg.steam_dir.as_deref()) else {
        sink.log(format!("Steam{} skipped: {why_not}; no local Steam client found either", account.whose));
        return Ok(vec![]);
    };
    if !run.opts.steam_local {
        sink.log(format!("Steam Web API not usable{} ({why_not}); reading the local Steam client instead", account.whose));
    }
    progress.message = "Reading the local Steam client's caches".into();
    sink.update(progress);
    match crate::steam_local::read_library(&dir, steam_id.as_deref()) {
        Ok(local) => Ok(vec![account.sync_from_client(&dir, local)?]),
        // The other libraries still sync.
        Err(e) => {
            sink.log(format!("Steam{} skipped: {e:#}", account.whose));
            Ok(vec![])
        }
    }
}

/// The Web API key and SteamID to read with, or why there are none.
fn credentials<'a>(run: &'a SyncRun<'_>, steam_id: Option<&'a str>) -> Result<(&'a str, &'a str)> {
    if run.opts.steam_local {
        bail!("local Steam client requested");
    }
    if steam_id == run.cfg.steam_id.as_deref() {
        return run.cfg.steam_credentials();
    }
    match (&run.cfg.steam_api_key, steam_id) {
        (Some(key), Some(id)) if id.len() == 17 && id.chars().all(|c| c.is_ascii_digit()) => Ok((key.as_str(), id)),
        (Some(_), Some(id)) => bail!("the SteamID must be a 17-digit SteamID64 (got {id:?})"),
        _ => bail!("no Steam Web API key"),
    }
}

impl Account<'_> {
    /// The API owns the library and playtime; the local client, if there is
    /// one, knows what is installed.
    async fn sync_from_api(&mut self, steam: &SteamClient, id: &str, owned: Vec<crate::steam::OwnedGame>) -> Result<SyncSummary> {
        let (db, cfg, sink, whose) = (self.run.db, self.run.cfg, self.run.sink, &self.whose);
        let installed = crate::steam_local::find_steam_dir(cfg.steam_dir.as_deref())
            .map(|d| crate::steam_local::installed_appids(&d))
            .unwrap_or_default();
        let hidden = hidden_in_steam(cfg, id, self.include_hidden);
        let before = owned.len();
        let games: Vec<ImportedGame> = owned
            .into_iter()
            .filter(|g| !hidden.contains(&g.appid))
            .map(|g| ImportedGame {
                source: "steam".into(),
                source_id: g.appid.to_string(),
                launcher: "steam".into(),
                name: g.name,
                appid: Some(g.appid),
                installed: installed.contains(&g.appid),
                playtime_minutes: Some(g.playtime_forever),
                playtime_2weeks: g.playtime_2weeks,
                last_played: g.rtime_last_played,
                store_url: Some(format!("https://store.steampowered.com/app/{}", g.appid)),
                run_url: Some(format!("steam://run/{}", g.appid)),
                ..Default::default()
            })
            .collect();
        if games.len() < before {
            let n = before - games.len();
            sink.log(format!("Steam{whose}: left out {n} {} hidden in Steam", if n == 1 { "game" } else { "games" }));
        }
        let s = db.sync_into(self.conn, "steam", &games)?;
        db.set_account_external_id(self.conn, "steam", id)?;
        sink.log(format!("Steam{whose}: {}", s.changes()));
        match steam.player_summary().await {
            Ok(Some(p)) => {
                if self.profile {
                    db.set_profile(&p)?;
                }
                sink.log(format!("Steam profile{whose}: {}", p.persona_name.clone().unwrap_or_default()));
            }
            Ok(None) => sink.log(format!("Steam profile{whose}: not found")),
            Err(e) => sink.log(format!("Steam profile lookup failed{whose} (non-fatal): {e}")),
        }
        Ok(s)
    }

    fn sync_from_client(&mut self, dir: &Path, local: LocalSteam) -> Result<SyncSummary> {
        let (db, sink, whose) = (self.run.db, self.run.sink, &self.whose);
        let hidden = hidden_in_steam(self.run.cfg, &local.steam_id, self.include_hidden);
        let read = local.games.len();
        let games: Vec<ImportedGame> = local.games.into_iter().filter(|g| g.appid.is_none_or(|a| !hidden.contains(&a))).collect();
        let skipped = format!(
            "{} and {} skipped",
            plural(local.skipped_non_games, "non-game app", "non-game apps"),
            plural(read - games.len(), "hidden game", "hidden games")
        );
        let from = format!("Steam{whose} (local client, {})", dir.display());
        let s = if local.whole_library {
            let s = db.sync_into(self.conn, "steam", &games)?;
            sink.log(format!("{from}: {}; {skipped}", s.changes()));
            s
        } else {
            // Another account is signed in to Steam, so only this one's played
            // and installed games are known. The rest it had stay.
            let s = db.sync_seen_into(self.conn, "steam", &games)?;
            sink.log(format!(
                "{from}: {} this account played or installed ({} new, {} updated); {skipped}. \
                 Steam keeps only the library of the account signed in last, so the rest of this one's comes in \
                 when it's the one signed in to Steam, or with a Steam Web API key",
                plural(s.total, "game", "games"),
                s.added,
                s.updated
            ));
            s
        };
        db.set_account_external_id(self.conn, "steam", &local.steam_id)?;
        if self.profile {
            let mut profile = db.profile(PlayerId::FIRST, Some(&local.steam_id))?;
            if profile.persona_name.is_none() {
                profile.steam_id = local.steam_id.clone();
                profile.persona_name = crate::steam::detect_persona_name(Some(dir));
                db.set_profile(&profile)?;
            }
        }
        Ok(s)
    }
}

/// Appids hidden in the Steam client for this account, which a sync leaves
/// out unless the account's `steam_include_hidden` is on. Only the local
/// client knows them: with the Web API alone nothing is hidden.
fn hidden_in_steam(cfg: &crate::config::Config, steam_id: &str, include_hidden: bool) -> std::collections::HashSet<u32> {
    if include_hidden {
        return Default::default();
    }
    crate::steam_local::find_steam_dir(cfg.steam_dir.as_deref())
        .map(|d| crate::steam_local::hidden_appids(&d, steam_id))
        .unwrap_or_default()
}
