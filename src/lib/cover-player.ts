/** Turns the cover list into a playlist for one privacy-enhanced YouTube player, loaded on first click. */
export function enhanceCoverPlayer(): void {
  const root = document.querySelector<HTMLElement>('[data-cover-player]');
  const stage = root?.querySelector<HTMLElement>('[data-stage]');
  const screen = root?.querySelector<HTMLElement>('[data-screen]');
  const nowTitle = root?.querySelector<HTMLElement>('[data-now-title]');
  const nowArtist = root?.querySelector<HTMLElement>('[data-now-artist]');
  const nowLink = root?.querySelector<HTMLAnchorElement>('[data-now-link]');
  if (!root || !stage || !screen || !nowTitle || !nowArtist || !nowLink) return;

  const rows = [...root.querySelectorAll<HTMLAnchorElement>('[data-cover]')];

  function play(row: HTMLAnchorElement) {
    const { cover, title = '', artist = '', colours } = row.dataset;
    // haze.ts watches this attribute and turns the whole background to the song's colours.
    if (colours) root!.dataset.palette = colours;

    const iframe = document.createElement('iframe');
    iframe.src = `https://www.youtube-nocookie.com/embed/${cover}?autoplay=1&rel=0`;
    iframe.title = `${title}，${artist}`;
    iframe.allow = 'autoplay; encrypted-media; picture-in-picture; fullscreen';
    iframe.allowFullscreen = true;
    screen!.replaceChildren(iframe);
    stage!.classList.add('is-playing');

    nowTitle!.textContent = title;
    nowArtist!.textContent = artist;
    nowLink!.href = row.href;
    for (const other of rows) other.removeAttribute('aria-current');
    row.setAttribute('aria-current', 'true');
    return iframe;
  }

  // Modified clicks (new tab, etc.) open YouTube as usual.
  const isPlainClick = (event: MouseEvent) =>
    event.button === 0 && !event.metaKey && !event.ctrlKey && !event.shiftKey;

  for (const row of rows) {
    row.addEventListener('click', (event) => {
      if (!isPlainClick(event)) return;
      event.preventDefault();
      play(row);
    });
  }

  root
    .querySelector<HTMLAnchorElement>('[data-play-latest]')
    ?.addEventListener('click', (event) => {
      if (!isPlainClick(event) || !rows[0]) return;
      event.preventDefault();
      // The clicked link is gone now, so keep keyboard focus on what replaced it.
      play(rows[0]).focus();
    });
}
