'use strict';

// Real Chromium rendering with a local Chrome-storage fixture; no Twitch traffic.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { after, afterEach, before, test } = require('node:test');
const { chromium } = require('playwright');
const root = path.resolve(__dirname, '../..');
const extension = path.join(root, 'extension');
const { version } = require('../../extension/manifest.json');
const output = path.join(root, 'test-results');
fs.mkdirSync(output, { recursive: true });

async function mockStorage(page, initial) {
  await page.addInitScript(({ initial, version }) => {
    const data = structuredClone(initial);
    const listeners = [];
    window.chrome = {
      runtime: { getManifest: () => ({ version }) },
      storage: {
        local: {
          async get(keys) {
            return Object.fromEntries((Array.isArray(keys) ? keys : [keys])
              .filter((key) => Object.hasOwn(data, key)).map((key) => [key, structuredClone(data[key])]));
          },
          async set(update) {
            const changes = {};
            for (const [key, value] of Object.entries(update)) {
              changes[key] = { oldValue: data[key], newValue: structuredClone(value) };
              data[key] = structuredClone(value);
            }
            listeners.forEach((listener) => listener(changes, 'local'));
          }
        },
        onChanged: { addListener: (listener) => listeners.push(listener) }
      }
    };
  }, { initial, version });
}

let browser;
const errors = [];
const categories = [
  { name: 'Just Chatting', slug: 'just-chatting' },
  { name: 'A long category name '.repeat(5), slug: 'a-long-category-name' },
  { name: 'Software and Game Development', slug: 'software-and-game-development' }
];

before(async () => {
  const options = { headless: true, downloadsPath: path.join(output, 'downloads') };
  if (process.env.CHROME_EXECUTABLE) options.executablePath = process.env.CHROME_EXECUTABLE;
  browser = await chromium.launch(options);
});

afterEach(async () => {
  if (browser) await Promise.all(browser.contexts().map(context => context.close()));
  assert.deepEqual(errors.splice(0), [], 'Uncaught browser errors');
});

after(async () => { await browser?.close(); });

async function popup(settings = {}) {
  const page = await browser.newPage({ viewport: { width: 430, height: 600 } });
  page.on('pageerror', (error) => errors.push(error.message));
  await mockStorage(page, settings);
  await page.route('**/*', async (route) => {
    const name = new URL(route.request().url()).pathname.slice(1);
    const allowed = ['popup.html', 'popup.js', 'popup.css', 'icons/icon32.png'];
    if (!allowed.includes(name)) return route.abort();
    if (name === 'popup.html') {
      // Model a smaller extension-document body default. This remains a normal
      // page with mocked APIs, not an installed extension popup.
      const html = fs.readFileSync(path.join(extension, name), 'utf8')
        .replace('<link rel="stylesheet"', '<style>body { font-size: 75%; }</style><link rel="stylesheet"');
      return route.fulfill({ contentType: 'text/html', body: html });
    }
    await route.fulfill({ path: path.join(extension, name) });
  });
  await page.goto('https://purplify.test/popup.html');
  await page.waitForFunction(() => document.querySelector('#categoryList').children.length > 0);
  return page;
}

test('popup renders with readable type and no horizontal overflow', async () => {
  const fresh = await popup();
  const type = await fresh.evaluate(() => {
    const size = (selector) => getComputedStyle(document.querySelector(selector)).fontSize;
    return { body: size('body'), section: size('h2'), hint: size('.hint'), action: size('button'),
      overflow: document.documentElement.scrollWidth > innerWidth };
  });
  assert.deepEqual(type, { body: '16px', section: '18px', hint: '14px', action: '16px', overflow: false });
  const controls = await fresh.evaluate(() => {
    const labels = [...document.querySelectorAll('.toggle-row, .toggle-row span, .position-options label')];
    const offline = document.querySelector('#hideOfflineChannelBanner').closest('label');
    const categoryLast = document.querySelector('#categoryList li:last-child');
    const sidebar = categoryLast.closest('section').nextElementSibling;
    return {
      labelSizes: [...new Set(labels.map((label) => getComputedStyle(label).fontSize))],
      descriptionGap: Math.round(offline.nextElementSibling.getBoundingClientRect().top - offline.getBoundingClientRect().bottom),
      listEndBorder: getComputedStyle(categoryLast).borderBottomWidth,
      sectionBorder: getComputedStyle(sidebar).borderTopWidth
    };
  });
  assert.deepEqual(controls, { labelSizes: ['16px'], descriptionGap: 8, listEndBorder: '0px', sectionBorder: '1px' });
  assert.equal(await fresh.getByRole('heading', { name: 'Stream chat', level: 2, exact: true }).count(), 1);
  assert.equal(await fresh.getByRole('heading', { name: 'Hide sidebar content', level: 3, exact: true }).locator('..').getByRole('heading', { name: 'Sidebar', level: 2, exact: true }).count(), 1);
  assert.equal(await fresh.locator('#streamerSearchControls').isVisible(), false);
  await fresh.screenshot({ path: path.join(output, 'popup-default.png') });
  await fresh.screenshot({ path: path.join(output, 'popup-full.png'), fullPage: true });
  await fresh.getByRole('heading', { name: 'Sidebar', exact: true }).evaluate((element) => {
    window.scrollTo(0, element.closest('section').offsetTop - 12);
  });
  await fresh.screenshot({ path: path.join(output, 'popup-sidebar.png') });
  await fresh.getByRole('heading', { name: 'Settings backup' }).scrollIntoViewIfNeeded();
  await fresh.screenshot({ path: path.join(output, 'popup-backup.png') });
  await fresh.close();
});

