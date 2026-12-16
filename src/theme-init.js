// Apply the saved or system theme before the page paints (shared with the 3D viewer).
(() => {
  const q = new URLSearchParams(location.search).get('theme');
  let t = q === 'dark' || q === 'light' ? q : null;
  try { t = t ?? localStorage.getItem('mkplanner-theme'); } catch {}
  t = t ?? (matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light');
  document.documentElement.dataset.theme = t;
})();
