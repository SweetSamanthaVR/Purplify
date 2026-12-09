'use strict';

const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { after, before, test } = require('node:test');
const { chromium } = require('playwright');
const { expect } = require('playwright/test');
const { offlineCheck, directoryCheck, findPlayingChannel, Unavailable, LayoutChanged } = require('./live-twitch.cjs');

const twitch = 'https://www.twitch.tv';
const extension = path.resolve(__dirname, '../../extension');
const countCases = [
  ['hideCurrentStreamViewerCount', '/example', ['#current-count']],
  ['hideLeftNavViewerCount', '/example', ['#side-count']],
  ['hideBrowsePageViewerAndFollowerCounts', '/directory/all', ['#category-viewers', '#category-followers', '#separator']],
  ['hideBrowseDirectoryViewerCounts', '/directory/all', ['#card-viewers']],
  ['hideOtherStreamCardViewerCounts', '/example', ['#card-viewers']],
  ['hideVideoViewCounts', '/example', ['#video-views']],
  ['hideOtherViewCounts', '/example', ['#other-views']]
];
const sidebarCases = [
  ['hideStories', '#stories'],
  ['hideLiveChannels', '#live'],
  ['hideRecommendedCategories', '#recommended'],
  ['hideViewersAlsoWatch', '#also-watch'],
  ['hideSaveYourStreak', '#streak'],
  ['hideTopNavAdFree', '#promo']
];

const channelPage = `<!doctype html>
  <style>
    #layout { display: flex; }
    #side-nav { width: 200px; }
    main { flex: 1; }
    #chat-room { width: 220px; }
  </style>
  <button id="promo">Try 1-Month Ad-Free</button><button id="search">Search</button>
  <div id="layout">
    <nav id="side-nav">
      <div id="side-count" data-a-target="side-nav-live-status">41 viewers</div>
      <div id="stories" class="storiesLeftNavSection">Stories</div>
      <div id="live" class="side-nav-section" role="group" aria-label="Live Channels">Live Channels</div>
      <div id="recommended" class="side-nav-section" role="group" aria-label="Recommended Categories">Recommended Categories</div>
      <div id="also-watch" role="group" aria-label="Example Viewers Also Watch">Viewers Also Watch</div>
      <div id="streak" role="group" aria-label="Watch Streaks at risk">Save your Streak</div>
      <div id="followed">Followed Channels</div>
      <a class="side-nav-card" href="/example">Example</a>
      <a class="side-nav-card" href="/neighbour">Neighbour</a>
    </nav>
    <main>
      <div id="current-count" data-a-target="animated-channel-viewers-count">123</div>
      <div class="video-player">Video</div>
      <div><div><p id="category-viewers" title="100 Viewers">100 Viewers</p></div>
        <div id="separator">·</div><div><p id="category-followers" title="250 Followers">250 Followers</p></div>
        <div>·</div><div id="category-tag">Category tag</div></div>
      <div id="card-viewers" class="tw-media-card-stat">79 viewers</div>
      <div id="video-views" class="tw-media-card-stat">62 views</div>
      <p id="other-views">987 views</p>
    </main>
    <aside id="chat-room"><p id="chat-message" data-a-target="chat-line-message">200 views</p></aside>
  </div>`;

let context;
let scratch;
let popupUrl;

before(async () => {
  scratch = fs.mkdtempSync(path.join(os.tmpdir(), 'purplify-features-'));
  context = await chromium.launchPersistentContext(scratch, {
    executablePath: process.env.CHROME_EXECUTABLE || chromium.executablePath(),
    headless: true,
    ignoreDefaultArgs: ['--disable-extensions'],
    args: ['--enable-unsafe-extension-debugging'],
    viewport: { width: 1280, height: 800 }
  });
  const session = await context.browser().newBrowserCDPSession();
  try {
    const { id } = await session.send('Extensions.loadUnpacked', { path: extension });
    popupUrl = `chrome-extension://${id}/popup.html`;
  } finally {
    await session.detach();
  }
});

after(async () => {
  try {
    await context?.close();
  } finally {
    if (scratch) fs.rmSync(scratch, { recursive: true, force: true, maxRetries: 3 });
  }
});

async function setup(t, fixture = () => channelPage) {
  const popup = await context.newPage();
  const page = await context.newPage();
  const errors = [];
  for (const tab of [page, popup]) tab.on('pageerror', error => errors.push(error.message));
  t.after(async () => {
    await Promise.all([page.close(), popup.close()]);
    assert.deepEqual(errors, [], 'Uncaught browser errors');
  });
  await popup.goto(popupUrl);
  await popup.evaluate(() => chrome.storage.local.clear());
  await popup.reload();
  await expect(popup.locator('#categoryList li').first()).toBeVisible();
  await page.route('**/*', route => {
    const url = new URL(route.request().url());
    if (url.protocol === 'chrome-extension:' && url.host === new URL(popupUrl).host) {
      return route.continue();
    }
    if (url.origin !== twitch || !route.request().isNavigationRequest()) return route.abort();
    const body = fixture(url.pathname);
    if (body === null) return route.fulfill({ status: 503 });
    return route.fulfill({ contentType: 'text/html', body });
  });
  return { popup, page };
}

