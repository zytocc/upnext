//! One log line per request, under the target `upnext::request`: its method,
//! path, status and duration. The query and the headers are never logged:
//! sign-in callbacks carry codes in the query, and tokens travel in the
//! headers.

use axum::extract::Request;
use axum::middleware::Next;
use axum::response::Response;

/// The target the lines are logged under, for `RUST_LOG`.
const TARGET: &str = "upnext::request";

/// Log the request once its answer is ready (a streamed body may still be
/// on its way).
pub async fn log(req: Request, next: Next) -> Response {
    let method = req.method().clone();
    let path = req.uri().path().to_owned();
    let started = std::time::Instant::now();
    let resp = next.run(req).await;
    let status = resp.status().as_u16();
    let ms = started.elapsed().as_millis();
    match resp.extensions().get::<super::access::ForwardedFor>() {
        Some(super::access::ForwardedFor(client)) => tracing::info!(target: TARGET, "{method} {path} {status} {ms} ms for {client}"),
        None => tracing::info!(target: TARGET, "{method} {path} {status} {ms} ms"),
    }
    resp
}
