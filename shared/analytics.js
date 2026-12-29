// Cookieless page-view counts (Vercel Web Analytics), production host only.
// Only the page path is sent: queries and fragments can hold searches and saved filters.
(function () {
  "use strict";
  var KEY = "clt-no-analytics";
  function optedOut() { try { return localStorage.getItem(KEY) === "1"; } catch (e) { return false; } }
  function signalled() { return navigator.globalPrivacyControl === true || navigator.doNotTrack === "1"; }
  function start() {
    if (location.hostname !== "www.corplawtracker.com" || optedOut() || signalled()) return;
    window.va = window.va || function () { (window.vaq = window.vaq || []).push(arguments); };
    window.va("beforeSend", function (event) {
      if (optedOut()) return null;
      var url = new URL(event.url);
      return Object.assign({}, event, { url: url.origin + url.pathname });
    });
    var script = document.createElement("script");
    script.defer = true;
    script.src = "/_vercel/insights/script.js";
    document.head.appendChild(script);
  }
  function control() {
    var button = document.getElementById("analytics-choice"), status = document.getElementById("analytics-status");
    if (!button || !status) return;
    function show() {
      var off = optedOut();
      button.textContent = off ? "Allow visit counting in this browser" : "Stop visit counting in this browser";
      status.textContent = off ? "Visit counting is off in this browser." : signalled() ? "Visit counting is off because your browser sends a privacy signal." : "Visit counting is on in this browser.";
    }
    button.hidden = false;
    button.addEventListener("click", function () {
      try { if (optedOut()) localStorage.removeItem(KEY); else localStorage.setItem(KEY, "1"); show(); }
      catch (e) { status.textContent = "Your browser blocked saving this choice."; }
    });
    show();
  }
  start();
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", control); else control();
})();