for (const [id, pathname, selectors] of countCases) {
  test(`count filter starts off and can be toggled ${id}`, async t => {
    const { popup, page } = await setup(t);
    await page.goto(twitch + pathname);
    const control = popup.locator(`#${id}`);
    await expect(control).not.toBeChecked();
    for (const selector of selectors) await expect(page.locator(selector)).toBeVisible();
    await control.check();
    for (const selector of selectors) await expect(page.locator(selector)).toBeHidden();
    await expect(popup.locator('#hideAllViewCounts')).toHaveJSProperty('indeterminate', true);
    await expect(page.locator('#category-tag')).toBeVisible();
    await expect(page.locator('#chat-message')).toBeVisible();
    await popup.reload();
    await expect(control).toBeChecked();
    await expect(popup.locator('#hideAllViewCounts')).toHaveJSProperty('indeterminate', true);
    await control.uncheck();
    for (const selector of selectors) await expect(page.locator(selector)).toBeVisible();
  });
}

test('collaboration popovers hide the counts and dots with their respective switches', async t => {
  const viewerCount = (id, individual = true) => `<div id="${id}">
    <span class="tw-channel-status-indicator">Live</span>
    <div><span aria-hidden="true" ${individual ? 'aria-label="individual-view-count"' : ''}>42</span></div>
  </div>`;
  const { popup, page } = await setup(t, () => `<!doctype html>
    <main><strong data-a-target="animated-channel-viewers-count">84</strong></main>
    <template id="popovers">
      <div class="tw-dialog-layer">
        <div role="dialog">
          <div class="side-nav-guest-star-tooltip__body"><a href="/example">Sidebar guest</a>
            <span id="sidebar-title-status" class="tw-channel-status-indicator">Live</span>
            ${viewerCount('sidebar-guest-count')}<p>Summary mentions 2 games</p>
          </div>
        </div>
        <div role="dialog">
          <div class="side-nav-costreaming-tooltip__body"><a href="/example">Sidebar co-streamer</a>
            ${viewerCount('sidebar-costream-count', false)}
          </div>
        </div>
        <div role="dialog" aria-modal="true"><h2>Total Viewers</h2>
          <a href="/example">Stream host</a>${viewerCount('stream-host-count')}
          <a href="/another_channel">Stream guest</a>${viewerCount('stream-guest-count')}
        </div>
      </div>
    </template>`);
  await page.goto(twitch + '/example');
  const mount = () => page.locator('#popovers').evaluate(template =>
    document.body.append(template.content.cloneNode(true)));
  await mount();
  const sidebar = page.locator('#sidebar-guest-count, #sidebar-costream-count').locator('span');
  const stream = page.locator('#stream-host-count, #stream-guest-count').locator('span');
  const sidebarSetting = popup.locator('#hideLeftNavViewerCount');
  const streamSetting = popup.locator('#hideCurrentStreamViewerCount');
  await expect(sidebar.filter({ visible: true })).toHaveCount(4);
  await expect(stream.filter({ visible: true })).toHaveCount(4);

  await sidebarSetting.check();
  await expect(sidebar.filter({ visible: true })).toHaveCount(0);
  await expect(stream.filter({ visible: true })).toHaveCount(4);
  await streamSetting.check();
  await expect(stream.filter({ visible: true })).toHaveCount(0);
  await page.locator('.tw-dialog-layer').evaluate(layer => layer.remove());
  await mount();
  await expect(sidebar).toHaveCount(4);
  await expect(stream).toHaveCount(4);
  await expect(sidebar.filter({ visible: true })).toHaveCount(0);
  await expect(stream.filter({ visible: true })).toHaveCount(0);
  await expect(page.getByRole('link', { name: 'Stream host' })).toBeVisible();
  await expect(page.getByRole('link', { name: 'Sidebar guest' })).toBeVisible();
  await expect(page.locator('#sidebar-title-status')).toBeVisible();
  await expect(page.getByText('Summary mentions 2 games')).toBeVisible();

  await sidebarSetting.uncheck();
  await expect(sidebar.filter({ visible: true })).toHaveCount(4);
  await expect(stream.filter({ visible: true })).toHaveCount(0);
  await streamSetting.uncheck();
  await expect(stream.filter({ visible: true })).toHaveCount(4);
});

test('a fresh install leaves counts visible until the master switch is enabled', async t => {
  const { popup, page } = await setup(t);
  await page.goto(twitch + '/example');
  const master = popup.locator('#hideAllViewCounts');
  const selectors = ['#current-count', '#side-count', '#card-viewers', '#video-views', '#other-views'];
  await expect(master).not.toBeChecked();
  await expect(master).toHaveJSProperty('indeterminate', false);
  for (const [id] of countCases) await expect(popup.locator(`#${id}`)).not.toBeChecked();
  for (const selector of selectors) await expect(page.locator(selector)).toBeVisible();
  await master.check();
  for (const selector of selectors) await expect(page.locator(selector)).toBeHidden();
  await popup.reload();
  await page.reload();
  await expect(master).toBeChecked();
  for (const [id] of countCases) await expect(popup.locator(`#${id}`)).toBeChecked();
  for (const selector of selectors) await expect(page.locator(selector)).toBeHidden();
  await master.uncheck();
  await expect(master).not.toBeChecked();
  for (const selector of selectors) await expect(page.locator(selector)).toBeVisible();
});

for (const [id, selector] of sidebarCases) {
  test(`navigation filter applies and restores ${id}`, async t => {
    const { popup, page } = await setup(t);
    await page.goto(twitch + '/example');
    const control = popup.locator(`#${id}`);
    await expect(control).not.toBeChecked();
    await expect(page.locator(selector)).toBeVisible();
    await control.check();
    await expect(page.locator(selector)).toBeHidden();
    await expect(page.locator('#followed')).toBeVisible();
    await expect(page.locator('#search')).toBeVisible();
    await control.uncheck();
    await expect(page.locator(selector)).toBeVisible();
  });
}

