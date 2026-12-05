'use strict';

const { spawnSync } = require('node:child_process');
const { createHash } = require('node:crypto');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { chromium } = require('playwright');
const { expect: playwrightExpect } = require('playwright/test');

const expect = playwrightExpect.configure({ timeout: 6000 });
const root = path.resolve(__dirname, '../..');
const version = require('../../package.json').version;
const twitch = 'https://www.twitch.tv';
const directory = '/directory/all';
const banner = '.channel-root__player--offline';
const preview = ':is([data-a-player-type="channel_home_carousel"], [data-a-player-type="channel_trailer"]) video';
const liveVideo = '[data-a-player-type="site"] video';
const hiddenBanner = '[data-purplify-offline-banner-hidden]';
const cardLink = 'a[data-a-target="preview-card-image-link"]';
const card = 'article, [role="article"], [data-a-target="preview-card"]';
const usernamePattern = /^[a-z0-9_]{1,25}$/i;
const offlineProfile = '#offline-channel-main-content';

class Unavailable extends Error {}
class LayoutChanged extends Error {}

function channelPath(name, variable) {
  if (!usernamePattern.test(name)) throw new Error(`${variable} must be a Twitch username.`);
  return `/${name.toLowerCase()}`;
}

function extractRelease(destination) {
  const zip = path.join(root, 'dist', `purplify-${version}.zip`);
  if (!fs.existsSync(zip)) throw new Error('Run npm run package to build the release ZIP first.');
  const expected = fs.readFileSync(`${zip}.sha256`, 'utf8').trim().split(/\s+/)[0];
  const actual = createHash('sha256').update(fs.readFileSync(zip)).digest('hex');
  if (expected.toLowerCase() !== actual) throw new Error('The release ZIP checksum does not match.');
  const python = process.platform === 'win32' ? 'python' : 'python3';
  const result = spawnSync(python, ['-m', 'zipfile', '-e', zip, destination], { encoding: 'utf8' });
  if (result.error) throw result.error;
  if (result.status !== 0) throw new Error(result.stderr.trim() || 'Could not extract the release ZIP.');
}

async function visit(page, route) {
  const response = await page.goto(twitch + route, { waitUntil: 'domcontentloaded' }).catch(error => {
    if (error.name === 'TimeoutError' || error.message.includes('net::ERR_')) {
      throw new Unavailable(`Could not reach ${route} (${error.message.split('\n')[0]})`);
    }
    throw error;
  });
  if (response && !response.ok()) throw new Unavailable(`Twitch returned HTTP ${response.status()} for ${route}`);
  const reject = page.getByRole('button', { name: 'Reject', exact: true });
  await reject.waitFor({ timeout: 2500 }).catch(() => {});
  if (await reject.isVisible()) await reject.click();
}

async function baseline(locator, reason) {
  await locator.waitFor().catch(error => {
    if (error.name !== 'TimeoutError') throw error;
    throw new LayoutChanged(reason);
  });
}

async function expectPlaybackAdvances(video) {
  const start = await video.evaluate(element => element.currentTime);
  await expect.poll(() => video.evaluate((element, time) =>
    !element.paused && element.readyState >= 2 && element.currentTime > time + 0.5, start),
  { message: 'Expected the video playback clock to advance' }).toBe(true);
}

async function waitForPlayback(page, video) {
  const overlay = page.getByRole('button', { name: 'Play', exact: true }).filter({ visible: true }).first();
  if (await overlay.isVisible() && await video.evaluate(element => element.paused)) await overlay.click();
  const start = await video.evaluate(element => element.currentTime);
  const element = await video.elementHandle();
  try {
    await page.waitForFunction(({ element, start }) =>
      !element.paused && element.readyState >= 2 && element.currentTime > start + 0.5,
    { element, start });
  } catch (error) {
    if (error.name !== 'TimeoutError') throw error;
    throw new Unavailable('Twitch supplied a player, but playback did not start.');
  } finally {
    await element.dispose();
  }
}

