
// Windows desktop-widget presentation (Electron passes ?widget=1).
if (new URLSearchParams(window.location.search).has("widget")) {
  document.body.classList.add("widget-mode");
}
