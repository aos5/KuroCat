//! Desktop WebViews may only navigate within the packaged app.
use tauri::{plugin::TauriPlugin, Url, Wry};

fn application_url(url: &Url) -> bool {
    if !url.username().is_empty() || url.password().is_some() {
        return false;
    }
    matches!(
        (url.scheme(), url.host_str(), url.port()),
        ("tauri", Some("localhost"), None) | ("http" | "https", Some("tauri.localhost"), None)
    ) || (tauri::is_dev()
        && url.scheme() == "http"
        && url.host_str() == Some("localhost")
        && url.port() == Some(1420))
}

pub fn navigation_policy() -> TauriPlugin<Wry> {
    let builder =
        tauri::plugin::Builder::new("offline").on_navigation(|_, url| application_url(url));
    #[cfg(windows)]
    let builder = builder.on_webview_ready(|view| {
        let app = tauri::Manager::app_handle(&view).clone();
        // Terminate if a view cannot enforce the resource policy.
        let failure = app.clone();
        if view
            .with_webview(move |native| {
                if install_request_filter(native).is_err() {
                    failure.exit(1);
                }
            })
            .is_err()
        {
            app.exit(1);
        }
    });
    builder.build()
}

#[cfg(windows)]
fn install_request_filter(native: tauri::webview::PlatformWebview) -> windows_core::Result<()> {
    use webview2_com::Microsoft::Web::WebView2::Win32::*;
    use webview2_com::{
        take_pwstr, NewWindowRequestedEventHandler, WebResourceRequestedEventHandler,
    };
    use windows_core::{w, Interface, PWSTR};

    unsafe {
        let web = native.controller().CoreWebView2()?;
        let env = native.environment();
        if let Ok(modern) = web.cast::<ICoreWebView2_22>() {
            modern.AddWebResourceRequestedFilterWithRequestSourceKinds(
                w!("*"),
                COREWEBVIEW2_WEB_RESOURCE_CONTEXT_ALL,
                COREWEBVIEW2_WEB_RESOURCE_REQUEST_SOURCE_KINDS_ALL,
            )?;
        } else {
            web.AddWebResourceRequestedFilter(w!("*"), COREWEBVIEW2_WEB_RESOURCE_CONTEXT_ALL)?;
        }
        let mut token = 0;
        web.add_WebResourceRequested(
            &WebResourceRequestedEventHandler::create(Box::new(move |_, args| {
                if let Some(args) = args {
                    // On URI lookup or parse failure, return a synthetic response as well.
                    let mut uri = PWSTR::null();
                    let uri_result = args.Request().and_then(|req| req.Uri(&mut uri));
                    let value = take_pwstr(uri);
                    let allowed = uri_result.is_ok()
                        && Url::parse(&value).is_ok_and(|url| {
                            application_url(&url)
                                || matches!(url.scheme(), "data" | "blob" | "about")
                                || (matches!(url.scheme(), "http" | "https")
                                    && url.host_str() == Some("ipc.localhost")
                                    && url.port().is_none()
                                    && url.username().is_empty()
                                    && url.password().is_none())
                        });
                    if !allowed {
                        let denied = env.CreateWebResourceResponse(
                            None,
                            403,
                            w!("Offline"),
                            w!("Cache-Control: no-store"),
                        )?;
                        args.SetResponse(&denied)?;
                    }
                }
                Ok(())
            })),
            &mut token,
        )?;
        web.add_NewWindowRequested(
            &NewWindowRequestedEventHandler::create(Box::new(|_, args| {
                if let Some(args) = args {
                    args.SetHandled(true)?;
                }
                Ok(())
            })),
            &mut token,
        )?;
    }
    Ok(())
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn only_packaged_document_origins_are_allowed() {
        assert!(application_url(
            &Url::parse("http://tauri.localhost/menu.html").unwrap()
        ));
        assert!(application_url(
            &Url::parse("tauri://localhost/obs.html").unwrap()
        ));
        for url in [
            "https://example.org",
            "http://tauri.localhost.example.org",
            "http://tauri.localhost:8010",
            "file:///etc/example",
            "https://example.org@tauri.localhost/",
        ] {
            assert!(!application_url(&Url::parse(url).unwrap()));
        }
    }
}
