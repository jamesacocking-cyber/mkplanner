// The cards on games.html, one for each typing game listed in src/nav.js.
document.getElementById('cards').append(...window.TYPING_GAMES.map(({ id, href, name, blurb }) => {
  const card = document.createElement('a');
  card.className = 'gm-card';
  card.href = href;
  const picture = document.createElement('img');
  picture.src = `src/img/games/${id}.png`;
  picture.alt = '';
  picture.width = 640;
  picture.height = 360;
  const title = document.createElement('h2');
  title.textContent = name;
  const text = document.createElement('p');
  text.textContent = blurb;
  card.append(picture, title, text);
  return card;
}));
document.querySelector('.wrap').classList.remove('filling');
