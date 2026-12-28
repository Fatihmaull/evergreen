/**
 * `/` — the landing page, revamp-all (Fatih, 2026-11-30).
 *
 * Same copy, numbers and capture as the page it replaces; the layout is the
 * Customer.io structure Fatih approved in the preview. What is new is only
 * presentation, plus what he asked for by name:
 *
 * - the hero shows a real dashboard screenshot (Our contracts) over a stock
 *   photo (Unsplash photo-1522071820081, Unsplash License), not a video;
 * - a logo marquee of official marks only: Stellar, Soroban and Varial
 *   (formerly Freighter) from their own sites, the rest from Simple Icons.
 *   SCF Instawards is a text tile (fatih, 2026-12-02). Every logo links out;
 * - the four kinds of entry are links into the docs;
 * - the blue card quotes three real Stellar Indonesia posts on X, verbatim;
 * - "Evergreen on X" (fatih, 2026-12-01): a wall of our own posts, two rows
 *   drifting in opposite directions, between the cases and the closing CTA.
 *
 * B's expiry is read from `ops/crossing-schedule.json` through the build's
 * `knownEnds`, never typed here.
 */
import { dateLong, esc, fmt } from './_shared.mjs';
import { AGENTS_PAGE, ARROW, GITHUB, NPM_PACKAGE, checks, eyebrow, signInFirst } from '../site.mjs';

const B = 'CCYGO7KQ6FCAZBZAUWAPCAX4RBDIPZK4BJR2KGKISEIGARTJPB7KLTTQ';
const IMG = '/assets/site';

export const meta = {
  title: 'Evergreen · Soroban contract rent, watched and extended',
  description:
    'Soroban contract state expires on a schedule nobody is watching. Evergreen reports what expires first, what it costs, and what fails with it.',
  active: '/',
  layout: 'site',
};

const PLUS =
  '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" aria-hidden="true"><path d="M5 12h14M12 5v14"/></svg>';

/** Real marks only. `text` is shown beside a square icon; wordmarks need none. */
const LOGOS_1 = [
  { file: 'stellar.svg', alt: 'Stellar', href: 'https://stellar.org' },
  {
    file: 'soroban.svg',
    alt: 'Soroban',
    href: 'https://developers.stellar.org/docs/build/smart-contracts',
  },
  { file: 'varial.svg', alt: 'Varial, formerly Freighter', href: 'https://varialwallet.com' },
  { alt: 'SCF Instawards', text: 'SCF Instawards', href: 'https://communityfund.stellar.org' },
  { file: 'si-rust.svg', alt: 'Rust', text: 'Rust', href: 'https://rust-lang.org' },
];
const LOGOS_2 = [
  { file: 'si-github.svg', alt: 'GitHub', text: 'GitHub', href: GITHUB },
  {
    file: 'si-githubactions.svg',
    alt: 'GitHub Actions',
    text: 'GitHub Actions',
    href: `${GITHUB}/actions`,
  },
  { file: 'si-npm.svg', alt: 'npm', text: 'npm', href: NPM_PACKAGE },
  { file: 'si-nodedotjs.svg', alt: 'Node.js', text: 'Node.js', href: 'https://nodejs.org' },
  {
    file: 'si-cloudflare.svg',
    alt: 'Cloudflare',
    text: 'Cloudflare',
    href: 'https://cloudflare.com',
  },
  { file: 'si-resend.svg', alt: 'Resend', text: 'Resend', href: 'https://resend.com' },
];

function marquee(logos, reverse = false) {
  const cells = (hidden) =>
    logos
      .map(
        (l) =>
          `<a class="logo${l.file ? '' : ' txt'}" href="${l.href}" target="_blank" rel="noopener" title="${l.alt}"${hidden ? ' tabindex="-1"' : ''}>${l.file ? `<img ${l.text ? 'class="ic" ' : ''}src="${IMG}/${l.file}" alt="${l.alt}" />` : ''}${l.text ? `<span${l.file ? '' : ` aria-label="${l.alt}"`}>${l.text}</span>` : ''}</a>`,
      )
      .join('');
  // Two identical tracks make the loop seamless; the second is hidden from screen readers.
  const track = (hidden) =>
    `<div class="track"${hidden ? ' aria-hidden="true"' : ''}>${cells(hidden)}${cells(true)}</div>`;
  return `<div class="mq${reverse ? ' rev' : ''}">${track(false)}${track(true)}</div>`;
}

