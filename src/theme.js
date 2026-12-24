// Light / dark toggle for the hub pages; shares its stored choice with the 3D viewer.
const root = document.documentElement;
const button = document.getElementById('theme');
const label = () => { button.textContent = root.dataset.theme === 'dark' ? 'Light mode' : 'Dark mode'; };
button.addEventListener('click', () => {
  const t = root.dataset.theme === 'dark' ? 'light' : 'dark';
  root.dataset.theme = t;
  try { localStorage.setItem('mkplanner-theme-v2', t); } catch { /* storage unavailable */ }
  label();
});
label();

// Sydney time: beside the page name in the header's mono style, or at the end of the slim title row.
const h1 = document.querySelector('.top h1');
const slot = document.querySelector('.pg-head .clock');
if (h1 || slot) {
  const clock = slot ?? document.createElement('span');
  clock.className = 'clock';
  const fmt = new Intl.DateTimeFormat('en-AU', { timeZone: 'Australia/Sydney', hour: 'numeric', minute: '2-digit', timeZoneName: slot ? undefined : 'short' });
  const tick = () => { clock.textContent = `Sydney, ${fmt.format(new Date()).toUpperCase()}`; };
  tick();
  setInterval(tick, 30_000);
  if (h1) (h1.querySelector('.crumb') ?? h1.lastElementChild ?? h1).after(clock);
}