test('hidden streamer search, pagination and popup category keyboard focus', async () => {
  const populated = await popup({ homepageCategories: categories, hiddenStreamers: ['sample_channel', 'another_channel', 'third_channel', 'fourth_channel', 'fifth_channel', 'sixth_channel'] });
  const down = populated.getByRole('button', { name: `Move down: ${categories[1].name}`, exact: true });
  await down.focus();
  await down.press('Enter');
  await populated.waitForFunction(() => document.activeElement?.dataset.categorySlug === 'a-long-category-name' && document.activeElement?.dataset.direction === '-1');
  assert.equal(await populated.locator('#categoryList li').last().locator('.category-name').textContent(), categories[1].name.trim());
  assert.equal(await populated.evaluate(() => document.documentElement.scrollWidth > innerWidth), false);
  await populated.getByRole('button', { name: 'Show More', exact: true }).click();
  assert.equal(await populated.locator('#streamerList li').count(), 6);
  await populated.getByRole('button', { name: 'Show Less', exact: true }).click();
  assert.equal(await populated.locator('#streamerList li').count(), 5);

  const search = populated.getByRole('searchbox', { name: 'Search hidden streamers' });
  await search.fill(' @SIXTH ');
  assert.equal(await populated.locator('#streamerList li').count(), 1);
  assert.equal(await populated.locator('#streamerList .username').textContent(), 'sixth_channel');
  assert.equal(await populated.locator('#hiddenStreamerCount').textContent(), '1 of 6 hidden');
  await populated.getByRole('button', { name: 'Remove sixth_channel', exact: true }).click();
  await populated.waitForFunction(() => document.querySelector('#hiddenStreamerCount').textContent === '0 of 5 hidden');
  assert.equal(await search.isVisible(), true);
  assert.equal(await populated.locator('#emptyState').textContent(), 'No hidden streamers match your search.');
  await search.fill('');
  assert.equal(await populated.locator('#streamerList li').count(), 5);
  assert.equal(await search.evaluate((element) => element === document.activeElement), true);
  const names = [...Array.from({ length: 7 }, (_, index) => `match_${index}`), 'other_user'];
  await populated.evaluate((hiddenStreamers) => chrome.storage.local.set({ hiddenStreamers }), names);
  await search.fill('MATCH_');
  assert.equal(await populated.locator('#hiddenStreamerCount').textContent(), '7 of 8 hidden');
  assert.equal(await populated.locator('#streamerList li').count(), 5);
  await populated.getByRole('button', { name: 'Show More', exact: true }).click();
  assert.deepEqual(await populated.locator('#streamerList .username').allTextContents(), names.slice(0, 7));
  await search.fill('absent');
  assert.equal(await populated.locator('#streamerList li').count(), 0);
  assert.equal(await populated.locator('#showMoreStreamers').isVisible(), false);
  await search.fill('match_');
  assert.equal(await populated.locator('#streamerList li').count(), 5);
  // Storage changes from another context keep the active filter in effect.
  await populated.evaluate(() => chrome.storage.local.set({ hiddenStreamers: ['match_new', 'other_user'] }));
  assert.deepEqual(await populated.locator('#streamerList .username').allTextContents(), ['match_new']);
  await populated.getByRole('heading', { name: 'Hidden streamers' }).evaluate((element) => element.scrollIntoView({ block: 'start' }));
  await populated.screenshot({ path: path.join(output, 'hidden-streamer-search.png') });
  await search.fill('');
  await populated.close();
});