/** The posts, quoted word for word. */
const POSTS = [
  {
    date: '23 Oct',
    meta: '@Indo_Stellar · 23 Oct 2026',
    quote:
      'What if you could know which Soroban contracts are about to expire before they fail? @evergreenTTL helps developers identify expiring contracts and the entries affected by them on Stellar testnet. Open source and built with support from the SCF Instawards program 🌱',
    url: 'https://x.com/Indo_Stellar/status/2113585465790283974',
    link: 'Read the post on X',
    img: 'x1.jpg',
    alt: 'Evergreen walkthrough video, quoted in the post',
  },
  {
    date: '19 Oct',
    meta: '@Indo_Stellar · 19 Oct 2026',
    quote: 'Evergreen makes it easier to check and extend Soroban contracts on Stellar.',
    url: 'https://x.com/Indo_Stellar/status/2112189745162072286',
    link: 'Read the post on X',
    img: 'hero-real.jpg',
    alt: 'The Evergreen dashboard',
  },
  {
    date: '17 Nov',
    meta: '@Indo_Stellar · Article · 17 Nov 2026',
    quote:
      'Build Continue: Meet the 3 Indonesian Projects Funded in November Instawards. The Stellar Development Foundation has funded 3 projects from the Stellar Ambassador Indonesia community through Build Continue, $15,000 in total.',
    url: 'https://x.com/Indo_Stellar/status/2122668541472391678',
    link: 'Read the article on X',
    img: 'x3.jpg',
    alt: 'Article cover: Build Continue, Meet the 3 Indonesian Projects Funded in November Instawards',
  },
];

/**
 * Evergreen on X (fatih, 2026-12-01): our own posts only, in the order he
 * listed them. Row 1 is the first five, row 2 the last five. Text is the
 * post's, word for word. Media are the posts' own thumbnails; the YouTube
 * card reuses the dashboard screenshot.
 */
