//! URL policy and filename derivation for the New Download flow.
//!
//! This validation is authoritative (the renderer's scheme check is UX only) and
//! runs before any network work: http(s) only, no embedded credentials, and no
//! loopback/private/link-local hosts. Blocking local targets keeps the download
//! engine from being pointed at the user's own machine or LAN.

use std::net::{IpAddr, Ipv4Addr, Ipv6Addr, ToSocketAddrs};
use std::time::Duration;

use percent_encoding::percent_decode_str;
use url::{Host, Url};

use crate::error::AppError;

const MAX_URL_LENGTH: usize = 2048;
const MAX_STEM_LENGTH: usize = 120;
const BLOCKED_DOMAINS: &[&str] = &[
    "localhost",
    "metadata",
    "metadata.google.internal",
    "instance-data",
];
const BLOCKED_SUFFIXES: &[&str] = &[".localhost", ".local", ".internal", ".home.arpa"];

/// Parses and validates a user-supplied media URL.
pub fn validate(raw: &str) -> Result<Url, AppError> {
    let trimmed = raw.trim();
    if trimmed.is_empty() {
        return Err(AppError::invalid_url("Enter a media link to analyze."));
    }
    if trimmed.chars().count() > MAX_URL_LENGTH {
        return Err(AppError::invalid_url(format!(
            "Links must be {MAX_URL_LENGTH} characters or fewer."
        )));
    }

    let url = Url::parse(trimmed).map_err(|_| {
        AppError::invalid_url("Enter a full link that starts with http:// or https://.")
    })?;

    match url.scheme() {
        "http" | "https" => {}
        _ => {
            return Err(AppError::unsupported_scheme(
                "Only http:// and https:// links are supported.",
            ));
        }
    }

    if !url.username().is_empty() || url.password().is_some() {
        return Err(AppError::invalid_url(
            "Links with a username or password are not supported.",
        ));
    }

    let Some(host) = url.host() else {
        return Err(AppError::invalid_url("That link is missing a host name."));
    };
    if is_blocked_host(&host) {
        return Err(AppError::blocked_host(
            "Links to local or private network addresses are not supported.",
        ));
    }

    Ok(url)
}

fn is_blocked_host(host: &Host<&str>) -> bool {
    match host {
        Host::Domain(domain) => is_blocked_domain(domain),
        Host::Ipv4(address) => is_private_v4(*address),
        Host::Ipv6(address) => is_private_v6(*address),
    }
}

fn is_blocked_domain(domain: &str) -> bool {
    let lower = domain.trim_end_matches('.').to_ascii_lowercase();
    BLOCKED_DOMAINS.contains(&lower.as_str())
        || BLOCKED_SUFFIXES
            .iter()
            .any(|suffix| lower.ends_with(suffix))
}

/// Resolves the host before any network work and rejects private answers.
///
/// DNS rebinding is a real SSRF bypass: a public name can resolve to
/// `127.0.0.1` or a LAN address. A resolver failure or timeout is *not* a
/// block — yt-dlp will report an honest network error instead of a misleading
/// policy refusal, and analysis must never hang forever on DNS.
pub fn assert_public_resolution(url: &Url) -> Result<(), AppError> {
    if let Some(Host::Ipv4(address)) = url.host() {
        return if is_private_v4(address) {
            Err(blocked())
        } else {
            Ok(())
        };
    }
    if let Some(Host::Ipv6(address)) = url.host() {
        return if is_private_v6(address) {
            Err(blocked())
        } else {
            Ok(())
        };
    }

    let Some(host) = url.host_str() else {
        return Ok(());
    };
    let port = url.port_or_known_default().unwrap_or(443);
    let host = host.to_string();
    let (tx, rx) = std::sync::mpsc::channel();
    std::thread::spawn(move || {
        let result = (host.as_str(), port)
            .to_socket_addrs()
            .map(|addresses| addresses.collect::<Vec<_>>());
        let _ = tx.send(result);
    });

    let addresses = match rx.recv_timeout(Duration::from_secs(5)) {
        Ok(Ok(addresses)) => addresses,
        _ => return Ok(()),
    };
    for address in addresses {
        if is_private_ip(address.ip()) {
            return Err(blocked());
        }
    }
    Ok(())
}

