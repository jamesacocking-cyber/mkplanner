// The typing games' cards on typing.html. The games themselves are listed in src/nav.js.
const games = window.TYPING_GAMES ?? [];
document.getElementById('games').hidden = !games.length;
document.getElementById('gameCards').append(...games.map(({ id, href, name, blurb }) => {
  const card = document.createElement('a');
  card.className = 'ty-game';
  card.href = href;
  const picture = document.createElement('img');
  picture.src = `src/img/games/${id}.png`;
  picture.alt = '';
  picture.width = 640;
  picture.height = 360;
  picture.loading = 'lazy';
  const title = document.createElement('h3');
  title.textContent = name;
  const text = document.createElement('p');
  text.textContent = blurb;
  card.append(picture, title, text);
  return card;
}));