const X_POSTS = [
  {
    url: 'https://x.com/evergreenTTL/status/2111054210859213282',
    date: '16 Oct 2026',
    text: 'A walkthrough of Evergreen on Stellar testnet: scan a contract, see what expires first, and extend it. You need no key and no account to scan. evergreen-stellar.pages.dev',
    video: true,
    img: 'xp-2111054210859213282.jpg',
    row: 1,
  },
  {
    url: 'https://x.com/evergreenTTL/status/2111094124439077166',
    date: '16 Oct 2026',
    text: "Your Soroban contract expires. You just don't know when.\n\nEvergreen reads what expires first, and what fails with it. Open source, Stellar testnet only. An SCF Instaward project. Thanks @Indo_Stellar and @StellarOrg.\n\nevergreen-stellar.pages.dev",
    video: true,
    img: 'xp-2111094124439077166.jpg',
    row: 1,
  },
  {
    url: 'https://x.com/evergreenTTL/status/2118166095362506809',
    date: '5 Nov 2026',
    text: 'Ready to manage your smart contract TTL?\n\ntry: evergreen-stellar.pages.dev\n#Stellar #soroban',
    video: false,
    img: null,
    row: 1,
    quote: {
      user: 'Stellar Indonesia',
      handle: 'Indo_Stellar',
      text: '🇮🇩 Stellar Ambassador Indonesia Weekly Call\n\nSharing updates, discussing challenges, and showcasing the projects our community members are building on Stellar, including @evergreenTTL \n\nBuilding together and sharing progress across the Stellar community.\n\n@BuildOnStellar https://t.co/F6Gh5RDY4E',
    },
  },
  {
    url: 'https://x.com/evergreenTTL/status/2117393940630663256',
    date: '2 Nov 2026',
    text: 'If a contract’s code expires, every contract instance built on it goes down too. That’s the blast radius. The Evergreen dashboard shows what’s still alive and what’s archived, plus TTL charts and warnings.\n\ndashboard blast radius:\nevergreen-stellar.pages.dev/dashboard/blas…\n\n#Stellar #Evergreen',
    video: true,
    img: 'xp-2117393940630663256.jpg',
    row: 1,
  },
  {
    url: 'https://youtu.be/MIv26uSiOAQ',
    date: null,
    text: 'The full Evergreen demo: scan a contract, see what expires first, and extend it on Stellar testnet.',
    video: true,
    img: 'hero-real.jpg',
    row: 1,
    youtube: true,
  },
  {
    url: 'https://x.com/evergreenTTL/status/2117394383368769763',
    date: '2 Nov 2026',
    text: 'Scan any Soroban smart contract: \nvia the CLI (evergreen scan <contract id>) or right on the website. \n\nSee remaining ledgers, the estimated expiry date, and how healthy the contract is.\n\nevergreen-stellar.pages.dev/dashboard/\n#Stellar #Soroban #Evergreen',
    video: true,
    img: 'xp-2117394383368769763.jpg',
    row: 2,
  },
  {
    url: 'https://x.com/evergreenTTL/status/2127426080734613517',
    date: '30 Nov 2026',
    text: 'Evergreen now lives at useevergreen.dev\n\nThe dashboard is at useevergreen.dev/dashboard/. The old address, evergreen-stellar.pages.dev, redirects here.\n\nTestnet only.',
    video: false,
    img: 'xp-2127426080734613517.jpg',
    row: 2,
  },
  {
    url: 'https://x.com/evergreenTTL/status/2113466529601986918',
    date: '23 Oct 2026',
    text: 'scan --cost estimates the rent before you extend anything. evergreen-stellar.pages.dev/docs/cli/scan/',
    video: false,
    img: 'xp-2113466529601986918.jpg',
    row: 2,
  },
  {
    url: 'https://x.com/evergreenTTL/status/2112750851676918083',
    date: '21 Oct 2026',
    text: 'Scan a testnet contract from your terminal. It reads what expires first, and what fails with it. npm i -g @evergreen-stellar/cli',
    video: false,
    img: 'xp-2112750851676918083.jpg',
    row: 2,
  },
  {
    url: 'https://x.com/evergreenTTL/status/2117394948983337134',
    date: '2 Nov 2026',
    text: 'How to extend contract TTL from the CLI: without submit it’s only a simulation (preview), with submit it actually executes. Never paste your private key into the command. Keep it in an env variable.\n\nuse "npm i @evergreen-stellar/cli"\n#Stellar #Soroban #Evergreen',
    video: true,
    img: 'xp-2117394948983337134.jpg',
    row: 2,
  },
];

const X_HANDLE = 'evergreenTTL';
const X_PLAY =
  '<span class="xw-play" aria-hidden="true"><svg viewBox="0 0 24 24"><path d="M8 5.5v13l11-6.5z" fill="currentColor"/></svg></span>';