fn is_private_ip(address: IpAddr) -> bool {
    match address {
        IpAddr::V4(address) => is_private_v4(address),
        IpAddr::V6(address) => is_private_v6(address),
    }
}

fn blocked() -> AppError {
    AppError::blocked_host("Links to local or private network addresses are not supported.")
}

fn is_private_v4(address: Ipv4Addr) -> bool {
    address.is_loopback()
        || address.is_private()
        || address.is_link_local()
        || address.is_unspecified()
        || address.is_broadcast()
        || address.is_documentation()
        || address.octets()[0] == 0
}

fn is_private_v6(address: Ipv6Addr) -> bool {
    if let Some(mapped) = address.to_ipv4_mapped() {
        return is_private_v4(mapped);
    }
    address.is_loopback()
        || address.is_unspecified()
        || address.is_unique_local()
        || address.is_unicast_link_local()
}

/// Host shown in the source summary.
pub fn host_label(url: &Url) -> String {
    url.host_str().unwrap_or_default().to_string()
}

/// Best-effort display title from the URL path (file stem) when the engine has
/// not reported one. Never fabricates media metadata.
pub fn title_from_url(url: &Url) -> String {
    let last_segment = url
        .path_segments()
        .and_then(|mut segments| segments.rfind(|segment| !segment.is_empty()))
        .unwrap_or_default();
    let decoded = percent_decode_str(last_segment).decode_utf8_lossy();
    let stem = decoded.split('.').next().unwrap_or(&decoded);
    let cleaned = sanitize_component(stem);
    if cleaned.is_empty() {
        "Untitled download".to_string()
    } else {
        cleaned
    }
}

/// Strips path separators and characters that are invalid on Windows/macOS,
/// collapses whitespace and caps the length.
pub fn sanitize_component(raw: &str) -> String {
    let mut cleaned = String::with_capacity(raw.len());
    let mut last_was_space = false;

    for ch in raw.chars() {
        let mapped = match ch {
            '/' | '\\' | ':' | '*' | '?' | '"' | '<' | '>' | '|' => ' ',
            other if other.is_control() => ' ',
            other => other,
        };
        if mapped == ' ' {
            if !last_was_space && !cleaned.is_empty() {
                cleaned.push(' ');
                last_was_space = true;
            }
        } else {
            cleaned.push(mapped);
            last_was_space = false;
        }
    }

    let trimmed = cleaned.trim().trim_end_matches('.').trim();
    trimmed
        .chars()
        .take(MAX_STEM_LENGTH)
        .collect::<String>()
        .trim_end()
        .to_string()
}

/// `<title>.<extension>` with both parts sanitized by the caller's data.
pub fn output_name(title: &str, container: &str) -> String {
    let mut stem = sanitize_component(title);
    if stem.is_empty() {
        stem = "Untitled download".to_string();
    }
    let extension: String = container
        .trim()
        .trim_start_matches('.')
        .chars()
        .filter(char::is_ascii_alphanumeric)
        .take(8)
        .collect::<String>()
        .to_lowercase();

    if extension.is_empty() {
        stem
    } else {
        format!("{stem}.{extension}")
    }
}

/// Stored title for an output filename (extension removed).
pub fn title_from_output_name(name: &str) -> String {
    let stem = name.rsplit_once('.').map(|(stem, _)| stem).unwrap_or(name);
    let cleaned = sanitize_component(stem);
    if cleaned.is_empty() {
        "Untitled download".to_string()
    } else {
        cleaned
    }
}