test('sidebar and chat can move independently to either side of the player', async t => {
  const { popup, page } = await setup(t);
  await page.goto(twitch + '/example');
  const order = () => page.evaluate(() => ['#side-nav', 'main', '#chat-room']
    .sort((a, b) => document.querySelector(a).getBoundingClientRect().left -
      document.querySelector(b).getBoundingClientRect().left));
  const position = (name, side) => popup.locator(`input[name="${name}"][value="${side}"]`).check();
  await expect.poll(order).toEqual(['#side-nav', 'main', '#chat-room']);
  await position('sidebarPosition', 'right');
  await expect.poll(order).toEqual(['main', '#chat-room', '#side-nav']);
  await position('chatPosition', 'left');
  await expect.poll(order).toEqual(['#chat-room', 'main', '#side-nav']);
  await position('sidebarPosition', 'left');
  await expect.poll(order).toEqual(['#side-nav', '#chat-room', 'main']);
  await position('chatPosition', 'right');
  await expect.poll(order).toEqual(['#side-nav', 'main', '#chat-room']);
});

test('popup hides Recent Recaps without hiding the live channel shelf', async t => {
  const { popup, page } = await setup(t, () => `<main>
    <section><div><h2>Recent Recaps</h2></div>
      <div class="preview-card-carousel"><button>Sample recap</button></div></section>
    <section><h2>Live channels</h2><article>Sample live stream</article></section>
  </main>`);
  await page.goto(twitch + '/directory/category/art');
  const hideRecaps = popup.getByRole('checkbox', { name: 'Hide Recent Recaps' });
  const recap = page.getByRole('button', { name: 'Sample recap' });
  await expect(recap).toBeVisible();
  await hideRecaps.check();
  await expect(recap).toBeHidden();
  await expect(page.getByRole('heading', { name: 'Recent Recaps' })).toBeHidden();
  await expect(page.getByText('Sample live stream')).toBeVisible();
  await page.reload();
  await expect(recap).toBeHidden();
  await hideRecaps.uncheck();
  await expect(recap).toBeVisible();
});

test('popup adds a streamer to the hidden list, hides their sidebar card and restores it on removal', async t => {
  const { popup, page } = await setup(t);
  await page.goto(twitch + '/example');
  const form = popup.locator('#streamerForm');
  const add = async value => {
    await form.getByRole('textbox').fill(value);
    await form.getByRole('button', { name: 'Add' }).click();
  };
  const hidden = page.locator('a[href="/example"]');
  await expect(hidden).toBeVisible();
  await add('not a username');
  await expect(popup.getByText('Use only letters, numbers and underscores.')).toBeVisible();
  await add('@Example');
  await expect(hidden).toBeHidden();
  await expect(page.getByRole('link', { name: 'Neighbour' })).toBeVisible();
  await add('example');
  await expect(popup.getByText('That streamer is already hidden.')).toBeVisible();
  await popup.reload();
  const remove = popup.getByRole('button', { name: 'Remove example', exact: true });
  await remove.click();
  await expect(hidden).toBeVisible();
});

test('landscape discovery Clips reflows and channel Clips keeps its cards in place', async t => {
  const { popup, page } = await setup(t, pathname => `<!doctype html>
    <style>
      .tw-tower { display: flex; flex-wrap: wrap; width: 600px; }
      .tw-tower > div { flex: 0 0 200px; min-height: 40px; }
    </style>
    <a class="side-nav-card" href="/example">Sidebar channel</a>
    <main ${pathname.startsWith('/directory/') ? 'data-a-target="clips-scroller"' : ''}>
      <h1>Popular Clips</h1>
      <div class="tw-tower">
        <div data-a-target="clips-card-0"><div><article>
          <a data-a-target="preview-card-image-link" href="/example/clip/FirstClip">First clip</a>
          <a data-a-target="preview-card-channel-link" href="/example">Example</a>
          <a data-a-target="preview-card-clip-curator-link" href="/editor">Clipped by Editor</a>
        </article></div></div>
        <div data-a-target="clips-card-1"><div><article>
          <a data-a-target="preview-card-image-link" href="/neighbour/clip/SecondClip">Second clip</a>
          <a data-a-target="preview-card-channel-link" href="/neighbour">Neighbour</a>
        </article></div></div>
      </div>
    </main>`);
  const first = page.locator('[data-a-target="clips-card-0"]');
  const second = page.locator('[data-a-target="clips-card-1"]');
  const form = popup.locator('#streamerForm');
  await page.goto(twitch + '/directory/category/asmr/clips?range=7d');
  const firstX = (await first.boundingBox()).x;
  const secondX = (await second.boundingBox()).x;
  assert.ok(secondX > firstX);
  await form.getByRole('textbox').fill('example');
  await form.getByRole('button', { name: 'Add' }).click();
  await expect(first.locator('article')).toBeHidden();
  await expect(first).toBeHidden();
  await expect.poll(async () => (await second.boundingBox())?.x).toBe(firstX);
  await expect(page.getByRole('heading', { name: 'Popular Clips' })).toBeVisible();
  await popup.getByRole('button', { name: 'Remove example', exact: true }).click();
  await expect(first).toBeVisible();
  await expect.poll(async () => (await second.boundingBox())?.x).toBe(secondX);

  await form.getByRole('textbox').fill('example');
  await form.getByRole('button', { name: 'Add' }).click();
  await expect(first).toBeHidden();
  await page.goto(twitch + '/example/clips?range=30d');
  await expect(page.locator('.side-nav-card')).toBeHidden();
  await expect(first.locator('article')).toBeVisible();
  await expect.poll(async () => (await second.boundingBox())?.x).toBe(secondX);
});

