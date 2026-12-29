//! The little XML the store clients' files need.

use regex::Regex;
use std::sync::LazyLock;

/// XML's escapes as text. A numeric one that is no character becomes what `invalid` gives for it.
pub fn unescape(s: &str, invalid: fn(&str) -> String) -> String {
    static NUMERIC: LazyLock<Regex> = LazyLock::new(|| Regex::new(r"&#(x[0-9A-Fa-f]+|[0-9]+);").expect("valid regex"));
    let s = NUMERIC.replace_all(s, |c: &regex::Captures| {
        let code = match c[1].strip_prefix('x') {
            Some(hex) => u32::from_str_radix(hex, 16).ok(),
            None => c[1].parse().ok(),
        };
        code.and_then(char::from_u32).map_or_else(|| invalid(&c[0]), String::from)
    });
    // `&amp;` goes last, so an escaped escape stays as written.
    s.replace("&lt;", "<").replace("&gt;", ">").replace("&quot;", "\"").replace("&apos;", "'").replace("&amp;", "&")
}