test('settings export and restore, including older and large backups', async () => {
  const populated = await popup({ homepageCategories: categories });
  // Exercise the real export and file-import handlers, including confirmation.
  const hideRecaps = populated.getByRole('checkbox', { name: 'Hide Recent Recaps' });
  const autoClaim = populated.getByRole('checkbox', { name: 'Auto-claim bonus Channel Points' });
  assert.equal(await hideRecaps.isChecked(), false);
  await hideRecaps.check();
  await autoClaim.check();
  const downloadPromise = populated.waitForEvent('download');
  await populated.getByRole('button', { name: 'Export settings' }).click();
  const download = await downloadPromise;
  const backup = fs.readFileSync(await download.path());
  assert.equal(JSON.parse(backup).settings.hideRecentRecaps, true);
  assert.equal(JSON.parse(backup).settings.autoClaimBonusPoints, true);
  populated.on('dialog', (dialog) => dialog.accept());
  await hideRecaps.uncheck();
  await autoClaim.uncheck();
  await populated.locator('#importSettingsFile').setInputFiles({ name: 'backup.json', mimeType: 'application/json', buffer: backup });
  await populated.waitForFunction(() => document.querySelector('#backupMessage').textContent === 'Settings imported successfully.');
  assert.equal(await hideRecaps.isChecked(), true);
  assert.equal(await autoClaim.isChecked(), true);
  assert.equal(await populated.locator('#categoryList li').count(), 3);
  const olderBackup = JSON.parse(backup);
  delete olderBackup.settings.hideRecentRecaps;
  delete olderBackup.settings.autoClaimBonusPoints;
  await populated.locator('#importSettingsFile').setInputFiles({
    name: 'older-backup.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify(olderBackup))
  });
  await populated.waitForFunction(() => document.querySelector('#backupMessage').textContent === 'Settings imported successfully.');
  assert.equal(await hideRecaps.isChecked(), false);
  assert.equal(await autoClaim.isChecked(), false);
  await populated.getByRole('heading', { name: 'Homepage', exact: true }).evaluate((element) => element.scrollIntoView({ block: 'start' }));
  await populated.screenshot({ path: path.join(output, 'popup-populated.png') });

  // A valid export above the old 256 KiB ceiling must restore successfully.
  const largeNames = Array.from({ length: 9000 }, (_, index) =>
    `example_channel_${String(index).padStart(7, '0')}`);
  await populated.evaluate((hiddenStreamers) => chrome.storage.local.set({ hiddenStreamers }), largeNames);
  const largeDownloadPromise = populated.waitForEvent('download');
  await populated.getByRole('button', { name: 'Export settings' }).click();
  const largeBackup = fs.readFileSync(await (await largeDownloadPromise).path());
  assert.ok(largeBackup.length > 256 * 1024);
  await populated.evaluate(() => chrome.storage.local.set({ hiddenStreamers: [] }));
  await populated.locator('#importSettingsFile').setInputFiles({ name: 'large-backup.json', mimeType: 'application/json', buffer: largeBackup });
  await populated.waitForFunction(() => document.querySelector('#backupMessage').textContent === 'Settings imported successfully.');
  assert.deepEqual(await populated.evaluate(async () => (await chrome.storage.local.get('hiddenStreamers')).hiddenStreamers), largeNames);
  await populated.close();
});