/// Lowercase, validated extension of an output filename.
pub fn extension_of(name: &str) -> Option<String> {
    let (_, extension) = name.rsplit_once('.')?;
    let extension = extension.trim().to_lowercase();
    if extension.is_empty() || !extension.chars().all(|c| c.is_ascii_alphanumeric()) {
        return None;
    }
    Some(extension)
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::error::ErrorCode;

    #[test]
    fn accepts_public_http_and_https_links() {
        assert!(validate("https://media.example.org/alpine-escape.mp4").is_ok());
        assert!(validate("  http://cdn.example.com/file.webm  ").is_ok());
        assert!(validate("https://93.184.216.34/video.mp4").is_ok());
    }

    #[test]
    fn rejects_other_schemes() {
        let error = validate("ftp://example.com/file.mp4").expect_err("ftp is rejected");
        assert_eq!(error.code, ErrorCode::UnsupportedScheme);
        let error = validate("file:///Users/me/movie.mp4").expect_err("file is rejected");
        assert_eq!(error.code, ErrorCode::UnsupportedScheme);
    }

    #[test]
    fn rejects_embedded_credentials() {
        let error = validate("https://user:secret@example.com/file.mp4")
            .expect_err("credentials are rejected");
        assert_eq!(error.code, ErrorCode::InvalidUrl);
    }

    #[test]
    fn rejects_local_and_private_hosts() {
        for raw in [
            "http://localhost/file.mp4",
            "http://app.localhost/file.mp4",
            "http://printer.local/file.mp4",
            "http://service.internal/file.mp4",
            "http://metadata.google.internal/latest",
            "http://127.0.0.1/file.mp4",
            "http://10.0.0.8/file.mp4",
            "http://192.168.1.20/file.mp4",
            "http://172.16.4.2/file.mp4",
            "http://169.254.1.1/file.mp4",
            "http://[::1]/file.mp4",
            "http://[fd00::1]/file.mp4",
            "http://[::ffff:127.0.0.1]/file.mp4",
        ] {
            let error = validate(raw).expect_err(raw);
            assert_eq!(error.code, ErrorCode::BlockedHost, "{raw}");
        }
    }

    #[test]
    fn classifies_resolved_addresses() {
        assert!(is_private_ip("127.0.0.1".parse().expect("ip")));
        assert!(is_private_ip("10.0.0.1".parse().expect("ip")));
        assert!(is_private_ip("192.168.1.3".parse().expect("ip")));
        assert!(is_private_ip("::1".parse().expect("ip")));
        assert!(!is_private_ip("93.184.216.34".parse().expect("ip")));
        assert!(!is_private_ip(
            "2606:2800:220:1:248:1893:25c8:1946".parse().expect("ip")
        ));
    }

    #[test]
    fn rejects_empty_or_overlong_input() {
        assert_eq!(
            validate("   ").expect_err("empty").code,
            ErrorCode::InvalidUrl
        );
        let long = format!("https://example.com/{}", "a".repeat(MAX_URL_LENGTH));
        assert_eq!(
            validate(&long).expect_err("long").code,
            ErrorCode::InvalidUrl
        );
    }

    #[test]
    fn derives_a_safe_display_title() {
        let url =
            validate("https://media.example.org/path/Alpine%20escape.mp4").expect("valid url");
        assert_eq!(title_from_url(&url), "Alpine escape");
        assert_eq!(host_label(&url), "media.example.org");

        let bare = validate("https://media.example.org/").expect("valid url");
        assert_eq!(title_from_url(&bare), "Untitled download");
    }

    #[test]
    fn sanitizes_components_and_output_names() {
        assert_eq!(sanitize_component("  bad/name:*?\"<>|  "), "bad name");
        assert_eq!(sanitize_component("...."), "");
        assert_eq!(sanitize_component("A".repeat(300).as_str()).len(), 120);
        assert_eq!(
            output_name("Alpine escape — Official film", ".MP4"),
            "Alpine escape — Official film.mp4"
        );
        assert_eq!(output_name("", "mp3"), "Untitled download.mp3");
        assert_eq!(title_from_output_name("Alpine escape.mp4"), "Alpine escape");
        assert_eq!(extension_of("Alpine escape.MP4").as_deref(), Some("mp4"));
        assert_eq!(extension_of("no-extension"), None);
    }
}