test('discovery Clips filters hidden broadcasters and channel Clips keeps them visible', async t => {
  const portraitCard = (index, username) => `<div data-a-target="portrait-clips-card-${index}">
    <div><a href="/${username}/clip/Example${index}">Thumbnail ${index}</a></div>
    <div><a href="/${username}/clips">${username}</a></div>
  </div>`;
  const { popup, page } = await setup(t, pathname => `<!doctype html>
    <style>
      [data-a-target="portrait-clip-grid"] { display: grid; grid-template-columns: repeat(3, 200px); }
      [data-a-target^="portrait-clips-card-"] { display: flex !important; flex-direction: column; }
    </style>
    <main>
      <button id="clips" type="button">Clips</button>
      <a href="/example/clip/FeaturedClip">Unrelated clip link</a>
      <template id="portrait-grid">
        <h2>Popular Clips</h2>
        <div data-a-target="portrait-clip-grid">
          ${portraitCard(0, 'Example')}
          ${portraitCard(1, 'example')}
          ${portraitCard(2, 'neighbour')}
          <div data-a-target="portrait-clips-card-3"><a href="https://example.test/example/clip/External">External clip link</a></div>
        </div>
      </template>
    </main>
    <script>
      function mountClips() {
        document.querySelector('main').append(document.querySelector('#portrait-grid').content.cloneNode(true));
      }
      document.querySelector('#clips').addEventListener('click', () => {
        history.pushState({}, '', '/directory/category/asmr/clips?range=7d');
        mountClips();
      });
      ${pathname === '/example/clips' ? 'mountClips();' : ''}
    </script>`);
  const form = popup.locator('#streamerForm');
  await form.getByRole('textbox').fill('example');
  await form.getByRole('button', { name: 'Add' }).click();
  await expect(popup.getByRole('button', { name: 'Remove example', exact: true })).toBeVisible();
  await page.goto(twitch + '/directory/category/asmr');
  await page.getByRole('button', { name: 'Clips', exact: true }).click();
  const grid = page.locator('[data-a-target="portrait-clip-grid"]');
  const first = grid.locator('[data-a-target="portrait-clips-card-0"]');
  const second = grid.locator('[data-a-target="portrait-clips-card-1"]');
  const third = grid.locator('[data-a-target="portrait-clips-card-2"]');
  await expect(first).toHaveCount(1);
  await expect(first).toBeHidden();
  await expect(second).toBeHidden();
  const left = (await grid.boundingBox()).x;
  await expect.poll(async () => (await third.boundingBox())?.x).toBe(left);
  await expect(page.getByRole('heading', { name: 'Popular Clips' })).toBeVisible();
  await expect(page.getByRole('link', { name: 'External clip link' })).toBeVisible();
  await expect(page.getByRole('link', { name: 'Unrelated clip link' })).toBeVisible();

  const thumbnail = first.getByRole('link', { name: 'Thumbnail 0', includeHidden: true });
  await thumbnail.evaluate(link => link.setAttribute('href', '/new_owner/clip/Replacement'));
  await expect(first).toBeVisible();
  await thumbnail.evaluate(link => link.setAttribute('href', '/example/clip/Example0'));
  await expect(first).toBeHidden();

  await page.evaluate(() => {
    history.pushState({}, '', '/example/clips');
    document.querySelector('main').append(document.createElement('div'));
  });
  await expect(first).toBeVisible();
  await expect(second).toBeVisible();
  await page.goBack();
  await expect(first).toBeHidden();

  await popup.getByRole('button', { name: 'Remove example', exact: true }).click();
  await expect(first).toBeVisible();
  await expect(second).toBeVisible();
  await expect.poll(async () => (await third.boundingBox())?.x).toBe(left + 400);

  await form.getByRole('textbox').fill('example');
  await form.getByRole('button', { name: 'Add' }).click();
  await expect(first).toBeHidden();
  await page.goto(twitch + '/example/clips');
  await expect(first).toBeVisible();
});