test('directory cards reflow and supported stream menus close after hiding', async () => {
  // Exercise actual content-script mutations and menu clicks on a synthetic directory.
  const directory = await browser.newPage();
  directory.on('pageerror', (error) => errors.push(error.message));
  await mockStorage(directory, { hiddenStreamers: ['hidden_user'] });
  await directory.route('**/*', (route) => route.fulfill({ contentType: 'text/html', body: `<!doctype html>
    <main id="native-main">
      <div id="shelf" data-target="directory-container"><h2>Recommendations</h2><div class="tw-tower">
        <div id="hidden-slot"><div><div><article class="twitch-card" id="hidden-card"><a data-a-target="preview-card-channel-link" href="/hidden_user">Hidden</a></article></div></div></div>
        <div id="visible-slot"><article class="twitch-card" id="new-card"><a data-a-target="preview-card-channel-link" href="/visible_user">New card</a></article></div>
      </div></div>
      <div id="unknown"><a data-a-target="preview-card-channel-link" href="/hidden_user">Unknown layout</a></div>
      <section><article id="menu-card"><a data-a-target="preview-card-channel-link" href="/menu_user">Menu user</a><button id="trigger" aria-controls="native-menu">Options</button></article></section>
      <article id="popover-card"><a data-a-target="preview-card-channel-link" href="/popover_user">Popover user</a><button id="popover-trigger">⋮</button></article>
      <article id="dialog-card"><a data-a-target="preview-card-channel-link" href="/dialog_user">Dialog user</a><button id="dialog-trigger" aria-label="Show more options for this channel" aria-expanded="false">⋮</button></article>
      <div id="not-interested"><button>Not Interested</button></div>
      <div id="report"><button>Report Channel</button></div>
      <div role="menu" id="unrelated-menu"><button>Not Interested</button><button>Report Channel</button></div>
      <div role="menu" id="native-menu" hidden><button>Not Interested</button><button>Report Channel</button></div>
    </main>` }));
  await directory.goto('https://www.twitch.tv/directory');
  await directory.addStyleTag({ path: path.join(extension, 'content.css') });
  // Live Twitch loads a class-based important display rule after our stylesheet.
  await directory.addStyleTag({ content: '.twitch-card { display: flex !important; } .tw-tower { display: flex; flex-wrap: wrap; } .tw-tower > div { flex: 0 0 120px; min-height: 30px; }' });
  const firstSlotX = await directory.locator('#hidden-slot').evaluate((slot) => slot.getBoundingClientRect().x);
  const secondSlotX = await directory.locator('#visible-slot').evaluate((slot) => slot.getBoundingClientRect().x);
  assert.ok(secondSlotX > firstSlotX);
  await directory.addScriptTag({ path: path.join(extension, 'content.js') });
  await directory.locator('#hidden-card[data-stc-hidden-streamer]').waitFor({ state: 'attached' });
  assert.equal(await directory.locator('#hidden-card').evaluate((card) => getComputedStyle(card).display), 'none');
  assert.equal(await directory.locator('#shelf h2').isVisible(), true);
  assert.equal(await directory.locator('#unknown').isVisible(), true);
  assert.equal(await directory.locator('#hidden-slot').isVisible(), false);
  assert.equal(await directory.locator('#visible-slot').evaluate((slot) => slot.getBoundingClientRect().x), firstSlotX);
  assert.equal(await directory.locator('#new-card').evaluate((card) => getComputedStyle(card).display), 'flex');
  // A slot with other content must stay visible even when its card is hidden.
  await directory.locator('#hidden-slot').evaluate((slot) => slot.insertAdjacentHTML('beforeend', '<span id="slot-extra">Keep visible</span>'));
  await directory.locator('#slot-extra').waitFor({ state: 'visible' });
  assert.equal(await directory.locator('#hidden-card').isVisible(), false);
  await directory.locator('#slot-extra').evaluate((extra) => extra.remove());
  await directory.locator('#hidden-slot').waitFor({ state: 'hidden' });
  const cardLink = directory.locator('#hidden-card a');
  await cardLink.evaluate((link) => link.setAttribute('href', '/visible_user'));
  await directory.locator('#hidden-card').waitFor({ state: 'visible' });
  assert.equal(await directory.locator('#hidden-card').evaluate((card) => getComputedStyle(card).display), 'flex');
  assert.equal(await directory.locator('#visible-slot').evaluate((slot) => slot.getBoundingClientRect().x), secondSlotX);
  await cardLink.evaluate((link) => link.setAttribute('href', '/hidden_user'));
  await directory.locator('#hidden-card').waitFor({ state: 'hidden' });
  await cardLink.evaluate((link) => link.removeAttribute('href'));
  await directory.locator('#hidden-card[data-stc-hidden-streamer]').waitFor({ state: 'detached' });
  await cardLink.evaluate((link) => link.setAttribute('href', '/hidden_user'));
  await directory.locator('#hidden-card').waitFor({ state: 'hidden' });
  await cardLink.evaluate((link) => link.remove());
  await directory.locator('#hidden-card[data-stc-hidden-streamer]').waitFor({ state: 'detached' });
  assert.equal(await directory.locator('#hidden-slot').isVisible(), true);

  const trigger = directory.locator('#trigger');
  const action = directory.getByRole('menuitem', { name: 'Add streamer to hidden list' });
  await trigger.click();
  await directory.evaluate(() => new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve))));
  assert.equal(await directory.locator('[data-stc-add-hidden-streamer-action]').count(), 0,
    'Unrelated labels and menus must not receive an action');

  await directory.evaluate(() => {
    const menu = document.querySelector('#native-menu');
    document.querySelector('#trigger').addEventListener('click', () => { menu.hidden = false; });
    menu.addEventListener('keydown', (event) => {
      if (event.key === 'Escape') {
        menu.dataset.dismissed = 'true';
        menu.hidden = true;
      }
    });
  });
  await trigger.click();
  await action.waitFor();
  assert.equal(await directory.locator('#unrelated-menu [data-stc-add-hidden-streamer-action]').count(), 0);
  const menuLink = directory.locator('#menu-card a');
  await menuLink.evaluate((link) => link.setAttribute('href', '/recycled_user'));
  await action.click();
  assert.deepEqual(await directory.evaluate(async () => (await chrome.storage.local.get('hiddenStreamers')).hiddenStreamers), ['hidden_user']);
  await menuLink.evaluate((link) => link.setAttribute('href', '/menu_user'));
  await trigger.click();
  await action.click();
  await directory.locator('#menu-card').waitFor({ state: 'hidden' });
  assert.deepEqual(await directory.evaluate(async () => (await chrome.storage.local.get('hiddenStreamers')).hiddenStreamers), ['menu_user', 'hidden_user']);
  assert.equal(await directory.locator('#native-menu').getAttribute('data-dismissed'), 'true');
  assert.equal(await directory.locator('#native-menu > button').count(), 2, 'Native menu items remain intact');
  assert.equal(await directory.locator('#native-main').count(), 1);

  // Twitch's plain floating menu can open without an ARIA link or menu role.
  await directory.evaluate(() => {
    const trigger = document.querySelector('#popover-trigger');
    trigger.addEventListener('click', () => {
      const anchor = trigger.getBoundingClientRect();
      for (const [id, left] of [['nearby-popover', anchor.left], ['distant-popover', anchor.left + 600]]) {
        const menu = document.createElement('div');
        menu.id = id;
        Object.assign(menu.style, { position: 'fixed', left: `${left}px`, top: `${anchor.bottom}px`, zIndex: '1' });
        menu.innerHTML = '<div><button>Not Interested</button></div><div><button>Report Channel</button></div>';
        document.body.append(menu);
        menu.addEventListener('keydown', (event) => { if (event.key === 'Escape') menu.hidden = true; });
      }
    });
  });
  await directory.locator('#popover-trigger').click();
  const popoverAction = directory.locator('#nearby-popover').getByRole('menuitem', { name: 'Add streamer to hidden list' });
  await popoverAction.waitFor({ timeout: 5000 });
  assert.equal(await directory.locator('#distant-popover [data-stc-add-hidden-streamer-action]').count(), 0);
  await popoverAction.click();
  await directory.locator('#popover-card').waitFor({ state: 'hidden' });
  assert.deepEqual(await directory.evaluate(async () => (await chrome.storage.local.get('hiddenStreamers')).hiddenStreamers),
    ['popover_user', 'menu_user', 'hidden_user']);
  assert.equal(await directory.locator('#nearby-popover button').count(), 2);
  assert.equal(await directory.locator('#distant-popover').isVisible(), true);

  // Match the signed-in Twitch dialog: Popper wraps the action list at a
  // greater depth than a simple floating menu, without ARIA ownership.
  await directory.evaluate(() => {
    const trigger = document.querySelector('#dialog-trigger');
    trigger.addEventListener('click', () => {
      const anchor = trigger.getBoundingClientRect();
      trigger.setAttribute('aria-expanded', 'true');
      const layer = document.createElement('div');
      layer.className = 'tw-dialog-layer';
      layer.innerHTML = `<div style="position:fixed;top:0;left:0;width:1px;height:1px"><div role="dialog" aria-modal="false"><div data-popper-placement="bottom-end" style="position:absolute;top:${anchor.bottom}px;left:${anchor.left}px;z-index:2"><div aria-hidden="false"><div style="width:200px"><div><div><div id="dialog-actions"><button>Not Interested</button><hr><button>Report Channel</button></div></div></div></div><div role="button" tabindex="0" aria-label="Close dialog"></div></div></div></div></div>`;
      document.body.append(layer);
      layer.addEventListener('keydown', (event) => {
        if (event.key !== 'Escape' || event.keyCode !== 27 || !trigger.getClientRects().length) return;
        // Model Twitch leaving the portal mounted despite the Escape event.
        layer.dataset.escapeRequested = 'true';
      });
      layer.querySelector('[aria-label="Close dialog"]').addEventListener('click', () => {
        if (trigger.getClientRects().length) layer.dataset.closeRequested = 'true';
      });
    });
  });
  await directory.locator('#dialog-trigger').click();
  const dialogAction = directory.locator('#dialog-actions').getByRole('menuitem', { name: 'Add streamer to hidden list' });
  await dialogAction.waitFor({ timeout: 5000 });
  await dialogAction.click();
  await directory.locator('#dialog-card').waitFor({ state: 'hidden' });
  assert.deepEqual(await directory.evaluate(async () => (await chrome.storage.local.get('hiddenStreamers')).hiddenStreamers),
    ['dialog_user', 'popover_user', 'menu_user', 'hidden_user']);
  assert.equal(await directory.locator('#dialog-actions button').count(), 2);
  assert.equal(await directory.locator('.tw-dialog-layer').count(), 1);
  assert.equal(await directory.locator('.tw-dialog-layer').getAttribute('data-escape-requested'), 'true');
  assert.equal(await directory.locator('.tw-dialog-layer').getAttribute('data-close-requested'), 'true');
  assert.equal(await directory.locator('.tw-dialog-layer [data-popper-placement]').isVisible(), false, 'A native popover that stays mounted must not float above the grid');
  await directory.close();
});

