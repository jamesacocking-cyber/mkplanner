// Apply the saved or system theme before the page paints (shared with the 3D viewer).
(() => {
  const q = new URLSearchParams(location.search).get('theme');
  let t = q === 'dark' || q === 'light' ? q : null;
  try { t = t ?? localStorage.getItem('mkplanner-theme-v2'); } catch {}
  // light with black text by default (James, 2026-12-21: orange primary, black fonts; was dark from
  // 2026-12-18). The stored key changed with it so an old dark choice doesn't hide the new look.
  t = t ?? 'light';
  document.documentElement.dataset.theme = t;
})();