test('category Videos filters VODs by broadcaster and leaves channel VODs visible', async t => {
  const card = (id, media, channel) => `<article id="${id}">
    <a data-a-target="preview-card-image-link" href="${media}">Watch</a>
    ${channel ? `<a data-a-target="preview-card-channel-link" href="${channel}">Broadcaster</a>` : ''}
  </article>`;
  const { popup, page } = await setup(t, pathname => {
    const channelHome = pathname === '/sample_channel';
    const slot = (id, index, contents) =>
      `<div id="${id}" ${channelHome ? '' : `data-a-target="video-tower-card-${index}"`}>${contents}</div>`;
    return `<!doctype html><style>
      .tw-tower { display: flex; flex-wrap: wrap; width: 600px; }
      .tw-tower > div { flex: 0 0 200px; min-height: 40px; }
    </style><a id="sidebar-channel" class="side-nav-card" href="/sample_channel">Sidebar channel</a><main>
      <section ${channelHome ? 'data-a-target="home-shelf-title-vods"' : ''}>
        <h2>Videos</h2>
        <div class="tw-tower">
          ${slot('first', 0, card('hidden-vod', '/videos/1234?filter=archives', '/sample_channel'))}
          ${slot('second', 1, card('other-vod', '/videos/2345', '/visible_channel'))}
          ${slot('third', 2, card('unattributed', '/videos/3456', ''))}
          ${channelHome || pathname === '/sample_channel/videos'
            ? '<article id="channel-only-vod"><a data-a-target="preview-card-channel-link" href="/sample_channel">Broadcaster</a></article>'
            : ''}
        </div>
      </section>
      <aside>
        ${card('external', 'https://example.test/videos/4567', '/sample_channel')}
        ${card('invalid', '/videos/not-a-number', '/sample_channel')}
        ${card('conflicting', '/visible_channel', '/sample_channel')}
        ${card('conflicting-vod', '/videos/5678', '/sample_channel').replace('</article>',
          '<a data-a-target="preview-card-channel-link" href="/visible_channel">Conflicting broadcaster</a></article>')}
      </aside>
      <template id="more">${slot('later', 3, card('later-vod', '/videos/6789', '/sample_channel'))}</template>
    </main>`;
  });
  const form = popup.locator('#streamerForm');
  const first = page.locator('#first');
  const second = page.locator('#second');
  for (const route of ['/directory/category/example-one/videos/all', '/directory/category/example-two/videos/archive']) {
    await page.goto(twitch + route);
    const start = (await first.boundingBox()).x;
    const original = (await second.boundingBox()).x;
    assert.ok(original > start);
    await form.getByRole('textbox').fill('sample_channel');
    await form.getByRole('button', { name: 'Add' }).click();
    await expect(first).toBeHidden();
    await expect.poll(async () => (await second.boundingBox())?.x).toBe(start);
    for (const id of ['unattributed', 'external', 'invalid', 'conflicting', 'conflicting-vod']) {
      await expect(page.locator('#' + id)).toBeVisible();
    }
    await page.evaluate(() => document.querySelector('.tw-tower').append(document.querySelector('#more').content.cloneNode(true)));
    await expect(page.locator('#later')).toHaveCount(1);
    await expect(page.locator('#later')).toBeHidden();
    const owner = page.locator('#hidden-vod [data-a-target="preview-card-channel-link"]');
    await owner.evaluate(link => link.setAttribute('href', '/visible_channel'));
    await expect(first).toBeVisible();
    await owner.evaluate(link => link.setAttribute('href', '/sample_channel'));
    await expect(first).toBeHidden();

    await page.evaluate(() => {
      history.pushState({}, '', '/sample_channel/videos');
      document.querySelector('main').append(document.createElement('div'));
    });
    await expect(first).toBeVisible();
    await expect(page.locator('#later')).toBeVisible();
    await page.goBack();
    await expect(first).toBeHidden();
    await expect(page.locator('#later')).toBeHidden();

    await popup.getByRole('button', { name: 'Remove sample_channel', exact: true }).click();
    await expect(first).toBeVisible();
    await expect(page.locator('#later')).toBeVisible();
    await expect.poll(async () => (await second.boundingBox())?.x).toBe(original);
  }

  await form.getByRole('textbox').fill('sample_channel');
  await form.getByRole('button', { name: 'Add' }).click();
  await expect(first).toBeHidden();
  for (const route of ['/sample_channel/videos', '/sample_channel']) {
    await page.goto(twitch + route);
    await expect(page.locator('#sidebar-channel')).toBeHidden();
    await expect(first).toBeVisible();
    await expect(second).toBeVisible();
    await expect(page.locator('#channel-only-vod')).toBeVisible();
    await expect(first).not.toHaveAttribute('data-stc-hidden-streamer-slot', 'true');
  }
});

test('video search uses only matching broadcaster video links inside each result', async t => {
  const card = (id, first, second) => `<div data-a-target="search-result-video" id="${id}">
    <a href="${first}">Thumbnail</a><a href="${second}">Title</a>
    <a href="/directory/category/example">Category</a>
  </div>`;
  const { popup, page } = await setup(t, () => `<!doctype html>
    <style>[data-a-target="search-result-video"] { display: flex !important; min-height: 40px; }</style>
    <main class="search-results">
      <div><div>${card('hide', '/sample_channel/video/123', '/Sample_Channel/video/123')}</div></div>
      <div><div>${card('keep', '/visible_channel/video/456', '/visible_channel/video/456')}</div></div>
      ${card('mixed', '/sample_channel/video/789', '/visible_channel/video/789')}
      ${card('external', '/sample_channel/video/789', 'https://example.test/sample_channel/video/789')}
      ${card('nonstandard-port', '/sample_channel/video/789', 'https://www.twitch.tv:444/sample_channel/video/789')}
      ${card('malformed', '/sample_channel/video/789', '/sample_channel/video/unrecognised')}
    </main>
    <aside><a href="/sample_channel/video/999">Unrelated video link</a></aside>`);
  await page.goto(twitch + '/search?term=example&type=videos');
  const first = page.locator('#hide');
  const second = page.locator('#keep');
  const start = (await first.boundingBox()).y;
  const original = (await second.boundingBox()).y;
  const form = popup.locator('#streamerForm');
  await form.getByRole('textbox').fill('sample_channel');
  await form.getByRole('button', { name: 'Add' }).click();
  await expect(first).toBeHidden();
  await expect.poll(async () => (await second.boundingBox())?.y).toBe(start);
  for (const id of ['mixed', 'external', 'nonstandard-port', 'malformed']) {
    await expect(page.locator('#' + id)).toBeVisible();
  }
  await expect(page.getByRole('link', { name: 'Unrelated video link' })).toBeVisible();
  await popup.getByRole('button', { name: 'Remove sample_channel', exact: true }).click();
  await expect(first).toBeVisible();
  await expect.poll(async () => (await second.boundingBox())?.y).toBe(original);
});