test('streamer Undo toasts stack, expire independently and restore only the selected streamer', async () => {
  const page = await browser.newPage();
  page.on('pageerror', error => errors.push(error.message));
  await mockStorage(page, { hiddenStreamers: ['already_hidden'] });
  await page.clock.install({ time: new Date('2026-12-05T12:00:00Z') });
  await page.clock.pauseAt(new Date('2026-12-05T12:00:01Z'));
  await page.route('**/*', route => route.fulfill({ contentType: 'text/html', body: `<!doctype html>
    <style>.tw-tower { display: flex; } .tw-tower > div { width: 200px; }</style>
    <main data-target="directory-container">
      <div class="tw-tower">
        ${['alpha', 'bravo', 'charlie'].map(name => `
          <div id="slot-${name}"><article>
            <a data-a-target="preview-card-channel-link" href="/${name}">${name}</a>
            <button aria-controls="menu-${name}">Options</button>
          </article></div>`).join('')}
      </div>
      ${['alpha', 'bravo'].map(name => `
        <div role="menu" id="menu-${name}" hidden>
          <button>Not Interested</button><button>Report Channel</button>
        </div>`).join('')}
    </main>
    <script>
      for (const trigger of document.querySelectorAll('[aria-controls]')) {
        const menu = document.getElementById(trigger.getAttribute('aria-controls'));
        if (!menu) continue;
        trigger.onclick = () => { menu.hidden = false; };
        menu.onkeydown = event => { if (event.key === 'Escape') menu.hidden = true; };
      }
    </script>` }));
  await page.goto('https://www.twitch.tv/directory/all');
  await page.addStyleTag({ path: path.join(extension, 'content.css') });
  await page.addScriptTag({ path: path.join(extension, 'content.js') });
  const alphaX = (await page.locator('#slot-alpha').boundingBox()).x;
  const add = async (name, keyboard = false) => {
    const menu = page.locator(`#menu-${name}`);
    await page.locator(`#slot-${name} button`).dispatchEvent('click');
    await page.clock.runFor(32);
    const action = menu.getByRole('menuitem', { name: 'Add streamer to hidden list' });
    if (keyboard) await action.press('Enter');
    else await action.dispatchEvent('click', { detail: 1 });
    assert.equal(await menu.isVisible(), false);
  };
  const alpha = page.getByRole('button', { name: 'Undo hiding @alpha' });
  const bravo = page.getByRole('button', { name: 'Undo hiding @bravo' });
  const hiddenList = () => page.evaluate(async () => (await chrome.storage.local.get('hiddenStreamers')).hiddenStreamers);

  await page.evaluate(() => {
    const save = chrome.storage.local.set;
    chrome.storage.local.set = async () => {
      chrome.storage.local.set = save;
      throw new Error('Simulated save failure');
    };
  });
  await add('alpha');
  assert.equal(await alpha.count(), 0);
  assert.equal(await page.locator('#slot-alpha').isVisible(), true);

  await add('alpha');
  assert.equal(await alpha.isVisible(), true);
  await page.clock.runFor(1000);
  await add('bravo', true);
  assert.equal(await bravo.evaluate(button => button === document.activeElement), true);
  const first = await alpha.boundingBox();
  const second = await bravo.boundingBox();
  assert.ok(first.y + first.height < second.y);
  assert.equal(first.x + first.width, second.x + second.width);
  assert.equal((await page.locator('#slot-charlie').boundingBox()).x, alphaX);

  // A list edit from another extension page must survive a subsequent Undo.
  await page.evaluate(async () => {
    const { hiddenStreamers } = await chrome.storage.local.get('hiddenStreamers');
    await chrome.storage.local.set({ hiddenStreamers: ['added_elsewhere', ...hiddenStreamers] });
  });
  await page.clock.runFor(3967);
  assert.equal(await alpha.isVisible(), true);
  await page.clock.runFor(1);
  assert.equal(await alpha.count(), 0);
  assert.equal(await bravo.isVisible(), true);
  assert.equal(await page.locator('#slot-alpha').isVisible(), false);
  await page.evaluate(() => {
    const save = chrome.storage.local.set;
    chrome.storage.local.set = async () => {
      chrome.storage.local.set = save;
      throw new Error('Simulated Undo save failure');
    };
  });
  await bravo.press('Enter');
  assert.equal(await page.getByText('Could not unhide @bravo. Try again.').isVisible(), true);
  assert.equal(await bravo.isEnabled(), true);
  assert.equal(await bravo.evaluate(button => button === document.activeElement), true);
  assert.equal(await page.locator('#slot-bravo').isVisible(), false);
  await bravo.press('Enter');
  await page.locator('#slot-bravo').waitFor({ state: 'visible' });
  assert.equal(await page.locator('#slot-bravo button').evaluate(button => button === document.activeElement), true);
  assert.equal(await page.locator('#stc-toast-stack').count(), 0);
  assert.deepEqual(await hiddenList(), ['added_elsewhere', 'alpha', 'already_hidden']);
  assert.equal(await page.locator('#slot-alpha').isVisible(), false);
  assert.equal((await page.locator('#slot-bravo').boundingBox()).x, alphaX);
});

