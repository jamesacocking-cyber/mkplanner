// The typing games' Full screen button.

/**
 * Show a game on the whole screen when the button is pressed. `change(on)` runs after going in and
 * after coming out, which is up to the browser: Esc, or a swipe on a phone. The button stays away
 * where the browser can't do it.
 */
export function fullScreen(button, game, change) {
  button.hidden = !document.fullscreenEnabled;
  button.addEventListener('click', () => {
    game.requestFullscreen({ navigationUI: 'hide' }).catch(() => { button.hidden = true; });
  });
  document.addEventListener('fullscreenchange', () => change(document.fullscreenElement === game));
}