test('Following live cards fill hidden slots and return to order when restored', async t => {
  const { popup, page } = await setup(t, () => `<!doctype html>
    <style>
      .tw-tower { display: flex; flex-wrap: wrap; width: 600px; }
      .tw-tower > div { flex: 0 0 200px; min-height: 40px; }
    </style>
    <main>
      <h1>Following</h1>
      <section id="following-page-main-content" aria-label="Main Content">
        <header id="live-heading" aria-label="Live channels"><h2>Live channels</h2></header>
        <div aria-labelledby="live-heading">
          <div class="tw-tower">
            <div id="first"><div><div><article><a data-a-target="preview-card-channel-link" href="/example">Example</a></article></div></div></div>
            <div id="second"><div><div><article><a data-a-target="preview-card-channel-link" href="/neighbour">Neighbour</a></article></div></div></div>
            <div id="third"><div><div><article><a data-a-target="preview-card-channel-link" href="/another">Another</a></article></div></div></div>
          </div>
        </div>
        <div class="tw-tower">
          <div><h2>Other channels</h2>
            <article><a data-a-target="preview-card-channel-link" href="/example">Example again</a></article>
          </div>
        </div>
      </section>
    </main>`);
  const first = page.locator('#first');
  const second = page.locator('#second');
  const third = page.locator('#third');
  const form = popup.locator('#streamerForm');
  for (const route of ['/directory/following', '/directory/following/live']) {
    await page.goto(twitch + route);
    const start = (await first.boundingBox()).x;
    const original = (await third.boundingBox()).x;
    assert.ok(original > start);
    for (const channel of ['example', 'neighbour']) {
      await form.getByRole('textbox').fill(channel);
      await form.getByRole('button', { name: 'Add' }).click();
    }
    await expect(first).toBeHidden();
    await expect(second).toBeHidden();
    await expect.poll(async () => (await third.boundingBox())?.x).toBe(start);
    await expect(page.getByRole('heading', { name: 'Other channels' })).toBeVisible();
    for (const channel of ['example', 'neighbour']) {
      await popup.getByRole('button', { name: `Remove ${channel}`, exact: true }).click();
    }
    await expect(first).toBeVisible();
    await expect(second).toBeVisible();
    await expect.poll(async () => (await third.boundingBox())?.x).toBe(original);
  }
});

test('bonus Channel Points require opt-in and only claim available Twitch bonus buttons once', async t => {
  const { popup, page } = await setup(t, () => `<!doctype html>
    <main>
      <span id="viewer-count" data-a-target="animated-channel-viewers-count">123</span>
      <button id="outside" aria-label="Claim Bonus">Outside chat</button>
      <div class="community-points-summary">
        <button id="balance" aria-label="Channel Points">200</button>
        <button id="bonus" aria-label="Claim Bonus">Claim</button>
      </div>
    </main>
    <script>
      window.claimClicks = [];
      document.addEventListener('click', event => window.claimClicks.push(event.target.closest('button')?.id));
    </script>`);
  const control = popup.getByRole('checkbox', { name: 'Auto-claim bonus Channel Points' });
  const clicks = () => page.evaluate(() => window.claimClicks);
  await expect(control).not.toBeChecked();
  await popup.locator('#hideCurrentStreamViewerCount').check();
  await page.goto(twitch + '/example');
  await expect(page.locator('#viewer-count')).toBeHidden();
  assert.deepEqual(await clicks(), []);

  await control.check();
  await expect.poll(clicks).toEqual(['bonus']);
  await page.evaluate(() => document.getElementById('bonus').classList.add('redrawn'));
  assert.deepEqual(await clicks(), ['bonus']);

  await page.evaluate(() => {
    document.getElementById('bonus').remove();
    document.querySelector('.community-points-summary').insertAdjacentHTML('beforeend',
      '<button id="next-bonus" aria-label="Bonus abholen" disabled><span class="claimable-bonus__icon"></span></button>');
  });
  assert.deepEqual(await clicks(), ['bonus']);
  await page.evaluate(() => { document.getElementById('next-bonus').disabled = false; });
  await expect.poll(clicks).toEqual(['bonus', 'next-bonus']);
  await page.evaluate(() => { document.getElementById('next-bonus').hidden = true; });
  await page.evaluate(() => { document.getElementById('next-bonus').hidden = false; });
  await expect.poll(clicks).toEqual(['bonus', 'next-bonus', 'next-bonus']);

  await page.evaluate(() => {
    document.querySelector('.community-points-summary').outerHTML =
      '<div class="community-points-summary"><button id="remounted" aria-label="Claim Bonus">Claim</button></div>';
  });
  await expect.poll(clicks).toEqual(['bonus', 'next-bonus', 'next-bonus', 'remounted']);

  await popup.reload();
  await expect(control).toBeChecked();
  await page.goto(twitch + '/directory/following');
  await expect(page.locator('#viewer-count')).toBeHidden();
  assert.deepEqual(await clicks(), []);

  await page.goto(twitch + '/example');
  await expect.poll(clicks).toEqual(['bonus']);
  await control.uncheck();
  await expect.poll(() => popup.evaluate(async () => (await chrome.storage.local.get('autoClaimBonusPoints')).autoClaimBonusPoints)).toBe(false);
  await page.evaluate(() => {
    document.getElementById('bonus').remove();
    document.querySelector('.community-points-summary').insertAdjacentHTML('beforeend',
      '<button id="after-disable" aria-label="Claim Bonus">Claim</button>');
  });
  assert.deepEqual(await clicks(), ['bonus']);
  await page.reload();
  await expect(page.locator('#viewer-count')).toBeHidden();
  assert.deepEqual(await clicks(), []);
});