test('recap shelf and view counts can be hidden independently', async () => {
  // Model the live recap metadata, which has two count spans but no media-card stat.
  const recaps = await browser.newPage();
  recaps.on('pageerror', (error) => errors.push(error.message));
  await mockStorage(recaps, { hideVideoViewCounts: true, hideOtherViewCounts: true });
  await recaps.route('**/*', (route) => route.fulfill({ contentType: 'text/html', body: `<!doctype html>
    <main>
      <div id="recaps"><div><h2>Recent Recaps</h2></div><div class="preview-card-carousel">
        <button><video></video><strong>Streamer</strong><div class="tw-svg" id="recap-eye">Eye</div>
        <p id="recap-metadata"><span id="recap-visual" aria-hidden="true">1.2K · </span><span id="recap-accessible">1.2K views</span>1 day ago</p></button>
      </div></div>
      <div id="live"><div><h2>Live channels</h2></div><div class="preview-card-carousel">Live cards</div></div>
      <div><h2>Recent Recaps</h2><p id="unrelated-recaps">Unrelated text</p></div>
      <p id="generic-views">100 views</p>
    </main>` }));
  await recaps.goto('https://www.twitch.tv/directory/category/asmr');
  await recaps.addStyleTag({ path: path.join(extension, 'content.css') });
  await recaps.addScriptTag({ path: path.join(extension, 'content.js') });
  const recap = recaps.locator('#recaps');
  const recapCounts = recaps.locator('#recap-visual, #recap-accessible, #recap-eye');
  const setRecaps = (settings) => recaps.evaluate((data) => chrome.storage.local.set(data), settings);
  await recap.locator('#recap-visual').waitFor({ state: 'hidden' });
  for (const node of await recapCounts.all()) assert.equal(await node.isVisible(), false);
  assert.equal((await recaps.locator('#recap-metadata').innerText()).trim(), '1 day ago');
  assert.equal(await recap.getByText('Streamer').isVisible(), true);
  await setRecaps({ hideVideoViewCounts: false });
  await recap.locator('#recap-visual').waitFor({ state: 'visible' });
  for (const node of await recapCounts.all()) assert.equal(await node.isVisible(), true);
  assert.equal(await recaps.locator('#generic-views').isVisible(), false);
  await setRecaps({ hideRecentRecaps: true });
  await recap.waitFor({ state: 'hidden' });
  assert.equal(await recaps.locator('#live').isVisible(), true);
  assert.equal(await recaps.locator('#unrelated-recaps').isVisible(), true);
  await recap.evaluate((node) => {
    const replacement = node.cloneNode(true);
    replacement.removeAttribute('data-stc-recap-shelf');
    node.replaceWith(replacement);
  });
  await recaps.locator('#recaps[data-stc-recap-shelf]').waitFor({ state: 'attached' });
  assert.equal(await recap.isVisible(), false);
  await setRecaps({ hideRecentRecaps: false, hideVideoViewCounts: true });
  await recap.waitFor({ state: 'visible' });
  for (const node of await recapCounts.all()) assert.equal(await node.isVisible(), false);
  await recaps.close();
});

