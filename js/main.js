(function () {
  "use strict";

  function boot() {
    if (!window.Isotope || !window.Isotope.Game) return;
    window.Isotope.instance = new window.Isotope.Game();
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", boot);
  } else {
    boot();
  }
})();
