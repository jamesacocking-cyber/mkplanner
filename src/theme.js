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

// Sydney time beside the page name, in the header's mono style.
const h1 = document.querySelector('.top h1');
if (h1) {
  const clock = document.createElement('span');
  clock.className = 'clock';
  const fmt = new Intl.DateTimeFormat('en-AU', { timeZone: 'Australia/Sydney', hour: 'numeric', minute: '2-digit', timeZoneName: 'short' });
  const tick = () => { clock.textContent = `Sydney, ${fmt.format(new Date()).toUpperCase()}`; };
  tick();
  setInterval(tick, 30_000);
  (h1.querySelector('.crumb') ?? h1.lastElementChild ?? h1).after(clock);
}

// The page name again as a big pixel-font title under the header, like the reference's section titles.
const crumb = document.querySelector('.top h1 .crumb');
if (crumb) {
  const title = document.createElement('p');
  title.className = 'pagetitle';
  title.setAttribute('aria-hidden', 'true');
  title.textContent = crumb.textContent.replace(/^\s*\/\s*/, '');
  document.querySelector('.top').after(title);
}
