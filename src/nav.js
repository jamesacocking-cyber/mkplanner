// Site navigation (James, 2026-12-21): an orange sidebar with a link to every page on desktop,
// and an orange top bar with a hamburger menu that drops down on phones. Loaded in each page's
// <head> (not deferred) so the layout space is reserved before the first paint; the bar itself is
// built once the page is parsed. Add a new page to PAGES below and it appears everywhere.
(() => {
  const PAGES = [
    ['index.html', 'Home'],
    ['viewer.html', '3D keycap viewer'],
    ['switches.html', 'New tactile switches'],
    ['groupbuys.html', 'Group buys'],
    ['news.html', 'Keyboard news'],
    ['planner.html', 'Build planner'],
    ['ec.html', 'EC builder'],
    ['wallpaper.html', 'Wallpapers'],
    ['typing.html', 'Typing test'],
    ['games.html', 'Typing games'],
  ];
  // The typing games. One with ready: true gets a link under Typing games here and a card on
  // games.html (src/games.js), which shows its 16:9 picture src/img/games/<id>.png.
  const GAMES = [
    {
      id: 'racer', href: 'typing-racer.html', name: 'Racer',
      blurb: 'Your typing drives the car. Slip up and you skid.',
      ready: true,
    },
    {
      id: 'shooter', href: 'typing-shooter.html', name: 'Shooter',
      blurb: 'Type the word on each enemy before it reaches you.',
      ready: true,
    },
    {
      id: 'rpg', href: 'typing-rpg.html', name: 'RPG',
      blurb: 'Words are your attacks, and accuracy lands critical hits.',
      ready: true,
    },
    {
      id: 'monsters', href: 'typing-monsters.html', name: 'Monsters',
      blurb: 'Catch wild monsters, train a team and battle, all by typing.',
      ready: true,
    },
  ];
  window.TYPING_GAMES = GAMES.filter((g) => g.ready);
  const root = document.documentElement;
  // The claude.ai copy of the 3D viewer is the viewer on its own, with no other pages to go to.
  if (window.claude) return;
  root.classList.add('has-sitenav');

  function build() {
    if (window.claude) { root.classList.remove('has-sitenav'); return; }
    const here = (location.pathname.split('/').pop() || 'index.html').toLowerCase();

    const nav = document.createElement('nav');
    nav.className = 'sitenav';
    nav.setAttribute('aria-label', 'Site');

    const bar = document.createElement('div');
    bar.className = 'sitenav-bar';
    const brand = document.createElement('a');
    brand.className = 'sitenav-brand';
    brand.href = 'index.html';
    brand.innerHTML = '<span>mkplanner</span><img src="src/img/chomp.svg" alt="" width="40" height="33">';
    const burger = document.createElement('button');
    burger.type = 'button';
    burger.className = 'sitenav-burger';
    burger.setAttribute('aria-expanded', 'false');
    burger.setAttribute('aria-controls', 'sitenav-menu');
    burger.setAttribute('aria-label', 'Menu');
    burger.innerHTML = '<span></span><span></span><span></span>';
    bar.append(brand, burger);

    const menu = document.createElement('div');
    menu.className = 'sitenav-menu';
    menu.id = 'sitenav-menu';
    const ul = document.createElement('ul');
    PAGES.forEach(([href, name], i) => {
      const li = document.createElement('li');
      const a = document.createElement('a');
      a.href = href;
      const n = document.createElement('span');
      n.className = 'n';
      n.textContent = String(i + 1).padStart(2, '0');
      a.append(n, document.createTextNode(name));
      if (href === here) a.setAttribute('aria-current', 'page');
      li.append(a);
      if (href === 'games.html' && window.TYPING_GAMES.length) {
        const games = document.createElement('ul');
        games.className = 'sitenav-sub';
        for (const game of window.TYPING_GAMES) {
          const item = document.createElement('li');
          const link = document.createElement('a');
          link.href = game.href;
          link.textContent = game.name;
          if (game.href === here) link.setAttribute('aria-current', 'page');
          item.append(link);
          games.append(item);
        }
        li.append(games);
      }
      ul.append(li);
    });
    menu.append(ul);

    // The page's light/dark toggle moves into the menu, so it is in the same place on every page.
    const foot = document.createElement('div');
    foot.className = 'sitenav-foot';
    const toggle = document.getElementById('theme');
    if (toggle) foot.append(toggle);
    menu.append(foot);

    nav.append(bar, menu);
    document.body.prepend(nav);
    root.classList.add('sitenav-ready');

    // The sidebar carries the name and mascot now, so page headers keep only the Sydney clock;
    // the big pixel title below each header still names the page.
    const h1 = document.querySelector('.top h1');
    if (h1) {
      for (const node of [...h1.childNodes]) if (!(node.nodeType === 1 && node.classList.contains('clock'))) node.remove();
      h1.classList.remove('brand');
    }
    document.querySelector('aside > header')?.classList.add('sitenav-moved'); // the 3D viewer's own header

    const setOpen = (open) => {
      nav.classList.toggle('open', open);
      burger.setAttribute('aria-expanded', String(open));
    };
    burger.addEventListener('click', () => setOpen(!nav.classList.contains('open')));
    document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && nav.classList.contains('open')) { setOpen(false); burger.focus(); } });
    document.addEventListener('click', (e) => { if (!nav.contains(e.target)) setOpen(false); });
    matchMedia('(min-width: 900px)').addEventListener('change', () => setOpen(false));
  }
  // as soon as the page is parsed; DOMContentLoaded would also wait for the page's own modules,
  // and the 3D viewer's take a while on a first visit
  if (document.readyState === 'loading') document.addEventListener('readystatechange', build, { once: true });
  else build();
})();