test('offline banner and VOD collapse together and the edge matches the page', async t => {
  const { popup, page } = await setup(t, pathname => {
    if (pathname === '/videos/123') {
      return '<main><video data-a-player-type="video">Regular VOD</video></main>';
    }
    return `<!doctype html>
      <style>
        html { --color-background-base: #18181b; --color-background-body: #0e0e10; }
        html.light { --color-background-base: #ffffff; --color-background-body: #f7f7f8; }
        .channel-root { background: #332043; }
        #offline-channel-main-content {
          width: calc(100% - 50px);
          background: var(--color-background-body);
        }
      </style>
      <main>
        <div class="persistent-player" style="position:absolute;top:20px;width:360px;height:200px;background:black">
          <div data-a-player-type="channel_home_carousel"><video></video><button>Play preview</button></div>
        </div>
        <div class="channel-root channel-root--home">
          <div class="channel-root__player channel-root__player--offline" style="position:absolute;height:280px;width:100%">Banner</div>
          <div class="channel-root__info--offline" style="margin-top:280px">
            <section id="offline-channel-main-content">
              <h1 data-target="channel-header-right">Channel profile</h1>
              <a href="/videos/123">Recent broadcast</a>
            </section>
          </div>
        </div>
        <div class="persistent-player"><div data-a-player-type="site_mini">Mini-player</div></div>
      </main>`;
  });
  await page.goto(twitch + '/example/');
  const control = popup.getByRole('checkbox', { name: 'Hide offline channel banner' });
  const banner = page.locator('.channel-root__player--offline');
  const carousel = page.locator('.persistent-player:has([data-a-player-type="channel_home_carousel"])');
  const profile = page.locator('.channel-root__info--offline');
  const channelRoot = page.locator('.channel-root');
  await expect(banner).toBeVisible();
  await expect(carousel).toBeVisible();
  await expect(channelRoot).toHaveCSS('background-color', 'rgb(51, 32, 67)');
  await control.check();
  await expect(banner).toBeHidden();
  await expect(carousel).toBeHidden();
  await expect(profile).toHaveCSS('margin-top', '0px');
  await expect(channelRoot).toHaveCSS('background-color', 'rgb(14, 14, 16)');
  await page.locator('html').evaluate(html => html.classList.add('light'));
  await expect(channelRoot).toHaveCSS('background-color', 'rgb(247, 247, 248)');
  await expect(page.getByRole('link', { name: 'Recent broadcast' })).toBeVisible();
  await expect(page.getByText('Mini-player')).toBeVisible();
  await page.reload();
  await expect(banner).toBeHidden();
  await expect(carousel).toBeHidden();
  for (const tab of ['/about', '/clips?range=30d', '/videos', '/schedule']) {
    await page.goto(twitch + '/example' + tab);
    await expect(banner).toBeHidden();
    await expect(profile).toHaveCSS('margin-top', '0px');
    await expect(page.getByRole('link', { name: 'Recent broadcast' })).toBeVisible();
  }
  await control.uncheck();
  await expect(banner).toBeVisible();
  await expect(carousel).toBeVisible();
  await expect(profile).toHaveCSS('margin-top', '280px');
  await expect(channelRoot).toHaveCSS('background-color', 'rgb(51, 32, 67)');
  await control.check();
  await page.goto(twitch + '/videos/123');
  await expect(page.locator('video')).toBeVisible();
});

test('channel going live in place releases the offline banner and allows playback', async t => {
  const { popup, page } = await setup(t, () => `<!doctype html>
    <main><div class="channel-root channel-root--home">
      <div class="channel-root__player--offline" style="width:480px;height:270px">
        <div data-a-player-type="channel_home_carousel"><video muted></video></div>
      </div>
      <div class="channel-root__info--offline"><section id="offline-channel-main-content">Profile</section></div>
    </div></main>`);
  await popup.getByRole('checkbox', { name: 'Hide offline channel banner' }).check();
  await page.goto(twitch + '/example');
  const video = page.locator('video');
  await expect(video).toBeHidden();
  await page.locator('.channel-root').evaluate(root => {
    // Twitch can change modes before it remounts its controls or updates the player type.
    root.classList.replace('channel-root--home', 'channel-root--live');
  });
  await expect(video).toBeVisible();
  await video.evaluate(async player => {
    player.parentElement.setAttribute('data-a-player-type', 'site');
    const canvas = document.createElement('canvas');
    const context = canvas.getContext('2d');
    const stream = canvas.captureStream(0);
    player.srcObject = stream;
    const started = player.play();
    context.fillRect(0, 0, 10, 10);
    stream.getVideoTracks()[0].requestFrame();
    await started;
  });
  await expect(video).toHaveJSProperty('paused', false);
  await expect(popup.getByRole('checkbox', { name: 'Hide offline channel banner' })).toBeChecked();
});