async function offlineCheck(page, popup, route) {
  await visit(page, route);
  const profile = page.locator(offlineProfile);
  const liveInformation = page.locator('#live-channel-stream-information');
  const player = page.locator(preview);
  await baseline(profile.or(liveInformation).first(), `${route} loaded with an unfamiliar channel Home layout`);
  if (await liveInformation.isVisible() && !await profile.isVisible()) {
    throw new Unavailable(`${route} is live right now. Choose an offline channel.`);
  }
  await player.waitFor({ state: 'attached' }).catch(async error => {
    if (error.name !== 'TimeoutError') throw error;
    const hasBroadcasts = profile.getByRole('heading', { name: 'Recent broadcasts', exact: true });
    if (await hasBroadcasts.isVisible() || await page.locator('main video, main a[href^="/videos/"]').count()) {
      throw new LayoutChanged(`${route} has broadcasts or video, but the offline preview player was not recognised`);
    }
    throw new Unavailable(`${route} has no featured VOD or recent broadcasts. Choose an offline channel with a VOD.`);
  });
  await waitForPlayback(page, player);

  await expect(page.locator(banner)).toBeVisible();
  await expect(player).toBeVisible();
  await popup.getByRole('checkbox', { name: 'Hide offline channel banner' }).check();
  await expect(page.locator(banner)).toBeHidden();
  await expect(player).toBeHidden();
  await expect(profile).toBeVisible();
  await expect(player).toHaveJSProperty('paused', true);

  const time = await player.evaluate(element => {
    element.addEventListener('play', () => { element.dataset.purplifySmokeReplay = 'true'; }, { once: true });
    void element.play().catch(() => {});
    return element.currentTime;
  });
  await expect(player).toHaveAttribute('data-purplify-smoke-replay', 'true');
  await expect(player).toHaveJSProperty('paused', true);
  if (Math.abs(await player.evaluate(element => element.currentTime) - time) > 0.25) {
    throw new Error('The hidden VOD advanced after a replay attempt.');
  }

  await page.reload({ waitUntil: 'domcontentloaded' });
  await expect(profile).toBeVisible();
  await expect(page.locator(banner)).toBeHidden();
  await expect(player).toBeHidden();
  await expect(player).toHaveJSProperty('paused', true, { timeout: 10000 });

  for (const tab of ['about', 'clips?range=30d', 'videos', 'schedule']) {
    await visit(page, `${route}/${tab}`);
    await expect(profile).toBeVisible();
    await expect(page.locator(banner)).toHaveCount(1);
    await expect(page.locator(banner)).toBeHidden();
    await expect(page.locator('.channel-root__info--offline')).toHaveCSS('margin-top', '0px');
    await expect(player.filter({ visible: true })).toHaveCount(0);
  }
  return route;
}

async function directoryCheck(page, popup) {
  await visit(page, directory);
  await baseline(page.locator('main article, main [role="article"], main [data-a-target="preview-card"]').first(),
    'The directory loaded without recognisable stream cards');
  const candidate = page.locator(cardLink).filter({ visible: true }).first();
  await baseline(candidate, 'Stream cards loaded without recognisable channel links');
  const href = await candidate.getAttribute('href');
  if (!href) throw new Error('A directory card has no channel link.');
  const route = new URL(href, twitch).pathname;
  const username = route.slice(1).toLowerCase();
  if (!usernamePattern.test(username)) throw new Error('A directory card no longer links directly to a channel.');
  const channelCard = page.locator(card).filter({ has: page.locator(`${cardLink}[href=${JSON.stringify(href)}]`) }).first();
  await expect(channelCard).toBeVisible();
  const form = popup.locator('#streamerForm');
  await form.getByRole('textbox').fill(username);
  await form.getByRole('button', { name: 'Add', exact: true }).click();
  const remove = popup.getByRole('button', { name: `Remove ${username}`, exact: true });
  await expect(remove).toBeVisible();
  await expect(channelCard).toBeHidden();
  await remove.click();
  await expect(channelCard).toBeVisible();
  return username;
}

