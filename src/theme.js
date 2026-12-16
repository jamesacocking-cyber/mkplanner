// Light / dark toggle for the hub pages; shares its stored choice with the 3D viewer.
const root = document.documentElement;
const button = document.getElementById('theme');
const label = () => { button.textContent = root.dataset.theme === 'dark' ? 'Light mode' : 'Dark mode'; };
button.addEventListener('click', () => {
  const t = root.dataset.theme === 'dark' ? 'light' : 'dark';
  root.dataset.theme = t;
  try { localStorage.setItem('mkplanner-theme', t); } catch { /* storage unavailable */ }
  label();
});
label();
