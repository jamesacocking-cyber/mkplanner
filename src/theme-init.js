// Apply the saved or system theme before the page paints (shared with the 3D viewer).
(() => {
  const q = new URLSearchParams(location.search).get('theme');
  let t = q === 'dark' || q === 'light' ? q : null;
  try { t = t ?? localStorage.getItem('mkplanner-theme'); } catch {}
  t = t ?? 'dark'; // dark by default (James, 2026-12-18); the toggle's stored choice still wins
  document.documentElement.dataset.theme = t;
})();
