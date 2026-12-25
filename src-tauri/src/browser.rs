use std::sync::Mutex;

use serde::{Deserialize, Serialize};
use tauri::Emitter;
use tauri::{LogicalPosition, LogicalSize};
use tauri::{Manager, WebviewBuilder, WebviewUrl};

use crate::error::AppError;

const BROWSER_LABEL: &str = "youtube-browser";
const HOME_URL: &str = "https://www.youtube.com";
/// Guards child-webview creation/close and records the owning React mount
/// session, so a stale StrictMode cleanup cannot close an active webview.
static BROWSER_STATE: Mutex<Option<String>> = Mutex::new(None);

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct BrowserUrlPayload {
    pub url: String,
}

#[derive(Debug, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct BrowserOpenArgs {
    pub session: String,
    pub url: Option<String>,
    pub x: f64,
    pub y: f64,
    pub width: f64,
    pub height: f64,
    pub inner_height: f64,
}

#[derive(Debug, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct BrowserNavigateArgs {
    pub url: String,
}

#[derive(Debug, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct BrowserBoundsArgs {
    pub x: f64,
    pub y: f64,
    pub width: f64,
    pub height: f64,
    pub inner_height: f64,
}

#[derive(Debug, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct BrowserResumeArgs {
    pub session: String,
    pub x: f64,
    pub y: f64,
    pub width: f64,
    pub height: f64,
    pub inner_height: f64,
}

#[derive(Debug, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct BrowserSessionArgs {
    pub session: String,
}

fn fail(context: &str, message: impl Into<String>, err: impl std::fmt::Display) -> AppError {
    let detail = err.to_string();
    eprintln!("[browser] {context}: {detail}");
    AppError::internal(message)
        .with_detail(detail)
        .retryable(true)
}

fn lock_state() -> Result<std::sync::MutexGuard<'static, Option<String>>, AppError> {
    BROWSER_STATE
        .lock()
        .map_err(|_| AppError::internal("Browser state is unavailable."))
}

fn parse_http_url(raw: &str) -> Result<url::Url, AppError> {
    let trimmed = raw.trim();
    let parsed = url::Url::parse(trimmed)
        .map_err(|_| AppError::invalid_url("Enter a valid http or https URL."))?;
    match parsed.scheme() {
        "http" | "https" => Ok(parsed),
        _ => Err(AppError::unsupported_scheme(
            "Only http/https URLs are allowed.",
        )),
    }
}

/// Only web schemes and blank iframe placeholders are allowed in the child
/// webview; custom app schemes would otherwise hand off to external apps.
fn is_allowed_navigation(url: &url::Url) -> bool {
    matches!(url.scheme(), "http" | "https") || url.as_str() == "about:blank"
}

fn main_window(app: &tauri::AppHandle) -> Result<tauri::Window, AppError> {
    app.get_window("main")
        .ok_or_else(|| AppError::internal("Main window not found."))
}

/// Convert DOM client-rect (CSS px, relative to the main webview's layout
/// viewport) into child-webview coordinates (relative to the window content
/// view). On macOS, WKWebView insets its DOM viewport below the title bar while
/// the native webview frame still covers the full content view, so the
/// difference between the native webview height and `window.innerHeight` must
/// be added back to `y`.
fn resolve_bounds(
    app: &tauri::AppHandle,
    x: f64,
    y: f64,
    width: f64,
    height: f64,
    inner_height: f64,
) -> (LogicalPosition<f64>, LogicalSize<f64>) {
    let scale = main_window(app)
        .ok()
        .and_then(|w| w.scale_factor().ok())
        .unwrap_or(1.0_f64)
        .max(0.01_f64);
    let (offset_x, offset_y, inset_y) = match app.get_webview("main").and_then(|w| w.bounds().ok())
    {
        Some(bounds) => {
            let pos = bounds.position.to_logical::<f64>(scale);
            let size = bounds.size.to_logical::<f64>(scale);
            (pos.x, pos.y, (size.height - inner_height).clamp(0.0, 400.0))
        }
        None => (0.0, 0.0, 0.0),
    };
    (
        LogicalPosition::new(x + offset_x, y + offset_y + inset_y),
        LogicalSize::new(width.max(0.0_f64), height.max(0.0_f64)),
    )
}

fn get_browser_webview(app: &tauri::AppHandle) -> Option<tauri::Webview> {
    app.get_webview(BROWSER_LABEL)
}

/// YouTube loads background auth/cookie-rotation pages in iframes. Those are
/// never the page the user is viewing and must not be shown in the address bar.
fn display_url(url: &url::Url) -> Option<String> {
    let host = url.host_str().unwrap_or_default();
    if host == "accounts.youtube.com" || host == "accounts.google.com" {
        return None;
    }
    Some(url.to_string())
}

fn emit_browser_url(app: &tauri::AppHandle, url: &url::Url) {
    if let Some(url) = display_url(url) {
        let _ = app.emit("browser://navigated", BrowserUrlPayload { url });
    }
}

