(() => {
  if (!('serviceWorker' in navigator)) return;

  const CHECK_INTERVAL = 15 * 60 * 1000;
  let registration = null;

  // coaching-studio.js already saves its sessionStorage draft on form input/change.
  // Dispatch those events and flush the pending debounced write when leaving the page.
  function preserveStudioDraft() {
    const form = document.getElementById('whatsappTrainingForm');
    if (!form) return;
    const nativeSetTimeout = window.setTimeout;
    let flush;
    window.setTimeout = function (callback, delay, ...args) {
      if (typeof callback === 'function' && delay === 350 && String(callback).includes('sessionStorage.setItem')) {
        flush = () => callback(...args);
      }
      return nativeSetTimeout.call(window, callback, delay, ...args);
    };
    try {
      form.dispatchEvent(new Event('input', { bubbles: true }));
    } finally {
      window.setTimeout = nativeSetTimeout;
    }
    if (flush) flush();
  }

  function checkForUpdate() {
    if (registration && document.visibilityState !== 'hidden') registration.update().catch(() => {});
  }

  function watchRegistration(reg) {
    registration = reg;
    // Let the browser activate the waiting worker once its previous clients close.
    // Open pages keep running, including any forms the user is filling in.
    checkForUpdate();
    window.setInterval(checkForUpdate, CHECK_INTERVAL);
  }

  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'hidden') preserveStudioDraft();
    else checkForUpdate();
  });
  window.addEventListener('pagehide', preserveStudioDraft);

  const register = () => {
    // The release query bypasses old CDN entries. Update checks also bypass
    // the browser's HTTP cache for the worker and any imported scripts.
    navigator.serviceWorker.register('/sw.js?v=20261128b', { scope: '/', updateViaCache: 'none' }).then(watchRegistration).catch(() => {
      // The site remains fully usable if the app shell is unavailable.
    });
  };
  if (document.readyState === 'complete') register();
  else window.addEventListener('load', register, { once: true });
})();