test('theatre video fits beside chat and fills the collapsed space', async () => {
  // Twitch's theatre player and chat both position against the viewport.
  const theatre = await browser.newPage({ viewport: { width: 1200, height: 800 } });
  theatre.on('pageerror', (error) => errors.push(error.message));
  await mockStorage(theatre, { chatPosition: 'left' });
  await theatre.route('**/*', (route) => route.fulfill({ contentType: 'text/html', body: `<!doctype html>
    <style>
      body { margin: 0; }
      #layout { display: flex; }
      #side-nav { width: 200px; }
      main { flex: 1; }
      .right-column { position: fixed; top: 0; right: 0; width: 340px; height: 100vh; }
      .right-column.collapsed { width: 40px; }
      .persistent-player { height: 200px; }
      .persistent-player--theatre { position: fixed; top: 0; right: 340px; left: 0; width: calc(100% - 340px); height: 100vh; }
      #layout:has(.collapsed) .persistent-player--theatre { width: 100%; right: 0; }
      video { display: block; width: 100%; height: 100%; }
    </style>
    <div id="layout">
      <nav id="side-nav">Navigation</nav>
      <main><div class="persistent-player persistent-player--theatre"><video></video></div></main>
      <aside class="right-column right-column--theatre">Chat</aside>
    </div>` }));
  await theatre.goto('https://www.twitch.tv/example');
  await theatre.addStyleTag({ path: path.join(extension, 'content.css') });
  await theatre.addScriptTag({ path: path.join(extension, 'content.js') });
  const theatreGeometry = (expected) => theatre.waitForFunction(({ chatLeft, videoLeft, videoRight }) => {
    const chat = document.querySelector('.right-column').getBoundingClientRect();
    const video = document.querySelector('video').getBoundingClientRect();
    return chat.left === chatLeft && video.left === videoLeft && video.right === videoRight;
  }, expected, { timeout: 3000 });
  await theatreGeometry({ chatLeft: 0, videoLeft: 340, videoRight: 1200 });
  await theatre.locator('.right-column').evaluate((chat) => {
    chat.classList.add('collapsed');
    chat.textContent = 'Expand chat';
  });
  await theatreGeometry({ chatLeft: 1160, videoLeft: 0, videoRight: 1200 });
  await theatre.locator('.right-column').evaluate((chat) => {
    chat.classList.remove('collapsed');
    chat.textContent = 'Chat';
  });
  await theatreGeometry({ chatLeft: 0, videoLeft: 340, videoRight: 1200 });
  await theatre.evaluate(() => chrome.storage.local.set({ chatPosition: 'right' }));
  await theatreGeometry({ chatLeft: 860, videoLeft: 0, videoRight: 860 });
  await theatre.close();
});