async function streamerUndoCheck(page, popup) {
  await visit(page, directory);
  const options = ':is(button, [role="button"])[aria-label="Show more options for this channel"]';
  const links = page.locator(card).locator(cardLink).filter({ visible: true });
  await baseline(links.nth(1), 'Fewer than two stream cards were present in the directory.');
  const candidates = await links.evaluateAll((elements, pattern) => {
    const usernames = new Map();
    for (const link of elements) {
      const username = link.pathname.slice(1).toLowerCase();
      if (new RegExp(pattern, 'i').test(username)) usernames.set(username, link.getAttribute('href'));
      if (usernames.size === 2) break;
    }
    return [...usernames];
  }, usernamePattern.source);
  if (candidates.length < 2) throw new LayoutChanged('Two distinct directory channel links are required.');

  const cards = candidates.map(([, href]) => page.locator(card).filter({
    has: page.locator(`${cardLink}[href=${JSON.stringify(href)}]`)
  }).first());
  const undo = candidates.map(([username]) =>
    page.getByRole('button', { name: `Undo hiding @${username}`, exact: true }));
  const nativeMenus = (await Promise.all(cards.map(stream => stream.locator(options).count()))).every(Boolean);
  if (!nativeMenus) {
    if (!await page.locator('[data-a-target="login-button"]').first().isVisible()) {
      throw new LayoutChanged('The card menu is missing in a layout without the signed-out login button.');
    }
    // Signed-out Twitch omits the card menu. Model only that control so this
    // still exercises Purplify against Twitch's real cards, grid and CSS.
    for (const [index, channelCard] of cards.entries()) {
      await channelCard.evaluate((stream, menuId) => {
        const trigger = document.createElement('button');
        trigger.type = 'button';
        trigger.textContent = 'Options';
        trigger.setAttribute('aria-label', 'Show more options for this channel');
        trigger.setAttribute('aria-controls', menuId);
        const menu = document.createElement('div');
        menu.id = menuId;
        menu.setAttribute('role', 'menu');
        menu.hidden = true;
        for (const label of ['Not Interested', 'Report Channel']) {
          const item = document.createElement('button');
          item.type = 'button';
          item.textContent = label;
          menu.append(item);
        }
        trigger.addEventListener('click', () => { menu.hidden = false; });
        menu.addEventListener('keydown', event => {
          if (event.key === 'Escape') menu.hidden = true;
        });
        stream.append(trigger);
        document.body.prepend(menu);
      }, `purplify-smoke-menu-${index}`);
    }
  }

  for (const [index, channelCard] of cards.entries()) {
    await channelCard.locator(options).last().click();
    const hide = page.getByRole('menuitem', { name: 'Add streamer to hidden list' });
    await baseline(hide, 'The directory card menu did not expose the Purplify action.');
    await hide.click();
    await expect(channelCard).toBeHidden();
    await expect(page.getByText('Report Channel', { exact: true }).filter({ visible: true })).toHaveCount(0);
    await expect(undo[index]).toBeVisible();
  }

  const [first, second] = await Promise.all(undo.map(button => button.boundingBox()));
  if (!first || !second || first.y + first.height >= second.y ||
      Math.abs(first.x + first.width - second.x - second.width) > 2 ||
      first.y > 150 || first.x + first.width < (page.viewportSize()?.width ?? 0) - 80) {
    throw new Error('Undo toasts did not stack in the top-right corner.');
  }
  await undo[0].click();
  await expect(cards[0]).toBeVisible();
  await expect(cards[1]).toBeHidden();
  await expect(undo[0]).toHaveCount(0);
  await expect(undo[1]).toHaveCount(0);
  await expect(cards[1]).toBeHidden();
  await popup.getByRole('button', { name: `Remove ${candidates[1][0]}`, exact: true }).click();
  await expect(cards[1]).toBeVisible();
  return nativeMenus ? 'native card menus' : 'live grid with test menus because Twitch omits them when signed out';
}

