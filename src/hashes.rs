//! Hashes and random ids as lowercase hex.

use anyhow::Result;
use sha2::{Digest, Sha256};

pub fn hex(bytes: &[u8]) -> String {
    bytes.iter().map(|b| format!("{b:02x}")).collect()
}

pub fn sha256_hex(bytes: &[u8]) -> String {
    hex(&Sha256::digest(bytes))
}

/// `N` random bytes. `what` names their use in the error.
pub fn random_hex<const N: usize>(what: &str) -> Result<String> {
    let mut b = [0u8; N];
    getrandom::fill(&mut b).map_err(|e| anyhow::anyhow!("no randomness for {what}: {e}"))?;
    Ok(hex(&b))
}