async function checkHiddenOfflinePreview(previewType) {
  // Twitch mounts these offline players outside the banner branch.
  const offline = await browser.newPage();
  offline.on('pageerror', (error) => errors.push(error.message));
  await mockStorage(offline, { hideOfflineChannelBanner: false, hideCurrentStreamViewerCount: true });
  await offline.route('**/*', (route) => route.fulfill({ contentType: 'text/html', body: `<!doctype html>
    <main>
      <div class="channel-root__player--offline" style="height: 250px">Banner</div>
      <section id="offline-channel-main-content">
        <div data-target="channel-header-right">Channel profile</div>
        <video id="clip" muted></video>
      </section>
      <div class="persistent-player" style="visibility: hidden">
        <div data-a-player-type="${previewType}"><video id="preview" muted></video></div>
      </div>
    </main>` }));
  await offline.goto('https://www.twitch.tv/example/');
  await offline.addStyleTag({ path: path.join(extension, 'content.css') });
  await offline.addScriptTag({ path: path.join(extension, 'content.js') });
  // Wait for the content script to apply the fixture settings before changing them.
  await offline.locator('html.stc-hide-current-stream-viewer-count').waitFor({ state: 'attached' });
  await offline.evaluate(async () => {
    const canvas = document.createElement('canvas');
    const context = canvas.getContext('2d');
    const stream = canvas.captureStream(0);
    const preview = document.querySelector('#preview');
    const clip = document.querySelector('#clip');
    for (const video of [preview, clip]) video.srcObject = stream;
    const started = Promise.all([preview.play(), clip.play()]);
    context.fillRect(0, 0, 10, 10);
    stream.getVideoTracks()[0].requestFrame();
    await started;
    await chrome.storage.local.set({ hideOfflineChannelBanner: true });
  });
  await offline.waitForFunction(() => document.querySelector('#preview').paused, null, { timeout: 3000 });
  const previewPlayer = offline.locator('.persistent-player');
  assert.equal(await previewPlayer.evaluate(player => getComputedStyle(player).display), 'none');
  assert.equal(await offline.locator('#clip').evaluate((video) => video.paused), false);
  assert.equal(await offline.getByText('Channel profile').isVisible(), true);

  // The hidden preview can receive another play request after the first pause.
  await offline.locator('#preview').evaluate((video) => {
    video.addEventListener('play', () => { video.dataset.restarted = 'true'; }, { once: true });
    void video.play().catch(() => {});
  });
  await offline.waitForFunction(() => {
    const video = document.querySelector('#preview');
    return video.dataset.restarted === 'true' && video.paused;
  });
  await offline.evaluate(() => chrome.storage.local.set({ hideOfflineChannelBanner: false }));
  assert.notEqual(await previewPlayer.evaluate(player => getComputedStyle(player).display), 'none');
  await offline.locator('#preview').evaluate((video) => video.play());
  assert.equal(await offline.locator('#preview').evaluate((video) => video.paused), false);

  // A player reused on an individual VOD watch page must keep playing.
  await offline.evaluate(() => {
    history.pushState({}, '', '/videos/123');
    return chrome.storage.local.set({ hideOfflineChannelBanner: true });
  });
  assert.equal(await offline.locator('#preview').evaluate((video) => video.paused), false);
  await offline.close();
}

test('hidden offline carousel stays paused and other clips keep playing', () =>
  checkHiddenOfflinePreview('channel_home_carousel'));

test('hidden offline channel trailer stays paused and other clips keep playing', () =>
  checkHiddenOfflinePreview('channel_trailer'));

test('homepage editor preserves keyboard focus and type across host font sizes', async () => {
  // Injected controls should keep their type scale when the host root changes.
  for (const hostSize of [10, 16]) {
    const page = await browser.newPage({ viewport: { width: 1100, height: 700 } });
    page.on('pageerror', (error) => errors.push(error.message));
    await mockStorage(page, { replaceHomepage: true, homepageCategories: categories });
    await page.route('**/*', (route) => route.fulfill({ contentType: 'text/html', body: `<html style="font-size:${hostSize}px"><body><main></main></body></html>` }));
    await page.goto('https://www.twitch.tv/');
    await page.addStyleTag({ path: path.join(extension, 'content.css') });
    await page.addScriptTag({ path: path.join(extension, 'content.js') });
    await page.locator('#stc-custom-homepage').waitFor();
    await page.getByRole('button', { name: 'Edit layout' }).focus();
    await page.keyboard.press('Enter');
    await page.waitForFunction(() => document.activeElement?.textContent === 'Done');
    const arrow = page.getByRole('button', { name: `Move right: ${categories[1].name}`, exact: true });
    await arrow.focus();
    await arrow.press('Enter');
    await page.waitForFunction(() => document.activeElement?.dataset.direction === '-1' && document.activeElement.closest('[data-category-slug]')?.dataset.categorySlug === 'a-long-category-name');
    const sizes = await page.evaluate(() => ['#stc-custom-homepage', '.stc-edit-categories', '.stc-home-category-action', '.stc-category-edit-status'].map((selector) => getComputedStyle(document.querySelector(selector)).fontSize));
    assert.deepEqual(sizes, ['14px', '14px', '14px', '14px']);
    if (hostSize === 10) await page.screenshot({ path: path.join(output, 'homepage-editor.png') });
    await page.close();
  }
});