fn apply_bounds(
    webview: &tauri::Webview,
    position: LogicalPosition<f64>,
    size: LogicalSize<f64>,
) -> Result<(), AppError> {
    webview
        .set_position(position)
        .map_err(|e| fail("set_position", "Could not position the browser view.", e))?;
    webview
        .set_size(size)
        .map_err(|e| fail("set_size", "Could not resize the browser view.", e))?;
    if size.width < 10.0 || size.height < 10.0 {
        let _ = webview.hide();
    } else {
        let _ = webview.show();
    }
    Ok(())
}

#[tauri::command]
pub async fn browser_open(app: tauri::AppHandle, args: BrowserOpenArgs) -> Result<(), AppError> {
    let target = match args.url {
        Some(u) if !u.trim().is_empty() => parse_http_url(&u)?,
        _ => url::Url::parse(HOME_URL).expect("valid home url"),
    };

    let mut state = lock_state()?;
    // Record ownership before creation so a failed bounds step can still be
    // cleaned up by the owning mount's `browser_close`.
    let session = args.session;
    *state = Some(session);
    let (position, size) = resolve_bounds(
        &app,
        args.x,
        args.y,
        args.width,
        args.height,
        args.inner_height,
    );

    if let Some(webview) = get_browser_webview(&app) {
        apply_bounds(&webview, position, size)?;
        webview
            .navigate(target)
            .map_err(|e| fail("navigate", "Could not open the browser page.", e))?;
        return Ok(());
    }

    let window = main_window(&app)?;
    let app_handle = app.clone();
    let builder = WebviewBuilder::new(BROWSER_LABEL, WebviewUrl::External(target))
        .auto_resize()
        // wry calls this for every frame, including background auth iframes,
        // so it must only enforce the scheme policy — never emit a URL here.
        // YouTube's embedded players navigate blank iframes to `about:blank`;
        // blocking that makes WebKit log navigation-policy backtraces.
        .on_navigation(move |nav_url: &url::Url| {
            let allowed = is_allowed_navigation(nav_url);
            if !allowed {
                eprintln!("[browser] navigation blocked: {nav_url}");
            }
            allowed
        })
        .on_page_load(move |webview, payload| {
            use tauri::webview::PageLoadEvent;
            if matches!(payload.event(), PageLoadEvent::Finished)
                && let Ok(current) = webview.url()
            {
                emit_browser_url(&app_handle, &current);
            }
        });

    let webview = window.add_child(builder, position, size).map_err(|e| {
        fail(
            "add_child",
            "Could not create the embedded browser view.",
            e,
        )
    })?;
    apply_bounds(&webview, position, size)
}

#[tauri::command]
pub async fn browser_navigate(
    app: tauri::AppHandle,
    args: BrowserNavigateArgs,
) -> Result<(), AppError> {
    let target = parse_http_url(&args.url)?;
    let webview =
        get_browser_webview(&app).ok_or_else(|| AppError::internal("Browser is not open."))?;
    webview
        .navigate(target)
        .map_err(|e| fail("navigate", "Could not open that URL.", e))
}

#[tauri::command]
pub async fn browser_back(app: tauri::AppHandle) -> Result<(), AppError> {
    let webview =
        get_browser_webview(&app).ok_or_else(|| AppError::internal("Browser is not open."))?;
    webview
        .eval("if (window.history.length > 1) { window.history.back(); }")
        .map_err(|e| fail("back", "Could not go back.", e))
}

#[tauri::command]
pub async fn browser_forward(app: tauri::AppHandle) -> Result<(), AppError> {
    let webview =
        get_browser_webview(&app).ok_or_else(|| AppError::internal("Browser is not open."))?;
    webview
        .eval("window.history.forward();")
        .map_err(|e| fail("forward", "Could not go forward.", e))
}

#[tauri::command]
pub async fn browser_reload(app: tauri::AppHandle) -> Result<(), AppError> {
    let webview =
        get_browser_webview(&app).ok_or_else(|| AppError::internal("Browser is not open."))?;
    webview
        .reload()
        .map_err(|e| fail("reload", "Could not reload the browser.", e))
}

#[tauri::command]
pub async fn browser_set_bounds(
    app: tauri::AppHandle,
    args: BrowserBoundsArgs,
) -> Result<(), AppError> {
    let _state = lock_state()?;
    let Some(webview) = get_browser_webview(&app) else {
        return Ok(()); // no-op when not open
    };
    let (position, size) = resolve_bounds(
        &app,
        args.x,
        args.y,
        args.width,
        args.height,
        args.inner_height,
    );
    apply_bounds(&webview, position, size)
}