async function findPlayingChannel(page, configured) {
  let routes = configured ? [configured] : [];
  if (!configured) {
    await visit(page, directory);
    const links = page.locator(cardLink);
    await baseline(links.first(), 'The live directory loaded without recognisable channel links');
    routes = await links.evaluateAll((elements, pattern) =>
      [...new Set(elements.map(element => element.pathname)
        .filter(route => new RegExp(pattern, 'i').test(route.slice(1))))].slice(0, 6), usernamePattern.source);
  }
  if (!routes.length) throw new LayoutChanged('The live directory links did not contain channel usernames.');
  let unfamiliarLayout;
  for (const route of routes) {
    try {
      await visit(page, route);
      await baseline(page.locator('#live-channel-stream-information').or(page.locator(offlineProfile)).first(),
        `${route} did not expose live stream information or an offline profile`);
      if (await page.locator(offlineProfile).isVisible()) throw new Unavailable('The channel is offline.');
      const player = page.locator(liveVideo).first();
      await baseline(player, `${route} is live but its video player was not recognised`);
      await waitForPlayback(page, player);
    } catch (error) {
      if (!(error instanceof Unavailable || error instanceof LayoutChanged)) throw error;
      if (error instanceof LayoutChanged) unfamiliarLayout ??= error;
      console.log(`  Live candidate ${route}: ${error.message}`);
      continue;
    }
    if (unfamiliarLayout) throw unfamiliarLayout;
    return route;
  }
  if (unfamiliarLayout) throw unfamiliarLayout;
  throw new Unavailable('None of the candidate streams started playback. Retry or set TWITCH_LIVE_CHANNEL.');
}

async function theatreCheck(page, popup) {
  const player = page.locator(liveVideo).first();
  await expect(page.locator(hiddenBanner)).toHaveCount(0);
  // Keep the video check independent of the extension's own layout markers.
  const geometry = () => page.evaluate(() => {
    const video = document.querySelector('[data-a-player-type="site"] video');
    const chat = document.querySelector('.stream-chat');
    const v = video?.getBoundingClientRect();
    const c = chat?.getBoundingClientRect();
    return {
      left: v?.left ?? -1,
      right: v?.right ?? -1,
      width: window.innerWidth,
      chatLeft: c?.left ?? -1,
      chatRight: c?.right ?? -1,
      chatVisible: Boolean(c?.width && c.height && chat.checkVisibility())
    };
  });
  const leftChatFits = async () => {
    const box = await geometry();
    return box.chatVisible && Math.abs(box.chatLeft) <= 3 &&
      Math.abs(box.left - box.chatRight) <= 3 && Math.abs(box.right - box.width) <= 3;
  };
  const fullWidth = async () => {
    const box = await geometry();
    return !box.chatVisible && Math.abs(box.left) <= 3 && Math.abs(box.right - box.width) <= 3;
  };

  const windowed = page.locator('.persistent-player--theatre');
  const chatToggle = page.locator('[data-a-target="right-column__toggle-collapse-btn"]');
  await page.keyboard.press('Alt+t');
  await expect(windowed).toBeVisible();
  // Native right chat establishes that Twitch supplied the theatre layout.
  await expect.poll(async () => {
    const box = await geometry();
    return box.chatVisible && box.chatLeft > 0 && Math.abs(box.right - box.chatLeft) <= 3;
  }).toBe(true);

  await popup.locator('input[name="chatPosition"][value="left"]').check();
  await expect.poll(leftChatFits, { message: 'Left chat overlaps or leaves a gap beside the theatre video' }).toBe(true);
  await chatToggle.click();
  await expect(chatToggle).toHaveAttribute('aria-label', 'Expand Chat');
  await expect.poll(fullWidth, { message: 'The theatre video does not reclaim the collapsed chat space' }).toBe(true);
  await chatToggle.click();
  await expect.poll(leftChatFits, { message: 'Reopened chat does not fit beside the theatre video' }).toBe(true);
  await page.setViewportSize({ width: 1360, height: 850 });
  await expect.poll(leftChatFits, { message: 'Left chat and the theatre video do not fit after resizing' }).toBe(true);
  await page.keyboard.press('Alt+t');
  await expect(windowed).toBeHidden();
  await expect.poll(async () => {
    const box = await geometry();
    return box.chatVisible && Math.abs(box.left - box.chatRight) <= 3;
  }).toBe(true);
  await expectPlaybackAdvances(player);
}