test('homepage can be enabled and restored while keeping Twitch’s mini-player', async t => {
  const { popup, page } = await setup(t, () => `<main>
    <div id="native-home">Native homepage</div>
    <div><div id="recommendations">Recommendations</div><div data-a-player-type="site_mini">Mini-player</div></div>
  </main>`);
  await page.goto(twitch + '/');
  const custom = popup.locator('#replaceHomepage');
  await expect(page.locator('#native-home')).toBeVisible();
  await custom.check();
  await expect(page.getByRole('heading', { name: 'My Categories' })).toBeVisible();
  await expect(page.locator('#native-home')).toBeHidden();
  await expect(page.locator('#recommendations')).toBeHidden();
  await expect(page.getByText('Mini-player')).toBeVisible();
  await custom.uncheck();
  await expect(page.locator('#native-home')).toBeVisible();
  await expect(page.locator('#recommendations')).toBeVisible();
});

test('homepage categories can be added, dragged into order, opened and removed', async t => {
  const { popup, page } = await setup(t, pathname => pathname === '/' ? `<!doctype html>
    <main>Native homepage</main>
    <script>
      addEventListener('popstate', () => {
        const destination = document.createElement('p');
        destination.textContent = location.pathname;
        document.body.append(destination);
      });
    </script>` : '<main>Category page</main>');
  await page.goto(twitch + '/');
  await popup.locator('#replaceHomepage').check();
  const form = popup.locator('#categoryForm');
  await form.getByRole('textbox', { name: 'Category name', exact: true }).fill('Art');
  await form.getByRole('textbox', { name: 'Category slug or Twitch URL' }).fill(twitch + '/directory/category/art');
  await form.getByRole('button', { name: 'Add' }).click();
  const firstTile = page.locator('.stc-home-category-tile').first();
  await expect(page.getByRole('link', { name: 'Open Art on Twitch' })).toBeVisible();
  await page.getByRole('button', { name: 'Edit layout' }).click();
  await page.getByRole('group', { name: 'Reorder Art' }).dragTo(firstTile);
  await expect(firstTile).toHaveAccessibleName('Reorder Art');
  await page.getByRole('button', { name: 'Done' }).click();
  await page.reload();
  await expect(firstTile).toHaveAccessibleName('Open Art on Twitch');
  await firstTile.click();
  await expect(page).toHaveURL(twitch + '/directory/category/art');
  await expect(page.getByText('/directory/category/art', { exact: true })).toBeVisible();
  await page.goBack();
  await expect(firstTile).toHaveAccessibleName('Open Art on Twitch');
  await popup.getByRole('button', { name: 'Remove Art' }).click();
  await expect(page.getByRole('link', { name: 'Open Art on Twitch' })).toHaveCount(0);
});

test('category header adds and removes the category from the popup list', async t => {
  const { popup, page } = await setup(t, () => `<main><h1>Art</h1>
    <div style="display:flex"><button aria-label="Follow Art">Follow</button></div>
  </main>`);
  await page.goto(twitch + '/directory/category/art');
  await page.getByRole('button', { name: 'Add Art to My Categories' }).click();
  const removeFromPopup = popup.getByRole('button', { name: 'Remove Art' });
  await expect(removeFromPopup).toBeVisible();
  await page.getByRole('button', { name: 'Remove Art from My Categories' }).click();
  await expect(removeFromPopup).toHaveCount(0);
  await expect(page.getByRole('button', { name: 'Follow Art' })).toBeVisible();
});

test('cancelling or rejecting a backup leaves stored settings and controls intact', async t => {
  const { popup } = await setup(t);
  const hideStories = popup.locator('#hideStories');
  const contents = async () => {
    const download = popup.waitForEvent('download');
    await popup.getByRole('button', { name: 'Export settings' }).click();
    return fs.readFileSync(await (await download).path());
  };
  const backup = await contents();
  await hideStories.check();
  const before = JSON.parse(await contents()).settings;
  assert.equal(before.hideStories, true);
  const picker = popup.locator('#importSettingsFile');
  const importFile = data => picker.setInputFiles({ name: 'settings.json', mimeType: 'application/json', buffer: data });
  popup.once('dialog', dialog => dialog.dismiss());
  await importFile(backup);
  await expect(popup.locator('#backupMessage')).toHaveText('Import cancelled.');
  await expect(hideStories).toBeChecked();
  assert.deepEqual(JSON.parse(await contents()).settings, before);
  await importFile(Buffer.from('{invalid'));
  await expect(popup.locator('#backupMessage')).toHaveText('The selected file is not valid JSON.');
  await expect(hideStories).toBeChecked();
  assert.deepEqual(JSON.parse(await contents()).settings, before);
});

for (const [name, fixture, run, expected] of [
  ['offline channel is live', '<main id="live-channel-stream-information">Live</main>', offlineCheck, Unavailable],
  ['offline channel has no broadcasts', '<main id="offline-channel-main-content">Profile</main>', offlineCheck, Unavailable],
  ['offline preview markup changed', '<main id="offline-channel-main-content"><h2>Recent broadcasts</h2><video></video></main>', offlineCheck, LayoutChanged],
  ['offline profile markup changed', '<main><h1>Channel Home</h1></main>', offlineCheck, LayoutChanged],
  ['directory card link markup changed', '<main><article><a href="/example">Example</a></article></main>', directoryCheck, LayoutChanged],
  ['live player markup changed', '<main id="live-channel-stream-information"><video></video></main>',
    (page, _popup, pathname) => findPlayingChannel(page, pathname), LayoutChanged],
  ['Twitch returned HTTP 503', null, offlineCheck, Unavailable]
]) {
  test(`live smoke reporting classifies ${name}`, async t => {
    const { page } = await setup(t, () => fixture === null ? null :
      `<button onclick="this.remove()">Reject</button>${fixture}`);
    page.setDefaultTimeout(350);
    await assert.rejects(() => run(page, null, '/example'), expected);
  });
}