/** Links, handles and tags in a post's text, highlighted as X shows them. Escapes first. */
function xText(text) {
  return esc(text)
    .replace(
      /(^|[\s(])((?:[a-z0-9-]+\.)+(?:dev|app)(?:\/[^\s<]*)?)/gi,
      '$1<span class="xw-hl">$2</span>',
    )
    .replace(/(^|[\s(])([@#][A-Za-z0-9_]+)(?![\w-])/g, '$1<span class="xw-hl">$2</span>')
    .replace(/\n/g, '<br />');
}

function xCard(p, hidden) {
  const attrs = hidden ? ' aria-hidden="true" tabindex="-1"' : '';
  const sub = p.youtube ? 'YouTube · full demo' : `@${X_HANDLE} · ${esc(p.date)}`;
  const mark = p.youtube
    ? '<span class="xw-yt">YouTube</span>'
    : `<img class="xw-xl" src="${IMG}/si-x.svg" alt="" />`;
  const media = p.img
    ? `<span class="xw-mw"><img class="xw-media" src="${IMG}/${p.img}" alt="" loading="lazy" />${p.video ? X_PLAY : ''}</span>`
    : '';
  const quote = p.quote
    ? `<span class="xw-qt"><span><b>${esc(p.quote.user)}</b> <span>@${esc(p.quote.handle)}</span></span><span class="xw-qx">${esc(p.quote.text)}</span></span>`
    : '';
  const kind = p.video ? 'Video' : p.quote ? 'Quote' : 'Post';
  return `<a class="xw-card" href="${esc(p.url)}" target="_blank" rel="noopener"${attrs}>
        <span class="xw-who"><img class="xw-av" src="${IMG}/xp-avatar.jpg" alt="" /><span class="xw-nm"><b>Evergreen</b><span>${sub}</span></span>${mark}</span>
        <span class="xw-tx">${xText(p.text)}</span>${media}${quote}
        <span class="xw-ft"><span>${kind}</span><span>${p.youtube ? 'Watch on YouTube' : 'View on X'} <span aria-hidden="true">↗</span></span></span>
      </a>`;
}

/**
 * One drifting row. The five real cards come first; three hidden copies fill
 * past the widest screen so the -50% loop is seamless. Built here, not in the
 * browser, so the page needs no script for it. With reduced motion the copies
 * are not shown and the row scrolls.
 */
function xRow(row, reverse) {
  const posts = X_POSTS.filter((p) => p.row === row);
  const cards = [false, true, true, true]
    .map((hidden) => posts.map((p) => xCard(p, hidden)).join(''))
    .join('');
  return `<div class="xw-row${reverse ? ' rev' : ''}">${cards}</div>`;
}

export function render(ctx) {
  const b = ctx.knownEnds[B];
  if (!b || typeof b.instance !== 'number' || typeof b.endsOn !== 'string') {
    throw new Error(
      "the landing states guinea-pig B's final ledger and date; ops/crossing-schedule.json no longer carries them",
    );
  }
  const command = `npx ${ctx.cli.packageName}@${ctx.cli.version} scan <contract-id>`;

  // fatih, 2026-12-24: "Install the CLI" is one button that opens two choices
  // on hover or focus, For agents and For humans; on a phone, or any screen
  // without hover, it is two separate buttons. Both are plain links, so the
  // choices work with JavaScript off; the script only adds aria-expanded,
  // Escape and the arrow key.
  const HUMANS = '/docs/quickstart/';
  const install = `<div class="inst" id="inst"><button type="button" class="btn s ib" aria-haspopup="true" aria-expanded="false" aria-controls="inst-menu">Install the CLI <svg class="chev" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="M7 10l5 5 5-5"/></svg></button>
            <div class="im" id="inst-menu"><a href="${AGENTS_PAGE}"><span class="t">For agents</span><span class="d">MCP server, Skill and Stellar CLI plugin</span></a><a href="${HUMANS}"><span class="t">For humans</span><span class="d">The evergreen CLI in your terminal</span></a></div></div>
          <a class="btn s i2" href="${AGENTS_PAGE}">Install for agents <span aria-hidden="true">→</span></a><a class="btn s i2" href="${HUMANS}">Install for humans <span aria-hidden="true">→</span></a>`;

  const hero = `<section class="hero" data-tone="dark"><div class="c">
        <div class="hcopy"><h1>Your contract expires. You just don't know when.</h1>
          <p class="sub">Soroban state runs on a timer measured in ledgers, about five seconds each, and nothing tells you it is running out.</p>
          <div class="cta"><a class="btn p" href="${signInFirst()}">Open dashboard <span aria-hidden="true">→</span></a>${install}</div>
          ${checks(['No key and no account to scan', 'Testnet and mainnet', 'Public on GitHub under MIT'])}
        </div>
        <div class="shot"><div class="glass"><div class="photo" style="background-image:url(${IMG}/stock-office.jpg)">
          <div class="app"><img src="${IMG}/hero-real.jpg" alt="The Evergreen dashboard overview: the contract that ends first, autopilot on, allowance left, and recent autopilot extends" /></div>
          <span class="cred">Photo: Unsplash</span>
        </div></div></div>
      </div></section>`;

  const logos = `<div class="rails"><section style="border-top:0">${marquee(LOGOS_1, true)}<div class="band">Built for <b>Stellar</b>, funded by an <b>SCF Instawards</b> grant.</div>${marquee(LOGOS_2)}</section>`;

  const thesis = `<section class="stmt"><div class="c">${eyebrow('The thesis')}
          <p class="big"><span class="a">One entry.</span> Every contract built from <span class="b2">that Wasm</span>. They <span class="d">fail together</span>.</p></div>
        <div class="thesis">
          <div class="txt">
            <p>Soroban keeps a contract's compiled code in a ledger entry of its own, and every contract deployed from that same code points at that one entry. So a contract's own state can be healthy until December while the code it runs expires in October — and an archived code entry stops every contract built from it until something pays to restore it.</p>
            <p>The real expiry is therefore the earliest entry, which is rarely the obvious one, and it is shared by every contract built from the same Wasm. That is the failure this exists to catch: a fleet of contracts reported healthy right up until they stop together.</p>
            <a class="lk" href="${signInFirst('/dashboard/blast-radius/')}">${ARROW}See it on our three contracts</a>
          </div>
          <div class="fig"><p class="l">of the rent</p><p class="v">98%</p><p>is that one shared code entry — 8,116,648 of 8,264,289 stroops, across all four of guinea-pig A's entries. Scanning only its instance and code, the same entry is 99%: identical rent, different denominator. The scope travels with the number.</p></div>
        </div>
      </section>`;

  const caps = [
    {
      img: 'scanner.jpg',
      title: 'Scan',
      body: "Read a contract's entries through Soroban RPC: what remains, what expires first, what it costs to keep alive, and whether the code entry is shared — or whether that cannot be determined.",
      label: 'Contract scanner',
      // Scanning needs no account, so this one does not go through sign-in.
      href: '/dashboard/scanner/',
    },
    {
      img: 'contracts.jpg',
      title: 'Watch',
      body: 'Each entry you <a href="/docs/engine/config/">configure</a> is read against two thresholds: seven days for a warning, one day to act. Email alerts go out today when autopilot is refused and on every Extend now; the email for those thresholds is written but not sent yet.',
      label: 'Watchlist',
      href: signInFirst('/dashboard/contracts/'),
    },
    {
      img: 'allowance.jpg',
      title: 'Extend',
      body: 'Evergreen has no authority over your contract. Extending a TTL needs no permission from anyone — it is a property of the chain, not a promise from us. It can pay rent, and nothing else.',
      label: 'Allowance',
      href: signInFirst('/dashboard/allowance/'),
    },
    {
      img: 'blast-radius.jpg',
      title: 'Blast radius',
      body: 'Contracts built from one Wasm share one code entry. When it expires, they all stop.',
      label: 'Open Blast radius',
      href: signInFirst('/dashboard/blast-radius/'),
    },
    {
      img: 'decay.jpg',
      title: 'TTL decay',
      body: 'One of ours expired, and we watched it happen.',
      label: 'The recorded decay, dot by dot',
      href: signInFirst('/dashboard/decay/'),
    },
  ];
  const accordion = caps
    .map(
      (c, i) =>
        `<div class="it${i === 0 ? ' open' : ''}"><img src="${IMG}/${c.img}" alt="" loading="lazy" /><span class="pb">${PLUS}</span>
          <div><h3>${c.title}</h3><p><span>${c.body}</span></p><a class="lk" href="${c.href}">${ARROW}${c.label}</a></div></div>`,
    )
    .join('');
  const how = `<section class="cap pad" style="padding-bottom:0"><div class="c">
        <div class="head"><div>${eyebrow('How it works')}<h2>Scan, watch, extend</h2></div><a class="lk r" href="/docs/">${ARROW}CLI reference</a></div></div>
        <div class="acc">${accordion}</div>
      </section>`;

  // fatih, 2026-12-24: Landing A, right after How it works. End dates, not a
  // countdown: a date only moves when someone extends, so a committed read
  // cannot age into a wrong number of days. The page itself reads live.
  const wt = ctx.watchtower;
  const dateShort = (iso) => {
    const d = new Date(iso);
    return `${d.getUTCDate()} ${d.toLocaleString('en-GB', { month: 'short', timeZone: 'UTC' })} ${d.getUTCFullYear()}`;
  };
  const live = wt.board.filter((l) => l.state === 'live');
  const longest = Math.max(1, ...live.map((l) => l.remainingLedgers));
  const boardRows = wt.board
    .slice(0, 6)
    .map((l) => {
      const pct =
        l.state === 'live' ? Math.max(2, Math.round((l.remainingLedgers / longest) * 100)) : 0;
      const when =
        l.state === 'live' && l.endsAt
          ? `~${dateShort(l.endsAt)}`
          : l.state === 'expired'
            ? 'archived'
            : 'not read';
      return `<li><div><b>${esc(l.name)}</b><span>${esc(l.protocol)} · ${esc(l.kind)}</span></div><span class="wtb${l.state === 'expired' ? ' x' : ''}" aria-hidden="true"><span style="width:${pct}%"></span></span><span class="mono d">${esc(when)}</span></li>`;
    })
    .join('');
  const watch = `<section class="wtl" data-tone="dark" aria-labelledby="wtl-h"><div class="c g">
        <div>${eyebrow('Watchtower')}<h2 id="wtl-h">The contracts Stellar DeFi runs on, watched in public.</h2>
          <p class="lede">Lending pools, routers and vaults run on the same timer as yours. Watchtower reads ${esc(fmt(wt.board.length))} of them from mainnet, from Blend, Soroswap, Aquarius, DeFindex and Circle, and shows which entry ends first.</p>
          <div class="cta"><a class="btn p" href="/dashboard/watchtower/">Open the Watchtower <span aria-hidden="true">→</span></a><a class="btn s" href="/dashboard/scanner/?network=mainnet">Scan your own contract <span aria-hidden="true">→</span></a></div></div>
        <div class="board"><div class="hd"><span>Ends first</span><span class="mono">mainnet · ledger ${esc(fmt(wt.observedAtLedger))}</span></div>
          <ol>${boardRows}</ol>
          <p class="note">Read from mainnet on ${esc(dateLong(wt.capturedAt.slice(0, 10)))}. Dates are estimates at about five seconds a ledger, and move only when a team extends. The Watchtower reads live.</p></div>
      </div></section>`;

  // fatih, 2026-12-24: the agent kit, right after the Watchtower band. Claims
  // only what the kit does: read-only tools, unsigned extends, no key.
  const agentKit = [
    {
      t: 'MCP server',
      d: '<span class="mono">scan</span>, <span class="mono">cost</span> and <span class="mono">watchtower</span> for Claude Code, Cursor or any MCP client. Read-only, testnet or mainnet.',
      to: `${AGENTS_PAGE}#mcp`,
    },
    {
      t: 'Agent Skill',
      d: 'When an extend is worth suggesting, how to read a scan honestly, and the rule to show ledgers and cost first.',
      to: `${AGENTS_PAGE}#skill`,
    },
    {
      t: 'Stellar CLI plugin',
      d: '<span class="mono">stellar evergreen scan &lt;id&gt;</span>, for agents that already drive the Stellar CLI.',
      to: `${AGENTS_PAGE}#plugin`,
    },
    {
      t: 'Unsigned extend',
      d: '<span class="mono">extend --build-only</span> prepares the transaction. The payer signs it in their own wallet.',
      to: `${AGENTS_PAGE}#extend`,
    },
  ]
    .map(
      (k) => `<a href="${k.to}"><h3>${k.t}</h3><p>${k.d}</p><span class="go">${ARROW}</span></a>`,
    )
    .join('');
  const agents = `<section class="pad akit" id="agents"><div class="c">
        <div class="head"><div>${eyebrow('For AI agents')}<h2>Your agent can watch TTL too. It never holds a key.</h2>
          <p class="lede">Evergreen ships an MCP server, an agent Skill and a Stellar CLI plugin. Agents read the chain and prepare extends; a person signs.</p></div>
          <a class="lk r" href="${AGENTS_PAGE}">${ARROW}Set up your agent</a></div>
        <div class="akg">${agentKit}</div>
      </div></section>`;

  const capture = `<section class="pad"><div class="c agent">
        <div>${eyebrow('What the tool actually prints')}<h2>What a real scan reports, and what it cannot tell</h2>
          <p class="lede">A real scan of guinea-pig A. It reports what it read, says that a single-contract scan cannot settle whether the code entry is shared, and says that storage it was not given keys for is unread.</p>
          <p class="prov">${ctx.capture.provenance}</p></div>
        <div class="r"><div class="term" tabindex="0" role="region" aria-label="Scan output">${esc(ctx.capture.text)}</div></div>
      </div></section></div>`;

  const kinds = [
    {
      name: 'instance',
      holds: "The contract's own state pointer.",
      chip: 'warn',
      word: 'archived',
      to: '#four-kinds',
    },
    {
      name: 'code',
      holds: 'The compiled Wasm. Every contract built from it shares this one entry.',
      chip: 'warn',
      word: 'archived',
      to: '#shared-code',
    },
    {
      name: 'persistent',
      holds: 'Durable stored values.',
      chip: 'warn',
      word: 'archived',
      to: '#archived-vs-deleted',
    },
    {
      name: 'temporary',
      holds: 'Disposable stored values. Gone permanently, with no restore.',
      chip: 'dead',
      word: 'deleted',
      to: '#archived-vs-deleted',
    },
  ]
    .map(
      (k) =>
        `<a class="${k.chip === 'dead' ? 'inv' : ''}" href="/docs/mental-model/${k.to}"><div class="kt"><span class="ke"><i></i>${k.name}</span><span class="go">${ARROW}</span></div>
          <div><h3>${k.holds}</h3><span class="chip ${k.chip}"><i></i>${k.word}</span></div></a>`,
    )
    .join('');
  const four = `<section class="deep" data-tone="dark"><div class="rails">
        <div class="ttl">${eyebrow('The four kinds of entry')}<a class="hl" href="/docs/mental-model/#four-kinds"><h2>Three are recoverable. One is not.</h2></a>
          <p class="lede">The shared code entry above is one of four kinds, and they do not end the same way. Which kind an entry is decides whether running out is a bill or a burial.</p></div>
        <div class="kinds">${kinds}</div>
        <p class="note"><a href="/docs/archival/">Read from the network's own configuration</a>: a temporary entry's minimum is 720 ledgers, about an hour. Our own temporary entry had 688 left when it was first sampled.</p>
      </div></section>`;

  const tabs = POSTS.map(
    (p, i) =>
      `<button type="button" role="tab" aria-selected="${i === 0}" data-i="${i}">${p.date}</button>`,
  ).join('');
  const quotes = POSTS.map(
    (p, i) =>
      `<div class="xq" data-i="${i}"${i === 0 ? '' : ' hidden'}><p class="qm" aria-hidden="true">“</p>
          <p class="quote">${p.quote}</p>
          <div class="row3"><div class="by"><img class="av2" src="${IMG}/indo-avatar.png" alt="" /><div><b>Stellar Indonesia</b><span>${p.meta}</span></div></div>
            <a class="lk" href="${p.url}">${ARROW}${p.link}</a></div></div>`,
  ).join('');
  const images = POSTS.map(
    (p, i) =>
      `<img class="xi" data-i="${i}" src="${IMG}/${p.img}" alt="${p.alt}" loading="lazy"${i === 0 ? '' : ' hidden'} />`,
  ).join('');

  const cases = `<div class="rails"><section class="pad" style="border-top:0"><div class="c">
        <div class="head"><div>${eyebrow('What it is for')}<h2>One of ours expired, and we watched it happen.</h2></div></div>
        <div class="cases">
          <div class="case c1"><div class="ph"><div class="shape"></div><img src="${IMG}/decay-real.jpg" alt="Guinea-pig B decay chart from the dashboard, recorded readings" loading="lazy" style="object-position:72% 45%" /></div>
            <div class="bd"><div class="top"><span class="badge">guinea-pig B · instance</span><div class="st"><div><b>${esc(dateLong(b.endsOn))}</b>on</div><div><b>${fmt(b.instance)}</b>at ledger</div></div></div>
              <p class="word">expired</p>
              <p class="story">Guinea-pig B was calibrated once on 5 September and then left alone — no extension, no watch, nothing keeping it alive. It declined on schedule and its instance entry is archived. Its timeline stays up after the event, because a record of what happened is evidence and not a status display.</p>
              <a class="lk who" href="${signInFirst('/dashboard/decay/evidence/')}">${ARROW}The recorded decay, dot by dot</a></div></div>
          <div class="case c2 rev xs" id="xs">
            <div class="bd">
              <div class="top"><span class="xb"><img src="${IMG}/si-x.svg" alt="" />Stellar Indonesia on X</span>
                <div class="xt" role="tablist" aria-label="Posts">${tabs}</div></div>
              ${quotes}
            </div>
            <div class="ph r"><div class="shape"></div>${images}</div>
          </div>
        </div>
      </div></section>`;

  const xwall = `<section class="xw" aria-labelledby="xw-h">
        <div class="xw-head">${eyebrow(`From @${X_HANDLE}`)}<h2 id="xw-h">Evergreen on X</h2>
          <p class="lede">Walkthroughs, the CLI and the dashboard, as we posted them.</p></div>
        <div class="xw-wall">${xRow(1, false)}${xRow(2, true)}</div>
        <div class="xw-cta"><a class="btn p" href="https://x.com/${X_HANDLE}" target="_blank" rel="noopener"><img src="${IMG}/si-x.svg" alt="" />Follow @${X_HANDLE}</a><a class="btn s" href="https://x.com/search?q=%40${X_HANDLE}&amp;f=live" target="_blank" rel="noopener">See every mention on X <span aria-hidden="true">↗</span></a></div>
      </section>`;

  const closing = `<section class="ctab"><h2>Ready to see what expires first in your Soroban contracts?</h2>
        <p class="lede">Open the dashboard, run the CLI against any contract, or read the evidence we recorded doing it. Testnet and mainnet. You need no key and no account to scan; an account is optional, and <a href="/docs/account/">what it does today</a> is written down.</p>
        <div class="cmd"><span>$ <code>${esc(command)}</code></span><button type="button" data-copy="${esc(command)}" hidden>Copy</button></div>
        <div class="row"><a class="btn p" href="${signInFirst()}">Open dashboard <span aria-hidden="true">→</span></a><a class="btn s" href="${GITHUB}">View on GitHub</a></div>
      </section></div>`;

  const carousel = `<script>
      (function () {
        var box = document.getElementById('inst');
        var b = box && box.querySelector('.ib');
        if (!b) return;
        var set = function (open) { box.classList.toggle('open', open); b.setAttribute('aria-expanded', String(open)); };
        b.addEventListener('click', function () { set(!box.classList.contains('open')); });
        box.addEventListener('mouseenter', function () { if (matchMedia('(hover: hover)').matches) set(true); });
        box.addEventListener('mouseleave', function () { set(false); });
        box.addEventListener('focusout', function (e) { if (!box.contains(e.relatedTarget)) set(false); });
        b.addEventListener('keydown', function (e) {
          if (e.key === 'ArrowDown') { e.preventDefault(); set(true); box.querySelector('.im a').focus(); }
        });
        box.addEventListener('keydown', function (e) {
          if (e.key === 'Escape' && box.classList.contains('open')) { set(false); b.focus(); }
        });
        document.addEventListener('click', function (e) { if (!box.contains(e.target)) set(false); });
      })();
      (function () {
        var w = document.getElementById('xs');
        if (!w) return;
        var i = 0, t;
        var show = function (n) {
          i = n;
          [].forEach.call(w.querySelectorAll('[data-i]'), function (e) {
            var on = +e.getAttribute('data-i') === n;
            if (e.getAttribute('role') === 'tab') e.setAttribute('aria-selected', String(on));
            else e.hidden = !on;
          });
        };
        [].forEach.call(w.querySelectorAll('.xt button'), function (b) {
          b.addEventListener('click', function () { show(+b.getAttribute('data-i')); clearInterval(t); });
        });
        if (!window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
          t = setInterval(function () { if (!w.matches(':hover')) show((i + 1) % ${POSTS.length}); }, 7000);
        }
      })();
    </script>`;

  return [
    hero,
    logos,
    thesis,
    how,
    watch,
    capture,
    agents,
    four,
    cases,
    xwall,
    closing,
    carousel,
  ].join('\n');
}