async function main() {
  const offline = channelPath(process.env.TWITCH_OFFLINE_CHANNEL ?? 'aws', 'TWITCH_OFFLINE_CHANNEL');
  const live = process.env.TWITCH_LIVE_CHANNEL ? channelPath(process.env.TWITCH_LIVE_CHANNEL, 'TWITCH_LIVE_CHANNEL') : null;
  const scratch = fs.mkdtempSync(path.join(os.tmpdir(), 'purplify-live-'));
  const results = [];
  let context;
  try {
    extractRelease(scratch);
    const executablePath = process.env.CHROME_EXECUTABLE;
    context = await chromium.launchPersistentContext(path.join(scratch, 'profile'), {
      channel: executablePath ? undefined : 'chrome',
      executablePath,
      headless: true,
      ignoreDefaultArgs: ['--disable-extensions'],
      args: ['--enable-unsafe-extension-debugging', '--autoplay-policy=no-user-gesture-required'],
      viewport: { width: 1660, height: 1000 }
    });
    context.setDefaultTimeout(6000);
    context.setDefaultNavigationTimeout(20000);
    const session = await context.browser().newBrowserCDPSession();
    const { product } = await session.send('Browser.getVersion');
    const { id } = await session.send('Extensions.loadUnpacked', { path: path.join(scratch, 'purplify') });
    const popup = await context.newPage();
    await popup.goto(`chrome-extension://${id}/popup.html`);
    console.log(`Purplify ${version} release ZIP in ${product} | ${new Date().toISOString()}`);

    async function check(name, run) {
      const page = await context.newPage();
      try {
        const details = await run(page);
        results.push('PASS');
        console.log(`PASS ${name} (${details})`);
      } catch (error) {
        const status = error instanceof Unavailable ? 'SKIP' : 'FAIL';
        results.push(status);
        const reason = error instanceof LayoutChanged ? 'Twitch layout changed. ' : '';
        console.log(`${status} ${name}: ${reason}${error.message}`);
      } finally {
        await page.close();
      }
    }

    await check('Hidden streamer disappears and comes back', page => directoryCheck(page, popup));
    await check('Card-menu Undo stacks, restores, and expires', page => streamerUndoCheck(page, popup));
    await check('Offline banner hides across channel tabs and the preview stays paused', page => offlineCheck(page, popup, offline));
    await check('Live playback and left chat in theatre mode', async page => {
      const hideOfflineBanner = popup.getByRole('checkbox', { name: 'Hide offline channel banner' });
      await hideOfflineBanner.uncheck();
      const route = await findPlayingChannel(page, live);
      await hideOfflineBanner.check();
      await expectPlaybackAdvances(page.locator(liveVideo).first());
      await theatreCheck(page, popup);
      return route;
    });
    const count = status => results.filter(result => result === status).length;
    console.log(`${count('PASS')} passed, ${count('FAIL')} failed, ${count('SKIP')} skipped.`);
    process.exitCode = results.includes('FAIL') ? 1 : results.includes('SKIP') ? 2 : 0;
  } finally {
    try {
      await context?.close();
    } finally {
      fs.rmSync(scratch, { recursive: true, force: true, maxRetries: 3 });
    }
  }
}

if (require.main === module) {
  main().catch(error => {
    console.error(error);
    process.exitCode = 1;
  });
}

module.exports = { offlineCheck, directoryCheck, findPlayingChannel, Unavailable, LayoutChanged };