/// Re-show an existing child webview without navigating/reloading it. Returns
/// `false` when no webview is alive so the caller can open a fresh one.
/// Transfers session ownership to the new React mount.
#[tauri::command]
pub async fn browser_resume(
    app: tauri::AppHandle,
    args: BrowserResumeArgs,
) -> Result<bool, AppError> {
    let mut state = lock_state()?;
    let Some(webview) = get_browser_webview(&app) else {
        return Ok(false);
    };
    let (position, size) = resolve_bounds(
        &app,
        args.x,
        args.y,
        args.width,
        args.height,
        args.inner_height,
    );
    apply_bounds(&webview, position, size)?;
    *state = Some(args.session);
    Ok(true)
}

#[tauri::command]
pub async fn browser_close(
    app: tauri::AppHandle,
    args: BrowserSessionArgs,
) -> Result<(), AppError> {
    let mut state = lock_state()?;
    if state.as_deref() != Some(args.session.as_str()) {
        return Ok(()); // stale cleanup from an older mount
    }
    *state = None;
    if let Some(webview) = get_browser_webview(&app) {
        webview
            .close()
            .map_err(|e| fail("close", "Could not close the browser view.", e))?;
    }
    Ok(())
}

#[tauri::command]
pub async fn browser_get_url(app: tauri::AppHandle) -> Result<Option<String>, AppError> {
    let Some(webview) = get_browser_webview(&app) else {
        return Ok(None);
    };
    let url = webview
        .url()
        .map_err(|e| fail("get_url", "Could not read the browser URL.", e))?;
    Ok(display_url(&url))
}

#[cfg(test)]
mod tests {
    use super::*;

    /// `invokeCommand` wraps every payload under `{ args }`; the command's
    /// single argument struct must deserialize the inner object.
    #[test]
    fn browser_args_match_ipc_contract() {
        let open: BrowserOpenArgs = serde_json::from_value(serde_json::json!({
            "session": "mount-1",
            "url": "https://www.youtube.com",
            "x": 12.0,
            "y": 48.0,
            "width": 800.0,
            "height": 600.0,
            "innerHeight": 928.0
        }))
        .expect("browser_open args");
        assert_eq!(open.session, "mount-1");
        assert_eq!(open.url.as_deref(), Some("https://www.youtube.com"));
        assert_eq!(
            (open.x, open.y, open.width, open.height),
            (12.0, 48.0, 800.0, 600.0)
        );
        assert_eq!(open.inner_height, 928.0);

        let navigate: BrowserNavigateArgs =
            serde_json::from_value(serde_json::json!({ "url": "https://youtu.be/abc" }))
                .expect("browser_navigate args");
        assert_eq!(navigate.url, "https://youtu.be/abc");

        let bounds: BrowserBoundsArgs = serde_json::from_value(serde_json::json!({
            "x": 1.0,
            "y": 2.0,
            "width": 3.0,
            "height": 4.0,
            "innerHeight": 928.0
        }))
        .expect("browser_set_bounds args");
        assert_eq!(
            (bounds.x, bounds.y, bounds.width, bounds.height),
            (1.0, 2.0, 3.0, 4.0)
        );
        assert_eq!(bounds.inner_height, 928.0);

        let resume: BrowserResumeArgs = serde_json::from_value(serde_json::json!({
            "session": "mount-2",
            "x": 5.0,
            "y": 6.0,
            "width": 7.0,
            "height": 8.0,
            "innerHeight": 928.0
        }))
        .expect("browser_resume args");
        assert_eq!(resume.session, "mount-2");
        assert_eq!(
            (
                resume.x,
                resume.y,
                resume.width,
                resume.height,
                resume.inner_height
            ),
            (5.0, 6.0, 7.0, 8.0, 928.0)
        );

        let session: BrowserSessionArgs =
            serde_json::from_value(serde_json::json!({ "session": "mount-2" }))
                .expect("browser_close args");
        assert_eq!(session.session, "mount-2");
    }

    #[test]
    fn navigation_policy_allows_web_and_blank_iframes_only() {
        for url in [
            "https://www.youtube.com/watch?v=abc123",
            "http://localhost:8080/video",
            "about:blank",
        ] {
            assert!(
                is_allowed_navigation(&url::Url::parse(url).unwrap()),
                "{url}"
            );
        }
        for url in [
            "file:///etc/passwd",
            "javascript:alert(1)",
            "youtube://watch?v=abc",
            "tel:+123456789",
            "data:text/html,<h1>hi</h1>",
        ] {
            assert!(
                !is_allowed_navigation(&url::Url::parse(url).unwrap()),
                "{url}"
            );
        }
    }

    #[test]
    fn display_url_filters_background_auth_pages() {
        assert_eq!(
            display_url(
                &url::Url::parse(
                    "https://accounts.youtube.com/RotateCookiesPage?origin=https://www.youtube.com&yt_pid=1"
                )
                .unwrap()
            ),
            None
        );
        assert_eq!(
            display_url(&url::Url::parse("https://accounts.google.com/ServiceLogin").unwrap()),
            None
        );
        assert_eq!(
            display_url(&url::Url::parse("https://www.youtube.com/watch?v=abc123").unwrap())
                .as_deref(),
            Some("https://www.youtube.com/watch?v=abc123")
        );
    }
}
