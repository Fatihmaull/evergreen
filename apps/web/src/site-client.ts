/**
 * Menu, copy button, and the hero video, for the marketing shell.
 *
 * The video is not in the first HTML. The poster image is what paints, and
 * the file is attached after load unless the reader asked for reduced motion.
 * Keeping this out of an inline script is what lets the page CSP be
 * `script-src 'self'`.
 */

function bootMenu(): void {
  const nav = document.querySelector('.site-nav');
  if (!(nav instanceof HTMLElement)) return;
  const button = nav.querySelector('.site-burger');
  const panel = nav.querySelector('.site-links');
  if (!(button instanceof HTMLButtonElement) || !(panel instanceof HTMLElement)) return;

  button.hidden = false;
  nav.setAttribute('data-menu', 'closed');
  const set = (open: boolean): void => {
    nav.setAttribute('data-menu', open ? 'open' : 'closed');
    button.setAttribute('aria-expanded', String(open));
  };
  button.addEventListener('click', () => {
    set(nav.getAttribute('data-menu') !== 'open');
  });
  panel.addEventListener('click', (event) => {
    const target = event.target;
    if (target instanceof Element && target.closest('a')) set(false);
  });
  document.addEventListener('keydown', (event) => {
    if (event.key === 'Escape' && nav.getAttribute('data-menu') === 'open') {
      set(false);
      button.focus();
    }
  });

  const docs = document.querySelector('.docs-shell');
  const docsButton = docs?.querySelector('.docs-menu-button');
  if (docs instanceof HTMLElement && docsButton instanceof HTMLButtonElement) {
    docsButton.hidden = false;
    docs.setAttribute('data-docs', 'closed');
    docsButton.addEventListener('click', () => {
      const open = docs.getAttribute('data-docs') !== 'open';
      docs.setAttribute('data-docs', open ? 'open' : 'closed');
      docsButton.setAttribute('aria-expanded', String(open));
    });
  }

  if (window.matchMedia) {
    window.matchMedia('(min-width: 760px)').addEventListener('change', (event) => {
      if (event.matches) set(false);
    });
  }
}

function bootCopy(): void {
  const copy = document.querySelector('[data-copy]');
  if (!(copy instanceof HTMLButtonElement) || !navigator.clipboard) return;
  copy.hidden = false;
  copy.addEventListener('click', () => {
    const reset = (): void => {
      setTimeout(() => {
        copy.textContent = 'Copy';
        copy.classList.remove('done');
      }, 1800);
    };
    const value = copy.getAttribute('data-copy') ?? '';
    navigator.clipboard.writeText(value).then(
      () => {
        copy.textContent = 'Copied';
        copy.classList.add('done');
        reset();
      },
      () => {
        const code = document.querySelector('.command code');
        const selection = window.getSelection();
        if (code && selection) {
          const range = document.createRange();
          range.selectNodeContents(code);
          selection.removeAllRanges();
          selection.addRange(range);
        }
        copy.textContent = 'Selected';
        copy.classList.add('done');
        reset();
      },
    );
  });
}

function bootHero(): void {
  const img = document.querySelector('img.hero-media[data-video]');
  if (!(img instanceof HTMLImageElement) || !window.matchMedia) return;
  const full = img.dataset.video;
  if (!full) return;
  const small = img.dataset.small;
  const reduce = window.matchMedia('(prefers-reduced-motion: reduce)');
  const narrow = window.matchMedia('(max-width: 700px)');

  const start = (): void => {
    if (reduce.matches) return;
    if (document.querySelector('video.hero-media')) return;
    const video = document.createElement('video');
    video.className = 'hero-media';
    video.muted = true;
    video.loop = true;
    video.autoplay = true;
    video.playsInline = true;
    video.preload = 'none';
    video.poster = img.currentSrc || img.src;
    if (img.alt) video.setAttribute('aria-label', img.alt);
    video.src = small && narrow.matches ? small : full;
    img.replaceWith(video);
    void video.play().catch(() => undefined);
  };

  if (document.readyState === 'complete') start();
  else window.addEventListener('load', start, { once: true });

  reduce.addEventListener('change', () => {
    const video = document.querySelector('video.hero-media');
    if (!(video instanceof HTMLVideoElement)) {
      if (!reduce.matches) start();
      return;
    }
    if (reduce.matches) {
      video.pause();
      video.loop = false;
      return;
    }
    video.loop = true;
    void video.play().catch(() => undefined);
  });
}

bootMenu();
bootCopy();
bootHero();
