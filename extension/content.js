/*
 * Purplify
 * Copyright (c) 2026 SweetSamanthaVR
 * SPDX-License-Identifier: MIT
 */

(() => {
  'use strict';

  // Settings, defaults and selectors. The historical stc- DOM prefix is
  // intentionally retained for stability across updates. It is an internal
  // namespace, not a supported Sweet backup format or a product name.
  const COUNT_DEFAULTS = Object.freeze({
    hideCurrentStreamViewerCount: false,
    hideLeftNavViewerCount: false,
    hideBrowsePageViewerAndFollowerCounts: false,
    hideBrowseDirectoryViewerCounts: false,
    hideOtherStreamCardViewerCounts: false,
    hideVideoViewCounts: false,
    hideOtherViewCounts: false
  });

  const DEFAULT_HOME_CATEGORIES = Object.freeze([
    { name: 'Just Chatting', slug: 'just-chatting' },
    { name: 'Software and Game Development', slug: 'software-and-game-development' }
  ]);

  const COUNT_KEYS = Object.freeze(Object.keys(COUNT_DEFAULTS));
  const DEFAULTS = Object.freeze({
    ...COUNT_DEFAULTS,
    replaceHomepage: false,
    homepageCategories: DEFAULT_HOME_CATEGORIES,
    hideStories: false,
    hideLiveChannels: false,
    hideRecommendedCategories: false,
    hideViewersAlsoWatch: false,
    hideSaveYourStreak: false,
    hideTopNavAdFree: false,
    hideOfflineChannelBanner: false,
    hideRecentRecaps: false,
    autoClaimBonusPoints: false,
    sidebarPosition: 'left',
    chatPosition: 'right',
    hiddenStreamers: []
  });

  const ROOT_CURRENT_STREAM_CLASS = 'stc-hide-current-stream-viewer-count';
  const ROOT_LEFT_NAV_CLASS = 'stc-hide-left-nav-viewer-count';
  const ROOT_STORIES_CLASS = 'stc-hide-stories';
  const ROOT_LIVE_CHANNELS_CLASS = 'stc-hide-live-channels';
  const ROOT_RECOMMENDED_CATEGORIES_CLASS = 'stc-hide-recommended-categories';
  const ROOT_VIEWERS_ALSO_WATCH_CLASS = 'stc-hide-viewers-also-watch';
  const ROOT_SAVE_STREAK_CLASS = 'stc-hide-save-streak';
  const COUNT_ATTRIBUTE = 'data-stc-hidden-count';
  const STREAMER_ATTRIBUTE = 'data-stc-hidden-streamer';
  const STREAMER_SLOT_ATTRIBUTE = 'data-stc-hidden-streamer-slot';
  const TOP_NAV_PROMO_ATTRIBUTE = 'data-stc-hidden-top-nav-ad-free';
  const BROWSE_HEADER_ATTRIBUTE = 'data-stc-hide-browse-header-counts';
  const OFFLINE_BANNER_ATTRIBUTE = 'data-purplify-offline-banner-hidden';
  const OFFLINE_PREVIEW_SELECTOR = [
    `video[${OFFLINE_BANNER_ATTRIBUTE}="true"]`,
    `[${OFFLINE_BANNER_ATTRIBUTE}="true"] video`,
    '[data-a-player-type="channel_home_carousel"] video',
    '[data-a-player-type="channel_trailer"] video'
  ].join(', ');
  const RECAP_SHELF_ATTRIBUTE = 'data-stc-recap-shelf';

  const HOMEPAGE_HOST_ATTRIBUTE = 'data-stc-custom-homepage-host';
  const HOMEPAGE_ID = 'stc-custom-homepage';
  const CATEGORY_ADD_BUTTON_ID = 'stc-add-homepage-category';
  const CATEGORY_ADD_FALLBACK_CLASS = 'stc-category-save-fallback';
  const CATEGORY_TOAST_ID = 'stc-category-save-toast';
  const TOAST_STACK_ID = 'stc-toast-stack';
  const MINI_PLAYER_PATH_ATTRIBUTE = 'data-stc-mini-player-path';
  const MINI_PLAYER_ROOT_ATTRIBUTE = 'data-stc-mini-player-root';

  const TOP_NAV_PROMO_SELECTOR = 'button, a[href], [role="button"]';
  const TOP_NAV_PROMO_RE = /^Try\s+1[- ]Month\s+Ad[- ]Free$/i;

  const CURRENT_STREAM_COUNT_SELECTOR = [
    '[data-a-target="animated-channel-viewers-count"]',
    '[data-a-target="channel-viewers-count"]'
  ].join(', ');
  const LEFT_NAV_COUNT_SELECTOR = '[data-a-target="side-nav-live-status"]';
  const MEDIA_CARD_STAT_SELECTOR = '.tw-media-card-stat';
  const COUNT_TEXT_SELECTOR = `${MEDIA_CARD_STAT_SELECTOR}, p, span`;

  const CARD_SELECTOR = '.side-nav-card, [data-a-target="side-nav-card"]';
  const SIDEBAR_SIGNAL_SELECTOR = [
    CARD_SELECTOR,
    '[data-a-target="side-nav-card-metadata"]',
    '[data-a-target="side-nav-live-status"]',
    '[data-a-target="side-nav-offline-text"]'
  ].join(', ');

  const STREAM_PREVIEW_IMAGE_LINK_SELECTOR = 'a[data-a-target="preview-card-image-link"][href]';
  const STREAM_PREVIEW_LINK_SELECTOR = [
    STREAM_PREVIEW_IMAGE_LINK_SELECTOR,
    'a[data-a-target="preview-card-channel-link"][href]'
  ].join(', ');

  const PORTRAIT_CLIP_GRID_SELECTOR = '[data-a-target="portrait-clip-grid"]';
  const PORTRAIT_CLIP_CARD_SELECTOR = `${PORTRAIT_CLIP_GRID_SELECTOR} > [data-a-target^="portrait-clips-card-"]`;
  const PORTRAIT_CLIP_PATH = /^\/[a-z0-9_]{1,25}\/clip\/[^/]+\/?$/i;
  const SEARCH_VIDEO_CARD_SELECTOR = '[data-a-target="search-result-video"]';
  const SEARCH_VIDEO_PATH = /^\/[a-z0-9_]{1,25}\/video\/\d+\/?$/i;
  const VOD_PREVIEW_PATH = /^\/videos\/\d+\/?$/i;
  const CATEGORY_VIDEOS_PATH = /^\/directory\/category\/[^/]+\/videos(?:\/[^/]+)?\/?$/;
  const CHANNEL_MEDIA_TAB_PATH = /^\/[a-z0-9_]{1,25}\/(?:clips|videos)\/?$/i;
  const STREAM_PREVIEW_CARD_SELECTOR = [
    'article', '[role="article"]', '[data-a-target="preview-card"]',
    PORTRAIT_CLIP_CARD_SELECTOR, SEARCH_VIDEO_CARD_SELECTOR
  ].join(', ');
  const STREAM_PREVIEW_SLOT_SELECTOR = [
    '[data-target="directory-container"] .tw-tower > *',
    '#following-page-main-content .tw-tower > *',
    '.tw-tower > [data-a-target^="clips-card-"]'
  ].join(', ');
  const CATEGORY_VIDEO_SLOT_SELECTOR = '.tw-tower > [data-a-target^="video-tower-card-"]';
  const BONUS_POINTS_SUMMARY_SELECTOR = '.community-points-summary';
  const BONUS_POINTS_BUTTON_SELECTOR = 'button:is([aria-label="Claim Bonus" i], :has(.claimable-bonus__icon))';
  const STREAM_MENU_SELECTOR = '[role="menu"]';
  const STREAM_CARD_OPTIONS_SELECTOR = '[aria-label="Show more options for this channel"]';
  const STREAM_CARD_DIALOG_POPOVER_SELECTOR = '.tw-dialog-layer [role="dialog"][aria-modal="false"] [data-popper-placement]';
  const STREAM_MENU_INTERACTIVE_SELECTOR = [
    'button',
    '[role="menuitem"]',
    '[role="option"]',
    'a[href]'
  ].join(', ');
  const STREAM_MENU_CONTEXT_TTL_MS = 5000;
  const STREAMER_UNDO_TOAST_MS = 5000;
  const STREAM_MENU_ACTION_ATTRIBUTE = 'data-stc-add-hidden-streamer-action';
  const STREAM_MENU_DIVIDER_ATTRIBUTE = 'data-stc-hidden-streamer-menu-divider';
  const DISMISSED_STREAM_POPOVER_ATTRIBUTE = 'data-stc-dismissed-stream-popover';
  const dismissedStreamPopovers = new WeakMap();
  const streamerUndoToasts = new Map();

  const GENERIC_COUNT_RE = /^[0-9][0-9.,]*\s*[KMB]?\s+(viewers?|views?)$/i;
  const GENERIC_VIEWER_RE = /^[0-9][0-9.,]*\s*[KMB]?\s+viewers?$/i;
  const CARD_VIEWER_RE = /viewers?$/i;
  const CARD_VIEWS_RE = /views?$/i;

  const CHAT_CONTEXT_SELECTOR = [
    '[data-a-target="chat-line-message"]',
    '[data-test-selector="chat-line-message"]',
    '.chat-line__message',
    '[data-a-target="chat-scroller"]',
    '[data-test-selector="chat-scrollable-area__message-container"]'
  ].join(', ');

  const RESERVED_PATHS = new Set([
    'about', 'bits', 'clips', 'collections', 'directory', 'downloads', 'drops',
    'following', 'inventory', 'jobs', 'moderating', 'p', 'prime', 'products',
    'schedule', 'search', 'settings', 'subscriptions', 'turbo', 'videos', 'wallet'
  ]);

  let settings = {
    ...COUNT_DEFAULTS,
    replaceHomepage: DEFAULTS.replaceHomepage,
    homepageCategories: DEFAULT_HOME_CATEGORIES.map((category) => ({ ...category })),
    hideStories: DEFAULTS.hideStories,
    hideLiveChannels: DEFAULTS.hideLiveChannels,
    hideRecommendedCategories: DEFAULTS.hideRecommendedCategories,
    hideViewersAlsoWatch: DEFAULTS.hideViewersAlsoWatch,
    hideSaveYourStreak: DEFAULTS.hideSaveYourStreak,
    hideTopNavAdFree: DEFAULTS.hideTopNavAdFree,
    hideOfflineChannelBanner: DEFAULTS.hideOfflineChannelBanner,
    hideRecentRecaps: DEFAULTS.hideRecentRecaps,
    autoClaimBonusPoints: DEFAULTS.autoClaimBonusPoints,
    sidebarPosition: DEFAULTS.sidebarPosition,
    chatPosition: DEFAULTS.chatPosition,
    hiddenStreamers: []
  };
  let hiddenStreamerSet = new Set();
  let hiddenStreamerPath = location.pathname;
  let bonusPointsSummary = null;
  let observedBonusPointsPath = null;
  let claimedBonusButton = null;
  let pendingStreamerUpdate = Promise.resolve();
  let observer = null;
  let homepageSyncScheduled = false;
  let categorySaveSyncScheduled = false;
  let categorySavePending = false;
  let categoryToastTimeout = null;
  let pageNavigationBridgePromise = null;
  let pendingStreamMenuContext = null;
  let streamMenuScanScheduled = false;
  let editingHomepageLayout = false;
  let homepageCategoryMovePending = false;
  let sidebarLayoutHost = null;
  let sidebarLayoutBranch = null;
  let sidebarLayoutChildCount = null;
  let sidebarTrailingBranches = [];
  let sidebarLayoutRoute = null;
  let sidebarLayoutViewportWidth = null;
  let sidebarLayoutMode = null;
  let sidebarLayoutContent = null;
  let chatLayoutBranch = null;
  let chatLayoutHost = null;
  let chatLayoutRoot = null;
  let fixedChatDock = null;
  let fixedChatVideo = null;
  let absoluteChatDock = null;
  let absoluteChatVideo = null;
  let chatSidebarBranch = null;
  let chatLayoutOfflineHome = null;
  let shiftedChannelInfo = null;
  let playerGeometrySyncScheduled = false;
  let offlineBannerSyncScheduled = false;
  let recapSyncScheduled = false;
  let recapShelf = null;
  let hiddenOfflineBanner = null;

  function normaliseUsername(value) {
    return String(value || '').trim().replace(/^@/, '').toLowerCase();
  }

  function normaliseHiddenStreamers(value) {
    if (!Array.isArray(value)) return [];
    return [...new Set(value.map(normaliseUsername).filter(Boolean))];
  }

  function normaliseCategorySlug(value) {
    const slug = String(value || '').trim().toLowerCase();
    return /^[a-z0-9-]+$/.test(slug) ? slug : '';
  }

  function normaliseHomepageCategories(value) {
    if (!Array.isArray(value)) return [];

    const seen = new Set();
    const output = [];

    value.forEach((entry) => {
      const name = String(entry?.name || '').trim();
      const slug = normaliseCategorySlug(entry?.slug);
      if (!name || !slug || seen.has(slug)) return;
      seen.add(slug);
      output.push({ name, slug });
    });

    return output;
  }

  function twitchUrlFromHref(href) {
    if (!href) return null;

    try {
      const url = new URL(href, 'https://www.twitch.tv/');
      if (url.protocol !== 'https:' || url.port) return null;
      return url.hostname === 'www.twitch.tv' || url.hostname === 'twitch.tv' ? url : null;
    } catch {
      return null;
    }
  }

  function usernameFromPath(pathname) {
    const firstSegment = pathname?.split('/').filter(Boolean)[0];
    if (!firstSegment) return null;

    const username = normaliseUsername(firstSegment);
    return RESERVED_PATHS.has(username) ? null : username;
  }

  // Viewer and view count handling.
  function isBrowseRoute() {
    return location.pathname === '/directory' || location.pathname.startsWith('/directory/');
  }

  function hasDynamicCountHidingEnabled() {
    return settings.hideBrowsePageViewerAndFollowerCounts ||
      settings.hideBrowseDirectoryViewerCounts ||
      settings.hideOtherStreamCardViewerCounts ||
      settings.hideVideoViewCounts ||
      settings.hideOtherViewCounts;
  }

  function setCountAttribute(element, hidden) {
    if (!(element instanceof Element)) return;

    if (hidden) {
      element.setAttribute(COUNT_ATTRIBUTE, 'true');
    } else {
      element.removeAttribute(COUNT_ATTRIBUTE);
    }
  }

  function isInsideChat(element) {
    return Boolean(element.closest(CHAT_CONTEXT_SELECTOR));
  }

  function isInsideDirectCountContext(element) {
    return Boolean(element.closest(`${CURRENT_STREAM_COUNT_SELECTOR}, ${LEFT_NAV_COUNT_SELECTOR}`));
  }

  function findBrowseHeaderRow(countElement) {
    if (!(countElement instanceof Element)) return null;

    // Twitch places the category viewer total, a separator, the follower total,
    // another separator and the category tags in one metadata row. Marking the
    // row is more reliable than marking the separators because React can replace
    // individual children while the page is open.
    let wrapper = countElement.parentElement;

    for (let depth = 0; wrapper && depth < 4; depth += 1) {
      const row = wrapper.parentElement;
      if (!row) break;

      const hasFollowers = Array.from(row.querySelectorAll('p[title], span[title]')).some((node) =>
        /\bFollowers$/i.test(node.getAttribute('title') || '')
      );

      if (hasFollowers) return row;
      wrapper = row;
    }

    return null;
  }

  function setBrowseHeaderCountsVisibility(countElement, hidden) {
    const row = findBrowseHeaderRow(countElement);
    if (!row) return false;

    if (hidden) {
      row.setAttribute(BROWSE_HEADER_ATTRIBUTE, 'true');
    } else {
      row.removeAttribute(BROWSE_HEADER_ATTRIBUTE);
    }

    return true;
  }

  function clearBrowseHeaderHiding() {
    document.querySelectorAll(`[${BROWSE_HEADER_ATTRIBUTE}]`).forEach((row) => {
      row.removeAttribute(BROWSE_HEADER_ATTRIBUTE);
    });
  }

  function inspectCountElement(element) {
    if (!(element instanceof Element)) return;

    if (recapShelf?.contains(element) &&
        element.matches('button:has(video) .tw-svg + p > span[aria-hidden="true"] + span')) {
      setCountAttribute(element, false);
      return;
    }

    if (element.matches(MEDIA_CARD_STAT_SELECTOR)) {
      const text = (element.textContent || '').trim();
      let shouldHide = false;

      if (CARD_VIEWER_RE.test(text)) {
        shouldHide = isBrowseRoute()
          ? settings.hideBrowseDirectoryViewerCounts
          : settings.hideOtherStreamCardViewerCounts;
      } else if (CARD_VIEWS_RE.test(text)) {
        shouldHide = settings.hideVideoViewCounts;
      }

      setCountAttribute(element, shouldHide);
      return;
    }

    if (!element.matches('p, span')) return;

    if (isInsideChat(element) ||
        element.closest(MEDIA_CARD_STAT_SELECTOR) ||
        isInsideDirectCountContext(element)) {
      setCountAttribute(element, false);
      return;
    }

    const text = (element.textContent || '').trim();

    if (isBrowseRoute() && GENERIC_VIEWER_RE.test(text)) {
      const shouldHide = settings.hideBrowsePageViewerAndFollowerCounts;
      const handledAsHeader = setBrowseHeaderCountsVisibility(element, shouldHide);
      setCountAttribute(element, shouldHide && !handledAsHeader);
      return;
    }

    const match = text.match(GENERIC_COUNT_RE);
    setCountAttribute(element, Boolean(match && settings.hideOtherViewCounts));
  }

  function inspectCountSubtree(root) {
    if (!hasDynamicCountHidingEnabled() || !root) return;

    if (root.nodeType === Node.TEXT_NODE) {
      inspectCountElement(root.parentElement);
      return;
    }

    if (!(root instanceof Element)) return;
    if (isInsideChat(root)) return;

    if (root.matches(COUNT_TEXT_SELECTOR)) {
      inspectCountElement(root);
    }

    root.querySelectorAll(COUNT_TEXT_SELECTOR).forEach(inspectCountElement);
  }

  function clearCountTextHiding() {
    document.querySelectorAll(`[${COUNT_ATTRIBUTE}]`).forEach((element) => {
      element.removeAttribute(COUNT_ATTRIBUTE);
    });
  }

  function applyCountSettings({ rescan = false } = {}) {
    const root = document.documentElement;
    if (!root) return;

    root.classList.toggle(ROOT_CURRENT_STREAM_CLASS, settings.hideCurrentStreamViewerCount);
    root.classList.toggle(ROOT_LEFT_NAV_CLASS, settings.hideLeftNavViewerCount);
    root.classList.toggle('stc-hide-recap-view-counts', settings.hideVideoViewCounts);

    if (!hasDynamicCountHidingEnabled()) {
      clearCountTextHiding();
      clearBrowseHeaderHiding();
      return;
    }

    if (rescan) {
      inspectCountSubtree(root);
    }
  }

  // Twitch places the heading and its carousel in adjacent wrappers. Match
  // both before marking their parent, which excludes the directory grid.
  function syncRecentRecaps() {
    let shelf = null;
    if (isBrowseRoute()) {
      for (const heading of document.querySelectorAll(':is(main, [role="main"]) h2')) {
        if (heading.textContent.trim() !== 'Recent Recaps') continue;
        const wrapper = heading.parentElement;
        if (!wrapper?.nextElementSibling?.matches('.preview-card-carousel')) continue;
        if (wrapper.parentElement.children.length !== 2) continue;
        shelf = wrapper.parentElement;
        break;
      }
    }

    if (shelf === recapShelf) return;
    const previousShelf = recapShelf;
    previousShelf?.removeAttribute(RECAP_SHELF_ATTRIBUTE);
    recapShelf = shelf;
    recapShelf?.setAttribute(RECAP_SHELF_ATTRIBUTE, 'true');
    // Reclassify the accessible count when Twitch mounts or reuses a shelf.
    if (previousShelf?.isConnected) inspectCountSubtree(previousShelf);
    if (recapShelf) inspectCountSubtree(recapShelf);
  }

  function scheduleRecentRecapsSync() {
    if (recapSyncScheduled) return;
    recapSyncScheduled = true;
    requestAnimationFrame(() => {
      recapSyncScheduled = false;
      syncRecentRecaps();
    });
  }

  function applyRecentRecapsSetting() {
    document.documentElement.classList.toggle('stc-hide-recent-recaps', settings.hideRecentRecaps);
  }

  // Navigation visibility and channel layout.
  function applyLeftNavigationSettings() {
    const root = document.documentElement;
    if (!root) return;

    root.classList.toggle(ROOT_STORIES_CLASS, settings.hideStories);
    root.classList.toggle(ROOT_LIVE_CHANNELS_CLASS, settings.hideLiveChannels);
    root.classList.toggle(
      ROOT_RECOMMENDED_CATEGORIES_CLASS,
      settings.hideRecommendedCategories
    );
    root.classList.toggle(
      ROOT_VIEWERS_ALSO_WATCH_CLASS,
      settings.hideViewersAlsoWatch
    );
    root.classList.toggle(ROOT_SAVE_STREAK_CLASS, settings.hideSaveYourStreak);
  }

  // Locate the flex row containing Twitch's navigation and main content.
  // The row may also contain a chat panel, which must retain its native
  // relationship to the content rather than being reversed with navigation.
  function findSidebarLayoutHost() {
    const sidebar = document.querySelector('#side-nav');
    const main = document.querySelector('main') || document.querySelector('[role="main"]');
    if (!sidebar || !main) return null;

    let ancestor = sidebar.parentElement;
    while (ancestor && ancestor !== document.documentElement) {
      if (ancestor.contains(main)) {
        const children = [...ancestor.children];
        const sidebarBranch = children.find((child) => child.contains(sidebar));
        const mainBranch = children.find((child) => child.contains(main));
        const style = getComputedStyle(ancestor);
        if (sidebarBranch && mainBranch && sidebarBranch !== mainBranch &&
            style.display === 'flex' && style.flexDirection === 'row') {
          return { host: ancestor, branch: sidebarBranch, content: mainBranch };
        }
      }
      ancestor = ancestor.parentElement;
    }
    return null;
  }

  // The offline channel Home tab and the player/chat view use different
  // Twitch layouts, even at the same URL. The Home tab keeps its chat branch
  // after the channel content but outside the visible viewport. Moving the
  // navigation behind that branch would expose chat and push navigation away.
  // After excluding non-channel routes, identify this layout by its visible
  // navigation labels rather than a channel name or panel coordinates.
  function isOfflineChannelHome(main) {
    if (!main || isHomepageRoute()) return false;
    const section = location.pathname.split('/').filter(Boolean)[0]?.toLowerCase();
    if (!section || RESERVED_PATHS.has(section)) return false;

    let home = false;
    let chat = false;
    let anotherChannelTab = false;
    for (const item of main.querySelectorAll('a[href], button, [role="tab"]')) {
      const label = (item.textContent || '').trim();
      if (label !== 'Home' && label !== 'Chat' && label !== 'About' &&
          label !== 'Videos' && label !== 'Schedule') continue;
      // An inactive channel view can leave its tab markup in the DOM.
      if (!item.getClientRects().length || getComputedStyle(item).visibility === 'hidden') continue;
      if (label === 'Home') home = true;
      else if (label === 'Chat') chat = true;
      else anotherChannelTab = true;
      if (home && chat && anotherChannelTab) return true;
    }
    return false;
  }

  function isChannelProfileRoute() {
    const match = location.pathname.match(/^\/([a-z0-9_]+)(?:\/(?:about|clips|videos|schedule))?\/?$/i);
    return Boolean(match && !RESERVED_PATHS.has(match[1].toLowerCase()));
  }

  // The channel tabs share an offline profile and banner. A visible live
  // layout takes precedence if Twitch still has the offline profile mounted.
  function offlineChannelRoot() {
    if (!isChannelProfileRoute()) return null;
    const liveViews = document.querySelectorAll(
      '#live-channel-stream-information, .channel-root--live'
    );
    if ([...liveViews].some((view) => view.getClientRects().length > 0 &&
        getComputedStyle(view).visibility !== 'hidden')) return null;
    const root = document.getElementById('offline-channel-main-content');
    if (!root || !root.isConnected || !root.getClientRects().length) return null;
    return root;
  }

  function findOfflineBanner(root) {
    // The channel header is the critical boundary: do not hide the profile,
    // channel actions, navigation tabs, clips or any other Home page content.
    const header = root.querySelector('[data-target="channel-header-right"]') ||
      root.querySelector('[data-a-target="channel-header-right"]') ||
      root.querySelector('a[href$="/about"]') || root;
    const headerBox = header.getBoundingClientRect();
    const mediaSelectors = [
      '.persistent-player',
      '[data-test-selector="channel-trailer-player"]',
      '[data-a-target="channel-trailer-player"]',
      '.channel-root__player',
      '.video-player',
      'video'
    ].join(', ');

    // Some offline channels have only a static graphic instead of a trailer.
    // These explicit banner selectors are a safe fallback; generic images
    // could be channel badges, avatars, or clips and must never be matched.
    const staticBannerSelectors = [
      '[data-a-target="offline-channel-banner"]',
      '[data-test-selector="offline-channel-banner"]',
      '.offline-channel-banner',
      '.channel-page__banner'
    ].join(', ');
    const validHeroMedia = (element) => {
      if (!(element instanceof HTMLElement) || header.contains(element)) return false;
      const rect = element.getBoundingClientRect();
      if (!rect.width || rect.height < 90 || rect.width < 200) return false;
      // A preview belongs above the offline profile, not in a video shelf.
      return rect.top < headerBox.top - 20 && rect.bottom <= headerBox.top + 100;
    };
    const media = [...document.querySelectorAll(mediaSelectors)].find(validHeroMedia) ||
      [...document.querySelectorAll(staticBannerSelectors)].find(validHeroMedia);
    if (!media) return null;

    // Walk to the outermost separate banner branch. This also includes the
    // decorative background rather than just hiding the video element.
    let candidate = media;
    for (let parent = media.parentElement; parent && parent !== document.body;
         parent = parent.parentElement) {
      if (parent === root || parent.contains(header) || parent.contains(root)) break;
      const box = parent.getBoundingClientRect();
      if (box.width < 200 || box.height < 90) break;
      candidate = parent;
    }
    if (candidate.contains(header) || candidate.contains(root)) return null;
    return candidate;
  }

  function pauseHiddenOfflinePreview() {
    if (!settings.hideOfflineChannelBanner || !offlineChannelRoot()) return;
    // Twitch can mount the Home carousel or channel trailer outside the banner.
    document.querySelectorAll(OFFLINE_PREVIEW_SELECTOR).forEach((video) => {
      if (!video.paused) {
        try { video.pause(); } catch { /* The preview may become unavailable during navigation. */ }
      }
    });
  }

  function clearOfflineBanner() {
    if (hiddenOfflineBanner) {
      hiddenOfflineBanner.removeAttribute(OFFLINE_BANNER_ATTRIBUTE);
      hiddenOfflineBanner = null;
    }
    // Twitch may replace the hidden branch before navigation completes.
    document.querySelectorAll(`[${OFFLINE_BANNER_ATTRIBUTE}]`).forEach((element) => {
      element.removeAttribute(OFFLINE_BANNER_ATTRIBUTE);
    });
  }

  const offlineModeObserver = new MutationObserver(scheduleOfflineBannerSync);
  let observedChannelLayout = null;

  function observeOfflineChannelMode(layout) {
    if (observedChannelLayout === layout) return;
    offlineModeObserver.disconnect();
    observedChannelLayout = layout;
    // The shell can become live before Twitch changes its children.
    if (layout) offlineModeObserver.observe(layout, { attributes: true, attributeFilter: ['class'] });
  }

  function syncOfflineBanner() {
    const enabled = settings.hideOfflineChannelBanner && isChannelProfileRoute();
    const root = enabled ? offlineChannelRoot() : null;
    observeOfflineChannelMode(enabled
      ? root?.closest('.channel-root') || document.querySelector(':is(main, [role="main"]) .channel-root')
      : null);
    document.documentElement?.classList.toggle('stc-hide-offline-preview', Boolean(root));
    if (!root) {
      if (hiddenOfflineBanner || document.querySelector(`[${OFFLINE_BANNER_ATTRIBUTE}]`)) {
        clearOfflineBanner();
      }
      return;
    }

    // The named offline hero shares a parent with the profile. Prefer it
    // even if Twitch mounts the separate carousel earlier in the document.
    const info = root.closest('.channel-root__info--offline');
    const nativeBanner = info?.parentElement.querySelector(':scope > .channel-root__player--offline');
    if (nativeBanner && nativeBanner === hiddenOfflineBanner) {
      pauseHiddenOfflinePreview();
      return;
    }
    if (!nativeBanner && hiddenOfflineBanner?.isConnected && !hiddenOfflineBanner.contains(root)) {
      // A single-page transition may recycle the same banner container.
      // If it no longer has a recognised preview or offline banner marker,
      // restore it rather than retaining an obsolete hide state.
      const evidence = [
        '.persistent-player', '.channel-root__player', '.video-player',
        'video', '[data-test-selector="channel-trailer-player"]',
        '[data-a-target="channel-trailer-player"]',
        '[data-a-target="offline-channel-banner"]',
        '[data-test-selector="offline-channel-banner"]',
        '.offline-channel-banner', '.channel-page__banner'
      ].join(', ');
      if (hiddenOfflineBanner.matches(evidence) ||
          hiddenOfflineBanner.querySelector(evidence)) {
        pauseHiddenOfflinePreview();
        return;
      }
    }
    if (hiddenOfflineBanner) clearOfflineBanner();
    const banner = nativeBanner || findOfflineBanner(root);
    if (banner) {
      banner.setAttribute(OFFLINE_BANNER_ATTRIBUTE, 'true');
      hiddenOfflineBanner = banner;
    }
    pauseHiddenOfflinePreview();
  }

  function scheduleOfflineBannerSync() {
    if (offlineBannerSyncScheduled) return;
    offlineBannerSyncScheduled = true;
    requestAnimationFrame(() => {
      offlineBannerSyncScheduled = false;
      syncOfflineBanner();
    });
  }

  // Pause a restarted preview only while the recognised offline root
  // remains present and no visible live-channel marker has appeared.
  document.addEventListener('play', (event) => {
    if (event.target instanceof HTMLVideoElement &&
        event.target.matches(OFFLINE_PREVIEW_SELECTOR)) pauseHiddenOfflinePreview();
  }, true);

  // Select a genuine Twitch chat panel, not a link to Chat or a message in
  // the page. Twitch has used several stable identifiers for this panel.
  const CHAT_PANEL_SELECTOR = [
    '#right-column',
    '.right-column',
    '[data-a-target="right-column"]',
    '[data-test-selector="chat-room-component-layout"]',
    '[data-a-target="chat-room-component-layout"]',
    '[data-test-selector="chat-room-component"]',
    '[data-a-target="chat-room-component"]',
    '#chat-room'
  ].join(', ');
  const VIDEO_PANEL_SELECTOR = [
    'video', '[data-a-player-type]', '[data-a-target="video-player"]',
    '[data-test-selector="video-player"]', '.video-player'
  ].join(', ');

  function findChatLayout(layout) {
    if (!layout) return null;
    const panel = [...layout.host.querySelectorAll(CHAT_PANEL_SELECTOR)]
      .find((candidate) => !layout.branch.contains(candidate) && candidate.getClientRects().length);
    if (!panel) return null;

    // The chat column is sometimes a sibling of Twitch's main content.
    const outerChatBranch = [...layout.host.children]
      .find((child) => child.contains(panel));
    if (outerChatBranch && outerChatBranch !== layout.content &&
        outerChatBranch !== layout.branch) {
      return { host: layout.host, branch: outerChatBranch, root: panel, outer: true };
    }

    // On some player views, Twitch nests video and chat in the main branch.
    // Restrict reordering to their nearest row with distinct direct children.
    const player = layout.content.querySelector(VIDEO_PANEL_SELECTOR);
    if (!player || !layout.content.contains(panel)) return null;
    let parent = panel.parentElement;
    while (parent && layout.content.contains(parent)) {
      const children = [...parent.children];
      const chatBranch = children.find((child) => child.contains(panel));
      const videoBranch = children.find((child) => child.contains(player));
      const style = getComputedStyle(parent);
      if (chatBranch && videoBranch && chatBranch !== videoBranch &&
          style.display === 'flex' && style.flexDirection === 'row') {
        return { host: parent, branch: chatBranch, root: panel, outer: false };
      }
      parent = parent.parentElement;
    }
    return null;
  }

  // Twitch sometimes fixes its chat column to the viewport, rather than
  // placing it in a flex row. Flex order cannot move a fixed-position column:
  // it leaves chat overlapping navigation or hidden behind the video. In that
  // layout only, move the genuine column into its left-hand slot and displace
  // the video/content branch by the same measured width.
  function findFixedChatColumn(layout) {
    if (!layout) return null;
    return [...layout.host.querySelectorAll(
      '#right-column, .right-column, .channel-root__right-column, ' +
      '[data-test-selector="channel-layout-right-column"]'
    )].find((candidate) =>
      !layout.branch.contains(candidate) &&
      candidate.getClientRects().length > 0 &&
      getComputedStyle(candidate).position === 'fixed'
    ) || null;
  }

  // In Twitch's beside-player layout the expanded chat column is absolute,
  // and its wrapper can be zero pixels wide. It is translated into the right
  // edge of the player by Twitch itself. Flex ordering that wrapper does not
  // reserve a chat-sized slot, and can put chat over the navigation instead.
  function findAbsoluteChatColumn(layout) {
    if (!layout) return null;
    return [...layout.host.querySelectorAll('.channel-root__right-column')]
      .find((candidate) =>
        !layout.branch.contains(candidate) &&
        candidate.getClientRects().length > 0 &&
        getComputedStyle(candidate).position === 'absolute' &&
        candidate.getBoundingClientRect().width >= 150
      ) || null;
  }

  function findVideoOnlyBranch(layout, chatColumn) {
    const player = layout.content.querySelector(VIDEO_PANEL_SELECTOR);
    if (!player || chatColumn.contains(player)) return null;
    const main = player.closest('main, [role="main"]');
    if (!main) return null;
    // Move the largest video-side branch that does not contain the chat.
    // Never transform an ancestor of fixed chat: transforms create a new
    // containing block and would shift the column away from its viewport slot.
    let branch = player;
    while (branch.parentElement && main.contains(branch.parentElement) &&
           !branch.parentElement.contains(chatColumn)) {
      branch = branch.parentElement;
    }
    return branch;
  }

  function dockAbsoluteChatLeft(layout) {
    const column = findAbsoluteChatColumn(layout);
    if (!column) return false;
    // A framework can clone a previously marked element while replacing its
    // subtree. Clear copied docking styles before measuring the native layout.
    column.removeAttribute('data-purplify-absolute-chat-left');
    column.style.removeProperty('--purplify-chat-shift-x');
    const videoBranch = findVideoOnlyBranch(layout, column);
    if (!videoBranch || videoBranch.contains(column)) return false;

    const width = Math.round(column.getBoundingClientRect().width);
    if (width < 150 || width > 650) return false;
    const nav = layout.branch.getBoundingClientRect();
    const host = layout.host.getBoundingClientRect();
    const targetLeft = settings.sidebarPosition === 'right'
      ? Math.max(0, Math.round(host.left))
      : Math.max(0, Math.round(nav.right));

    // Preserve Twitch's native transform (used by chat expansion/collapse).
    // CSS 'translate' is independent of 'transform', so this extra offset
    // places the column beside navigation without changing its animation.
    const currentLeft = Math.round(column.getBoundingClientRect().left);
    const shift = targetLeft - currentLeft;
    column.style.setProperty('--purplify-chat-shift-x', `${shift}px`);
    videoBranch.style.setProperty('--purplify-chat-dock-width', `${width}px`);
    column.setAttribute('data-purplify-absolute-chat-left', 'true');
    videoBranch.setAttribute('data-purplify-video-shifted-chat-left', 'true');
    absoluteChatDock = column;
    absoluteChatVideo = videoBranch;
    chatLayoutRoot = column;
    chatLayoutBranch = column;
    chatLayoutHost = layout.host;
    return true;
  }

  function dockFixedChatLeft(layout) {
    const column = findFixedChatColumn(layout);
    if (!column) return false;
    const videoBranch = findVideoOnlyBranch(layout, column);
    if (!videoBranch || videoBranch.contains(column)) return false;

    const width = Math.round(column.getBoundingClientRect().width);
    if (width < 150 || width > 650) return false;
    const nav = layout.branch.getBoundingClientRect();
    const host = layout.host.getBoundingClientRect();
    const left = settings.sidebarPosition === 'right'
      ? Math.max(0, Math.round(host.left))
      : Math.max(0, Math.round(nav.right));

    column.style.setProperty('--purplify-chat-dock-left', `${left}px`);
    videoBranch.style.setProperty('--purplify-chat-dock-width', `${width}px`);
    column.setAttribute('data-purplify-fixed-chat-left', 'true');
    videoBranch.setAttribute('data-purplify-video-shifted-chat-left', 'true');
    fixedChatDock = column;
    fixedChatVideo = videoBranch;
    chatLayoutRoot = column;
    chatLayoutBranch = column;
    chatLayoutHost = layout.host;
    return true;
  }

  // The persistent player and Twitch's native layout can disagree about their
  // 16:9 height after moving chat left. If the native flow still reserves the
  // old height, put the measured difference in real layout space, rather than
  // translating the details or forcing the stream to an incorrect height.
  // Keeping the previous correction in the calculation prevents accumulation
  // when Twitch rerenders, scrolls, or changes the player size.
  function scheduleLeftChatPlayerGeometrySync() {
    if (playerGeometrySyncScheduled) return;
    playerGeometrySyncScheduled = true;
    requestAnimationFrame(() => {
      playerGeometrySyncScheduled = false;
      const branch = absoluteChatVideo || fixedChatVideo;
      if (settings.chatPosition !== 'left' || !branch?.isConnected ||
          !branch.hasAttribute('data-purplify-video-shifted-chat-left')) return;

      const player = branch.querySelector('.persistent-player');
      const info = branch.querySelector('.channel-root__info--with-chat');
      if (!player || !info || !player.getClientRects().length || !info.getClientRects().length) return;

      if (shiftedChannelInfo && shiftedChannelInfo !== info) {
        shiftedChannelInfo.removeAttribute('data-purplify-channel-info-offset');
        shiftedChannelInfo.style.removeProperty('--purplify-channel-info-offset');
      }
      shiftedChannelInfo = info;
      const previous = Number.parseFloat(info.style.getPropertyValue('--purplify-channel-info-offset')) || 0;
      const remaining = player.getBoundingClientRect().bottom - info.getBoundingClientRect().top;
      // If Twitch's own placeholder has caught up, remove our correction.
      // Small fractional differences come from aspect-ratio rounding.
      const needed = Math.max(0, Math.round((previous + remaining) * 10) / 10);
      if (Math.abs(needed - previous) < 1) return;
      if (needed < 1) {
        info.removeAttribute('data-purplify-channel-info-offset');
        info.style.removeProperty('--purplify-channel-info-offset');
      } else {
        info.style.setProperty('--purplify-channel-info-offset', `${needed}px`);
        info.setAttribute('data-purplify-channel-info-offset', 'true');
      }
    });
  }

  function clearChatPosition() {
    // Restores unmodified channel information when switching to Chat Right,
    // leaving a live channel, or visiting the offline Home tab.
    shiftedChannelInfo?.removeAttribute('data-purplify-channel-info-offset');
    shiftedChannelInfo?.style.removeProperty('--purplify-channel-info-offset');
    shiftedChannelInfo = null;
    fixedChatDock?.removeAttribute('data-purplify-fixed-chat-left');
    fixedChatDock?.style.removeProperty('--purplify-chat-dock-left');
    fixedChatVideo?.removeAttribute('data-purplify-video-shifted-chat-left');
    fixedChatVideo?.style.removeProperty('--purplify-chat-dock-width');
    fixedChatDock = null;
    fixedChatVideo = null;
    absoluteChatDock?.removeAttribute('data-purplify-absolute-chat-left');
    absoluteChatDock?.style.removeProperty('--purplify-chat-shift-x');
    absoluteChatVideo?.removeAttribute('data-purplify-video-shifted-chat-left');
    absoluteChatVideo?.style.removeProperty('--purplify-chat-dock-width');
    absoluteChatDock = null;
    absoluteChatVideo = null;
    chatLayoutBranch?.removeAttribute('data-purplify-chat-branch-left');
    chatSidebarBranch?.removeAttribute('data-purplify-sidebar-before-chat');
    chatLayoutBranch = null;
    chatLayoutHost = null;
    chatLayoutRoot = null;
    chatSidebarBranch = null;
    chatLayoutOfflineHome = null;
  }

  function applyChatPosition(layout = findSidebarLayoutHost()) {
    clearChatPosition();
    if (settings.chatPosition !== 'left' || !layout) return;

    // Offline Home has no visible player/chat pair. Preserve Twitch's native
    // off-screen chat and the established offline navigation arrangement.
    const offlineHome = isOfflineChannelHome(layout.content);
    chatLayoutOfflineHome = offlineHome;
    if (offlineHome) return;

    if (dockAbsoluteChatLeft(layout) || dockFixedChatLeft(layout)) {
      scheduleLeftChatPlayerGeometrySync();
      return;
    }

    const chat = findChatLayout(layout);
    if (!chat) return;
    chat.branch.setAttribute('data-purplify-chat-branch-left', 'true');
    chatLayoutBranch = chat.branch;
    chatLayoutHost = chat.host;
    chatLayoutRoot = chat.root;

    if (chat.outer && settings.sidebarPosition === 'left') {
      layout.branch.setAttribute('data-purplify-sidebar-before-chat', 'true');
      chatSidebarBranch = layout.branch;
    }
  }

  function applyLayoutPositions() {
    applySidebarPosition();
    applyChatPosition();
  }

  // Undo only our own layout markers. No Twitch node is detached or moved.
  function clearSidebarPosition() {
    sidebarLayoutBranch?.removeAttribute('data-purplify-sidebar-branch-right');
    sidebarLayoutContent?.removeAttribute('data-purplify-sidebar-content-first');
    sidebarTrailingBranches.forEach((branch) => {
      branch.removeAttribute('data-purplify-sidebar-home-trailing');
    });
    sidebarTrailingBranches = [];
    sidebarLayoutHost = null;
    sidebarLayoutBranch = null;
    sidebarLayoutContent = null;
    sidebarLayoutChildCount = null;
    sidebarLayoutRoute = null;
    sidebarLayoutViewportWidth = null;
    sidebarLayoutMode = null;
  }

  function applySidebarPosition() {
    clearSidebarPosition();
    if (settings.sidebarPosition !== 'right') return;

    const layout = findSidebarLayoutHost();
    if (!layout) return;

    // On an offline Home tab, the desired flex order is:
    // channel Home | navigation | Twitch's existing off-screen branches.
    // In the player/chat view it is: content | chat | navigation.
    const offlineHome = isOfflineChannelHome(layout.content);
    if (offlineHome) {
      layout.content.setAttribute('data-purplify-sidebar-content-first', 'true');
      sidebarTrailingBranches = [...layout.host.children].filter(
        (child) => child !== layout.content && child !== layout.branch
      );
      sidebarTrailingBranches.forEach((child) => {
        child.setAttribute('data-purplify-sidebar-home-trailing', 'true');
      });
    }
    layout.branch.setAttribute('data-purplify-sidebar-branch-right', 'true');

    sidebarLayoutHost = layout.host;
    sidebarLayoutBranch = layout.branch;
    sidebarLayoutContent = layout.content;
    sidebarLayoutChildCount = layout.host.children.length;
    sidebarLayoutRoute = location.pathname;
    sidebarLayoutViewportWidth = document.documentElement.clientWidth || window.innerWidth;
    sidebarLayoutMode = offlineHome ? 'offline-home' : 'player';
  }

  let sidebarSyncScheduled = false;
  function scheduleSidebarPositionSync() {
    if (sidebarSyncScheduled) return;
    sidebarSyncScheduled = true;
    requestAnimationFrame(() => {
      sidebarSyncScheduled = false;
      if (settings.sidebarPosition !== 'right' && settings.chatPosition !== 'left') return;

      const sidebar = document.querySelector('#side-nav');
      const viewportWidth = document.documentElement.clientWidth || window.innerWidth;
      // When navigation is left, sidebarLayoutContent is deliberately unset.
      // Read the actual layout to detect Home <-> player changes at one URL.
      const currentLayout = findSidebarLayoutHost();
      const mode = currentLayout && isOfflineChannelHome(currentLayout.content)
        ? 'offline-home' : 'player';
      const sidebarNeedsUpdate = settings.sidebarPosition === 'right' &&
        (sidebarLayoutRoute !== location.pathname ||
          sidebarLayoutViewportWidth !== viewportWidth ||
          sidebarLayoutHost?.children.length !== sidebarLayoutChildCount ||
          !sidebarLayoutHost?.isConnected ||
          !sidebarLayoutBranch?.isConnected ||
          !sidebarLayoutContent?.isConnected ||
          !sidebarLayoutHost.contains(sidebarLayoutBranch) ||
          !sidebarLayoutHost.contains(sidebarLayoutContent) ||
          !sidebarLayoutBranch.contains(sidebar) ||
          !sidebarLayoutBranch.hasAttribute('data-purplify-sidebar-branch-right') ||
          sidebarLayoutMode !== mode ||
          (mode === 'offline-home' && (
            !sidebarLayoutContent.hasAttribute('data-purplify-sidebar-content-first') ||
            sidebarTrailingBranches.some((child) => !child.isConnected ||
              !child.hasAttribute('data-purplify-sidebar-home-trailing'))
          )));
      const fixedColumn = settings.chatPosition === 'left' && mode !== 'offline-home'
        ? findFixedChatColumn(currentLayout) : null;
      const absoluteColumn = settings.chatPosition === 'left' && mode !== 'offline-home'
        ? findAbsoluteChatColumn(currentLayout) : null;
      const chatNeedsUpdate = settings.chatPosition === 'left' && (
        chatLayoutOfflineHome !== (mode === 'offline-home') ||
        (absoluteColumn && (
          absoluteChatDock !== absoluteColumn ||
          !absoluteChatVideo?.isConnected ||
          !absoluteColumn.hasAttribute('data-purplify-absolute-chat-left') ||
          Math.abs(absoluteColumn.getBoundingClientRect().left -
            (settings.sidebarPosition === 'right'
              ? Math.max(0, currentLayout.host.getBoundingClientRect().left)
              : Math.max(0, currentLayout.branch.getBoundingClientRect().right))) > 2 ||
          Number.parseInt(absoluteChatVideo?.style.getPropertyValue('--purplify-chat-dock-width'), 10) !==
            Math.round(absoluteColumn.getBoundingClientRect().width)
        )) ||
        (fixedColumn && (
          fixedChatDock !== fixedColumn ||
          !fixedChatVideo?.isConnected ||
          !fixedColumn.hasAttribute('data-purplify-fixed-chat-left') ||
          Number.parseInt(fixedColumn.style.getPropertyValue('--purplify-chat-dock-left'), 10) !==
            Math.round(settings.sidebarPosition === 'right'
              ? Math.max(0, currentLayout.host.getBoundingClientRect().left)
              : Math.max(0, currentLayout.branch.getBoundingClientRect().right)) ||
          Number.parseInt(fixedChatVideo?.style.getPropertyValue('--purplify-chat-dock-width'), 10) !==
            Math.round(fixedColumn.getBoundingClientRect().width)
        )) ||
        (mode !== 'offline-home' &&
         Boolean(currentLayout?.host.querySelector(CHAT_PANEL_SELECTOR)) && (
          !chatLayoutBranch?.isConnected ||
          !chatLayoutHost?.isConnected ||
          !chatLayoutRoot?.isConnected ||
          (!chatLayoutBranch.hasAttribute('data-purplify-chat-branch-left') &&
           !chatLayoutBranch.hasAttribute('data-purplify-fixed-chat-left') &&
           !chatLayoutBranch.hasAttribute('data-purplify-absolute-chat-left')) ||
          (!fixedColumn && !absoluteColumn && settings.sidebarPosition === 'left' &&
           chatLayoutHost === currentLayout?.host &&
            (!chatSidebarBranch?.isConnected ||
             !chatSidebarBranch.hasAttribute('data-purplify-sidebar-before-chat')))
        ))
      );
      if (sidebarNeedsUpdate || chatNeedsUpdate) {
        applyLayoutPositions();
      }
    });
  }

  window.addEventListener('resize', scheduleSidebarPositionSync, { passive: true });
  window.addEventListener('resize', scheduleLeftChatPlayerGeometrySync, { passive: true });

  // Top navigation promotions.
  function normaliseText(value) {
    return String(value || '').replace(/\s+/g, ' ').trim();
  }

  function isAdFreePromo(element) {
    if (!(element instanceof Element) || !element.matches(TOP_NAV_PROMO_SELECTOR)) return false;
    return TOP_NAV_PROMO_RE.test(normaliseText(element.textContent));
  }

  function inspectTopNavPromoSubtree(root) {
    if (!settings.hideTopNavAdFree || !root) return;

    if (root.nodeType === Node.TEXT_NODE) {
      const candidate = root.parentElement?.closest(TOP_NAV_PROMO_SELECTOR);
      if (isAdFreePromo(candidate)) {
        candidate.setAttribute(TOP_NAV_PROMO_ATTRIBUTE, 'true');
      } else {
        candidate?.removeAttribute(TOP_NAV_PROMO_ATTRIBUTE);
      }
      return;
    }

    if (!(root instanceof Element)) return;

    const candidates = new Set();
    const closest = root.closest(TOP_NAV_PROMO_SELECTOR);
    if (closest) candidates.add(closest);
    if (root.matches(TOP_NAV_PROMO_SELECTOR)) candidates.add(root);
    root.querySelectorAll(TOP_NAV_PROMO_SELECTOR).forEach((candidate) => candidates.add(candidate));

    candidates.forEach((candidate) => {
      if (isAdFreePromo(candidate)) {
        candidate.setAttribute(TOP_NAV_PROMO_ATTRIBUTE, 'true');
      } else {
        candidate.removeAttribute(TOP_NAV_PROMO_ATTRIBUTE);
      }
    });
  }

  function clearTopNavPromoHiding() {
    document.querySelectorAll(`[${TOP_NAV_PROMO_ATTRIBUTE}]`).forEach((element) => {
      element.removeAttribute(TOP_NAV_PROMO_ATTRIBUTE);
    });
  }

  function applyTopNavigationSettings({ rescan = false } = {}) {
    if (!settings.hideTopNavAdFree) {
      clearTopNavPromoHiding();
      return;
    }

    if (rescan) inspectTopNavPromoSubtree(document.documentElement);
  }

  // Hidden streamer handling: sidebar rows and recognised preview cards.
  function findChannelAnchor(node) {
    if (!(node instanceof Element)) return null;
    if (node.matches('a[href]')) return node;
    return node.closest('a[href]') || node.querySelector('a[href]');
  }

  function canonicalSidebarCard(node) {
    if (!(node instanceof Element)) return null;
    if (node.matches(CARD_SELECTOR)) return node;
    return node.closest(CARD_SELECTOR) || node.querySelector(CARD_SELECTOR) || node;
  }

  function streamerHideTarget(card, anchor) {
    if (anchor && (anchor === card || anchor.contains(card))) {
      return anchor;
    }
    return card;
  }

  function inspectSidebarEntry(entry) {
    if (!(entry instanceof Element)) return;

    const card = canonicalSidebarCard(entry);
    if (!card) return;

    const anchor = findChannelAnchor(card) || findChannelAnchor(entry);
    if (!anchor) return;

    const target = streamerHideTarget(card, anchor);
    const username = usernameFromPath(twitchUrlFromHref(anchor.getAttribute('href'))?.pathname);
    const shouldHide = Boolean(username && hiddenStreamerSet.has(username));

    if (shouldHide) {
      target.setAttribute(STREAMER_ATTRIBUTE, 'true');
    } else {
      target.removeAttribute(STREAMER_ATTRIBUTE);
    }
  }

  function streamPreviewUsername(card) {
    const pathname = location.pathname;
    if (isChannelProfileRoute() && (CHANNEL_MEDIA_TAB_PATH.test(pathname) ||
        card.closest('[data-a-target="home-shelf-title-vods"]'))) return null;
    const categoryVideos = CATEGORY_VIDEOS_PATH.test(pathname);

    let linkSelector = STREAM_PREVIEW_LINK_SELECTOR;
    let pathPattern = null;
    // Portrait Clips and video search carry the broadcaster in the media URL.
    if (card.matches(PORTRAIT_CLIP_CARD_SELECTOR)) {
      if (!isBrowseRoute()) return null;
      linkSelector = 'a[href*="/clip/"]';
      pathPattern = PORTRAIT_CLIP_PATH;
    } else if (card.matches(SEARCH_VIDEO_CARD_SELECTOR)) {
      linkSelector = 'a[href*="/video/"]';
      pathPattern = SEARCH_VIDEO_PATH;
    }

    let username = null;
    for (const anchor of card.querySelectorAll(linkSelector)) {
      if (anchor.closest(STREAM_PREVIEW_CARD_SELECTOR) !== card) return null;
      const url = twitchUrlFromHref(anchor.getAttribute('href'));
      if (!url || (pathPattern && !pathPattern.test(url.pathname))) return null;

      // Category VOD thumbnails identify the video. Their channel links supply the broadcaster.
      if (categoryVideos && anchor.matches(STREAM_PREVIEW_IMAGE_LINK_SELECTOR) &&
          VOD_PREVIEW_PATH.test(url.pathname)) continue;

      const candidate = usernameFromPath(url.pathname);
      if (!candidate || !/^[a-z0-9_]{1,25}$/.test(candidate) ||
          (username && candidate !== username)) return null;
      username = candidate;
    }
    return username;
  }

  function syncStreamPreviewSlot(node) {
    const selector = CATEGORY_VIDEOS_PATH.test(location.pathname)
      ? `${STREAM_PREVIEW_SLOT_SELECTOR}, ${CATEGORY_VIDEO_SLOT_SELECTOR}`
      : STREAM_PREVIEW_SLOT_SELECTOR;
    const slot = node.closest(selector);
    if (!slot) return;

    // The tower lays out its direct children. Collapse a slot only if its
    // wrappers lead to one card without any sibling elements or text.
    let item = slot;
    while (!item.matches(`${STREAM_PREVIEW_CARD_SELECTOR}, ${PORTRAIT_CLIP_GRID_SELECTOR}, .tw-tower, section, [role="region"], [role="list"]`) &&
        item.childElementCount === 1 &&
        ![...item.childNodes].some((child) => child.nodeType === Node.TEXT_NODE && child.textContent.trim())) {
      item = item.firstElementChild;
    }
    if (item.matches(STREAM_PREVIEW_CARD_SELECTOR) && item.getAttribute(STREAMER_ATTRIBUTE) === 'true') {
      slot.setAttribute(STREAMER_SLOT_ATTRIBUTE, 'true');
    } else {
      slot.removeAttribute(STREAMER_SLOT_ATTRIBUTE);
    }
  }

  function inspectStreamPreviewCard(card) {
    if (!card) return;
    // Only hide an explicit single-stream card. An unrecognised wrapper may be
    // a shelf, even if it currently contains just one preview link.
    const username = streamPreviewUsername(card);
    if (username && hiddenStreamerSet.has(username)) {
      card.setAttribute(STREAMER_ATTRIBUTE, 'true');
    } else {
      card.removeAttribute(STREAMER_ATTRIBUTE);
    }
    syncStreamPreviewSlot(card);
  }

  function inspectHiddenStreamerSubtree(root) {
    if (hiddenStreamerSet.size === 0 || !root) return;
    if (root.nodeType === Node.TEXT_NODE) return;
    if (!(root instanceof Element)) return;

    const sidebarEntries = new Set();

    const closestSidebarEntry = root.closest(SIDEBAR_SIGNAL_SELECTOR);
    if (closestSidebarEntry) sidebarEntries.add(closestSidebarEntry);

    if (root.matches(SIDEBAR_SIGNAL_SELECTOR)) {
      sidebarEntries.add(root);
    }

    root.querySelectorAll(SIDEBAR_SIGNAL_SELECTOR).forEach((entry) => {
      sidebarEntries.add(entry);
    });

    if (root.matches('a[href]')) {
      const wrappedCard = root.querySelector(CARD_SELECTOR);
      if (wrappedCard) sidebarEntries.add(wrappedCard);
    }

    sidebarEntries.forEach(inspectSidebarEntry);

    const closestCard = root.closest(STREAM_PREVIEW_CARD_SELECTOR);
    if (closestCard && closestCard !== root) inspectStreamPreviewCard(closestCard);
    if (root.matches(STREAM_PREVIEW_CARD_SELECTOR)) inspectStreamPreviewCard(root);
    root.querySelectorAll(STREAM_PREVIEW_CARD_SELECTOR).forEach(inspectStreamPreviewCard);
    syncStreamPreviewSlot(root);
  }

  function clearStreamerHiding() {
    document.querySelectorAll(`[${STREAMER_ATTRIBUTE}]`).forEach((element) => {
      element.removeAttribute(STREAMER_ATTRIBUTE);
    });
    document.querySelectorAll(`[${STREAMER_SLOT_ATTRIBUTE}]`).forEach((slot) => {
      slot.removeAttribute(STREAMER_SLOT_ATTRIBUTE);
    });
  }

  function rescanHiddenStreamers() {
    clearStreamerHiding();
    if (hiddenStreamerSet.size === 0) return;

    document.querySelectorAll(SIDEBAR_SIGNAL_SELECTOR).forEach(inspectSidebarEntry);
    document.querySelectorAll(STREAM_PREVIEW_CARD_SELECTOR).forEach(inspectStreamPreviewCard);
  }

  function syncHiddenStreamerRoute() {
    if (hiddenStreamerPath === location.pathname) return;
    hiddenStreamerPath = location.pathname;
    if (hiddenStreamerSet.size) rescanHiddenStreamers();
  }

  function updateHiddenStreamerSet(value) {
    settings.hiddenStreamers = normaliseHiddenStreamers(value);
    hiddenStreamerSet = new Set(settings.hiddenStreamers);
    for (const [username, dismiss] of streamerUndoToasts) {
      if (!hiddenStreamerSet.has(username)) dismiss();
    }
  }

  function updateHiddenStreamerList(modify) {
    // Keep overlapping hide and Undo clicks in this tab from overwriting each other.
    const operation = pendingStreamerUpdate.then(async () => {
      const stored = await chrome.storage.local.get('hiddenStreamers');
      const next = modify(normaliseHiddenStreamers(stored.hiddenStreamers));
      if (!next) return false;
      await chrome.storage.local.set({ hiddenStreamers: next });
      updateHiddenStreamerSet(next);
      rescanHiddenStreamers();
      return true;
    });
    pendingStreamerUpdate = operation.catch(() => {});
    return operation;
  }

  function showStreamerUndoToast(username, trigger, fromKeyboard) {
    streamerUndoToasts.get(username)?.();

    const toast = document.createElement('div');
    toast.className = 'stc-toast stc-streamer-undo-toast';
    const message = document.createElement('span');
    message.setAttribute('role', 'status');
    const undo = document.createElement('button');
    undo.type = 'button';
    undo.textContent = 'Undo';
    undo.setAttribute('aria-label', `Undo hiding @${username}`);
    toast.append(message, undo);
    toastStack().append(toast);
    message.textContent = `Hidden @${username}`;

    const dismiss = () => {
      if (streamerUndoToasts.get(username) !== dismiss) return;
      clearTimeout(timeout);
      streamerUndoToasts.delete(username);
      removeToast(toast);
    };
    const timeout = setTimeout(dismiss, STREAMER_UNDO_TOAST_MS);
    streamerUndoToasts.set(username, dismiss);

    undo.addEventListener('click', async () => {
      const hadFocus = document.activeElement === undo;
      undo.disabled = true;
      try {
        await updateHiddenStreamerList(current =>
          current.includes(username) ? current.filter(name => name !== username) : null);
        dismiss();
        const card = trigger.closest(STREAM_PREVIEW_CARD_SELECTOR);
        if (hadFocus && document.activeElement === document.body &&
            trigger.getClientRects().length && card && streamPreviewUsername(card) === username) {
          trigger.focus({ preventScroll: true });
        }
      } catch (error) {
        undo.disabled = false;
        if (hadFocus && undo.isConnected && document.activeElement === document.body) undo.focus({ preventScroll: true });
        message.textContent = `Could not unhide @${username}. Try again.`;
        console.error('Purplify: failed to undo hiding streamer', error);
      }
    });
    if (fromKeyboard) undo.focus({ preventScroll: true });
  }

  function isOpenStreamMenu(menu, trigger) {
    return menu.isConnected && trigger.isConnected && !menu.contains(trigger) &&
      trigger.getAttribute('aria-expanded') !== 'false' && isVisibleMenuElement(menu);
  }

  function isVisibleMenuElement(element) {
    return element.getClientRects().length > 0 && getComputedStyle(element).visibility === 'visible';
  }

  function streamMenuLabel(item) {
    return (item.textContent || '').replace(/\s+/g, ' ').trim();
  }

  function nativeStreamMenuItems(root) {
    return [...root.querySelectorAll(STREAM_MENU_INTERACTIVE_SELECTOR)].filter((item) =>
      ['Not Interested', 'Report Channel'].includes(streamMenuLabel(item)) && isVisibleMenuElement(item));
  }

  // Prefer explicit ownership when Twitch provides it.
  function isOwnedStreamMenu(menu, trigger) {
    if (!menu.matches(STREAM_MENU_SELECTOR) || !isOpenStreamMenu(menu, trigger)) return false;

    const references = ['aria-controls', 'aria-owns'].flatMap((attribute) =>
      (trigger.getAttribute(attribute) || '').split(/\s+/));
    const labels = (menu.getAttribute('aria-labelledby') || '').split(/\s+/);
    return Boolean((menu.id && references.includes(menu.id)) ||
      (trigger.id && labels.includes(trigger.id)));
  }

  function isNearbyStreamPopover(menu, trigger) {
    if (!isOpenStreamMenu(menu, trigger) || menu.querySelector(STREAM_PREVIEW_CARD_SELECTOR)) return false;
    const rect = menu.getBoundingClientRect();
    const anchor = trigger.getBoundingClientRect();
    if (!anchor.width || !anchor.height || !rect.width || !rect.height || rect.width > 480 || rect.height > 420 ||
        Math.max(anchor.left - rect.right, rect.left - anchor.right) > 64 ||
        Math.max(anchor.top - rect.bottom, rect.top - anchor.bottom) > 64) return false;

    // Stop at page and list boundaries. A shared shelf or page is never a popup.
    let wrapper = menu;
    for (let depth = 0; wrapper && depth < 4; depth += 1, wrapper = wrapper.parentElement) {
      if (wrapper.contains(trigger) || wrapper.matches('main, [role="main"], section, article, nav, body, html, .tw-tower')) break;
      if (['absolute', 'fixed'].includes(getComputedStyle(wrapper).position)) return true;
    }
    return false;
  }

  function findTwitchCardDialog(context) {
    if (!context.trigger.matches(STREAM_CARD_OPTIONS_SELECTOR)) return null;

    // Twitch wraps this menu in a non-modal dialog with a positioned Popper.
    // Use that boundary, not the distance in DOM levels from the action rows.
    const matches = [];
    for (const panel of document.querySelectorAll(STREAM_CARD_DIALOG_POPOVER_SELECTOR)) {
      if (panel.getAttribute('data-popper-reference-hidden') === 'true' ||
          !isNearbyStreamPopover(panel, context.trigger)) continue;
      const items = nativeStreamMenuItems(panel).filter((item) => !context.visibleItems.has(item));
      const notInterested = items.filter((item) => streamMenuLabel(item) === 'Not Interested');
      const report = items.filter((item) => streamMenuLabel(item) === 'Report Channel');
      if (notInterested.length !== 1 || report.length !== 1) continue;

      let menu = notInterested[0].parentElement;
      while (menu && panel.contains(menu) && !menu.contains(report[0])) menu = menu.parentElement;
      if (menu && panel.contains(menu)) {
        matches.push({ menu, panel, nativeItems: [notInterested[0], report[0]] });
      }
    }
    return matches.length === 1 ? matches[0] : null;
  }

  function findNearbyStreamPopover(context) {
    // Some Twitch menus have no ARIA link or menu role. Only consider a compact
    // floating panel near the clicked card whose two actions just appeared.
    const items = nativeStreamMenuItems(document).filter((item) => !context.visibleItems.has(item));
    const matches = new Map();
    for (const first of items.filter((item) => streamMenuLabel(item) === 'Not Interested')) {
      let menu = first.parentElement;
      for (let depth = 0; menu && depth < 5; depth += 1, menu = menu.parentElement) {
        const second = items.find((item) => streamMenuLabel(item) === 'Report Channel' && menu.contains(item));
        if (!second) continue;
        if (!menu.matches('main, [role="main"], section, article, nav, body, html, .tw-tower') &&
            first.closest(STREAM_MENU_SELECTOR) === second.closest(STREAM_MENU_SELECTOR) &&
            isNearbyStreamPopover(menu, context.trigger)) matches.set(menu, [first, second]);
        break;
      }
    }
    if (matches.size !== 1) return null;
    const [[menu, nativeItems]] = matches;
    return { menu, nativeItems };
  }

  function isCurrentStreamMenu(context, menu) {
    if (!context.nativeItems) return isOwnedStreamMenu(menu, context.trigger);
    const panel = context.panel;
    if (panel && (!panel.matches(STREAM_CARD_DIALOG_POPOVER_SELECTOR) || !panel.contains(menu) ||
        panel.getAttribute('data-popper-reference-hidden') === 'true')) return false;
    return isNearbyStreamPopover(panel || menu, context.trigger) &&
      context.nativeItems.every((item, index) => menu.contains(item) && isVisibleMenuElement(item) &&
        streamMenuLabel(item) === (index === 0 ? 'Not Interested' : 'Report Channel'));
  }

  function clearStreamMenuContext() {
    pendingStreamMenuContext?.action?.remove();
    pendingStreamMenuContext?.divider?.remove();
    pendingStreamMenuContext = null;
  }

  async function addStreamerFromCardMenu(context, menu, fromKeyboard) {
    const { username, action, card, trigger } = context;
    if (pendingStreamMenuContext !== context || !isCurrentStreamMenu(context, menu) ||
        trigger.closest(STREAM_PREVIEW_CARD_SELECTOR) !== card ||
        streamPreviewUsername(card) !== username) {
      if (pendingStreamMenuContext === context) clearStreamMenuContext();
      return;
    }

    action.disabled = true;
    try {
      // Dismiss while the card still anchors the menu. The storage notification
      // can hide the card before the storage write promise returns.
      if (pendingStreamMenuContext === context) {
        if (isCurrentStreamMenu(context, menu)) {
          const panel = context.panel;
          action.dispatchEvent(new KeyboardEvent('keydown', {
            key: 'Escape', code: 'Escape', keyCode: 27, which: 27, bubbles: true, cancelable: true
          }));
          if (panel && isCurrentStreamMenu(context, menu)) {
            // Twitch supplies a keyboard-focusable dismissal control in this
            // dialog. Ask Twitch to close it before hiding its anchor.
            const closeControl = panel.querySelector('[aria-label="Close dialog"][tabindex="0"]');
            closeControl?.focus({ preventScroll: true });
            if (closeControl?.isConnected && isCurrentStreamMenu(context, menu)) closeControl.click();
          }
          // If the site leaves this verified panel mounted, suppress only the
          // popover we acted on. Do not remove its native nodes or page overlay.
          if (panel?.isConnected) {
            panel.setAttribute(DISMISSED_STREAM_POPOVER_ATTRIBUTE, 'true');
            dismissedStreamPopovers.set(trigger, panel);
          }
        }
        clearStreamMenuContext();
      }
      const added = await updateHiddenStreamerList(current =>
        current.includes(username) ? null : [username, ...current]);
      if (added && hiddenStreamerSet.has(username)) showStreamerUndoToast(username, trigger, fromKeyboard);
    } catch (error) {
      context.panel?.removeAttribute(DISMISSED_STREAM_POPOVER_ATTRIBUTE);
      dismissedStreamPopovers.delete(trigger);
      action.disabled = false;
      console.error('Purplify: failed to hide streamer from card menu', error);
    }
  }

  function injectHiddenStreamerMenuAction() {
    streamMenuScanScheduled = false;
    const context = pendingStreamMenuContext;
    if (!context || context.action) return;
    if (performance.now() > context.expiresAt || hiddenStreamerSet.has(context.username) ||
        context.trigger.closest(STREAM_PREVIEW_CARD_SELECTOR) !== context.card ||
        streamPreviewUsername(context.card) !== context.username) {
      clearStreamMenuContext();
      return;
    }

    const menus = [...document.querySelectorAll(STREAM_MENU_SELECTOR)].filter((menu) => {
      if (!isOwnedStreamMenu(menu, context.trigger)) return false;
      const labels = new Set(nativeStreamMenuItems(menu)
        .filter((item) => item.closest(STREAM_MENU_SELECTOR) === menu).map(streamMenuLabel));
      return labels.has('Not Interested') && labels.has('Report Channel');
    });
    if (menus.length > 1) return;
    const match = menus.length === 1 ? { menu: menus[0] } :
      findTwitchCardDialog(context) || findNearbyStreamPopover(context);
    if (!match) return;
    const { menu, panel, nativeItems } = match;
    context.panel = panel;
    context.nativeItems = nativeItems;

    const action = document.createElement('button');
    action.type = 'button';
    action.setAttribute('role', 'menuitem');
    action.setAttribute(STREAM_MENU_ACTION_ATTRIBUTE, 'true');
    const svgNamespace = 'http://www.w3.org/2000/svg';
    const icon = document.createElementNS(svgNamespace, 'svg');
    icon.setAttribute('class', 'stc-hidden-streamer-menu-icon');
    icon.setAttribute('aria-hidden', 'true');
    icon.setAttribute('viewBox', '0 0 24 24');
    const iconPath = document.createElementNS(svgNamespace, 'path');
    iconPath.setAttribute('d', 'M3 3l18 18M10.6 10.6a2 2 0 0 0 2.8 2.8M9.9 5.3A11.2 11.2 0 0 1 12 5c5.5 0 9 7 9 7a16 16 0 0 1-2.1 2.9M6.1 6.1C4.2 7.6 3 10 2 12c0 0 3.5 7 10 7 1.6 0 3-.5 4.2-1.2');
    icon.append(iconPath);
    action.append(icon, 'Add streamer to hidden list');
    action.addEventListener('click', (event) => {
      event.preventDefault();
      event.stopPropagation();
      void addStreamerFromCardMenu(context, menu, event.detail === 0);
    });
    const divider = document.createElement('hr');
    divider.setAttribute(STREAM_MENU_DIVIDER_ATTRIBUTE, 'true');
    context.divider = divider;
    context.action = action;
    menu.append(divider, action);
  }

  function scheduleHiddenStreamerMenuScan() {
    if (streamMenuScanScheduled || !pendingStreamMenuContext) return;
    streamMenuScanScheduled = true;
    requestAnimationFrame(injectHiddenStreamerMenuAction);
  }

  function handleStreamCardMenuTrigger(event) {
    const target = event.target;
    if (!(target instanceof Element) || pendingStreamMenuContext?.action?.contains(target)) return;
    clearStreamMenuContext();

    const trigger = target.closest('button, [role="button"]');
    if (!trigger) return;
    const card = trigger.closest(STREAM_PREVIEW_CARD_SELECTOR);
    const username = card && streamPreviewUsername(card);
    if (!username || hiddenStreamerSet.has(username)) return;

    pendingStreamMenuContext = {
      username, card, trigger,
      visibleItems: new Set(nativeStreamMenuItems(document)),
      expiresAt: performance.now() + STREAM_MENU_CONTEXT_TTL_MS
    };
    // Let this card reopen its own panel if Twitch has kept that node around.
    dismissedStreamPopovers.get(trigger)?.removeAttribute(DISMISSED_STREAM_POPOVER_ATTRIBUTE);
    dismissedStreamPopovers.delete(trigger);

    // The menu is normally mounted after Twitch handles this click. The
    // MutationObserver catches that mount, while this scan also covers cases
    // where Twitch reuses an existing portal node.
    scheduleHiddenStreamerMenuScan();
    setTimeout(scheduleHiddenStreamerMenuScan, 50);
    setTimeout(scheduleHiddenStreamerMenuScan, 150);
  }

  function startStreamCardMenuTracking() {
    document.addEventListener('click', handleStreamCardMenuTrigger, true);
  }

  // Route helpers and category-page shortcuts.
  function isHomepageRoute() {
    return location.pathname === '/';
  }

  function categoryHref(category) {
    return `/directory/category/${encodeURIComponent(category.slug)}`;
  }

  // Category-page shortcut. Keep this separate from the custom homepage so
  // categories can be saved even when the homepage replacement is disabled.
  function currentCategorySlug() {
    const match = location.pathname.match(/^\/directory\/category\/([^/]+)\/?$/i);
    if (!match) return '';
    try {
      return normaliseCategorySlug(decodeURIComponent(match[1]));
    } catch {
      return '';
    }
  }

  function slugFromCategoryName(name) {
    return String(name || '')
      .normalize('NFKD')
      .replace(/[\u0300-\u036f]/g, '')
      .replace(/&/g, ' and ')
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '')
      .replace(/-{2,}/g, '-');
  }

  function removeCategorySaveButton() {
    document.getElementById(CATEGORY_ADD_BUTTON_ID)?.remove();
    document.querySelectorAll(`.${CATEGORY_ADD_FALLBACK_CLASS}`).forEach((holder) => {
      holder.remove();
    });
  }

  function categoryTitleElement(slug) {
    // Twitch may retain the previous heading while changing categories in
    // place. Wait for a heading that belongs to the current route.
    const candidates = [...document.querySelectorAll('main h1, [role="main"] h1')]
      .filter((heading) => {
        const rect = heading.getBoundingClientRect();
        return rect.width > 0 && rect.height > 0 && rect.top < 650 && rect.bottom > 0;
      });
    const matching = candidates.find((heading) =>
      slugFromCategoryName(heading.textContent.trim()) === slug
    );
    // A previous category's heading and document title can remain in the DOM
    // briefly during Twitch's client-side navigation. Using the page title as
    // a fallback would pair the old name with the new URL and save a corrupt
    // shortcut. Fail closed until the heading matches the current route.
    // Categories whose display names cannot be mapped to Twitch's slug are
    // intentionally unsupported by this button; they can be added in Settings.
    return matching || null;
  }

  function visibleNearHeading(element, heading) {
    const rect = element.getBoundingClientRect();
    const title = heading.getBoundingClientRect();
    return rect.width > 0 && rect.height > 0 &&
      rect.top > title.top - 20 && rect.top < title.top + 270;
  }

  function findCategoryActionControl(heading) {
    const main = heading.closest('main, [role="main"]');
    if (!main) return null;

    // Match the actual visible IGDB action as well as its URL. Twitch may
    // change the destination or wrap the label in several generated divs.
    const controls = [...main.querySelectorAll('a[href], button, [role="button"]')]
      .filter((element) => visibleNearHeading(element, heading));
    const igdb = controls.find((element) => {
      const label = `${element.textContent || ''} ${element.getAttribute('aria-label') || ''}`;
      if (/\b(?:view on )?igdb(?:\.com)?\b/i.test(label)) return true;
      try {
        const hostname = new URL(element.getAttribute('href'), location.href).hostname;
        return hostname === 'igdb.com' || hostname.endsWith('.igdb.com');
      } catch {
        return false;
      }
    });
    if (igdb) return igdb;

    // Categories without IGDB still have a Follow/Favourite action on some
    // Twitch layouts. Only use an actual control in the category header.
    return controls.find((element) => {
      const label = `${element.getAttribute('aria-label') || ''} ${element.getAttribute('data-a-target') || ''}`;
      return /follow|favourite|favorite/i.test(label);
    }) || null;
  }

  function findCategoryActionRow(control, heading) {
    if (!control) return null;
    const main = heading.closest('main, [role="main"]');
    const controlRect = control.getBoundingClientRect();
    for (let row = control.parentElement, depth = 0;
         row && row !== main && depth < 9;
         row = row.parentElement, depth += 1) {
      if (row.contains(heading)) break;
      const rect = row.getBoundingClientRect();
      if (rect.height > Math.max(80, controlRect.height + 30)) break;
      const style = getComputedStyle(row);
      const horizontal = (style.display === 'flex' || style.display === 'inline-flex') &&
        !/^column/.test(style.flexDirection) || style.display === 'grid';
      if (!horizontal) continue;

      // Never append inside the native IGDB pill itself. The action row is
      // wider than that control, or holds another control on the same line.
      const hasSpace = rect.width > controlRect.width + 28;
      const otherControl = [...row.querySelectorAll('a, button, [role="button"]')]
        .some((item) => item !== control && !item.contains(control) &&
          !control.contains(item) && visibleNearHeading(item, heading) &&
          Math.abs(item.getBoundingClientRect().top - controlRect.top) < 25);
      if (hasSpace || otherControl) return row;
    }
    return null;
  }

  function placeCategoryAction(button, heading) {
    const control = findCategoryActionControl(heading);
    const actionRow = findCategoryActionRow(control, heading);
    if (actionRow) {
      // Insert directly after the IGDB action's immediate child of the row
      // rather than at the end of a larger header flex container.
      let child = control;
      while (child.parentElement && child.parentElement !== actionRow) {
        child = child.parentElement;
      }
      if (child.nextElementSibling !== button) child.insertAdjacentElement('afterend', button);
      document.querySelectorAll(`.${CATEGORY_ADD_FALLBACK_CLASS}`).forEach((holder) => {
        if (!holder.contains(button)) holder.remove();
      });
      return;
    }
    if (control) {
      // Twitch sometimes wraps the IGDB control in a single-child row with
      // generated classes. Create a sibling rather than putting our button
      // under the page title or inside Twitch's clickable link.
      if (button.parentElement?.classList.contains(CATEGORY_ADD_FALLBACK_CLASS) &&
          button.parentElement.previousElementSibling === control) return;
      const holder = document.createElement('span');
      holder.className = CATEGORY_ADD_FALLBACK_CLASS;
      holder.append(button);
      control.insertAdjacentElement('afterend', holder);
      document.querySelectorAll(`.${CATEGORY_ADD_FALLBACK_CLASS}`).forEach((old) => {
        if (old !== holder) old.remove();
      });
      return;
    }

    // Twitch mounts the heading before the native action controls. Do not
    // insert beside the heading while its action row is still loading: the
    // resulting jump is visible when the controls appear. Wait for a native
    // IGDB or favourite control and let the DOM observer retry. Categories
    // without either control are intentionally left unchanged rather than
    // showing an action in a potentially incorrect location.
    button.remove();
    document.querySelectorAll(`.${CATEGORY_ADD_FALLBACK_CLASS}`).forEach((holder) => {
      holder.remove();
    });
  }

  function toastStack() {
    let stack = document.getElementById(TOAST_STACK_ID);
    if (!stack) {
      stack = document.createElement('div');
      stack.id = TOAST_STACK_ID;
      document.body.append(stack);
    }
    return stack;
  }

  function removeToast(toast) {
    const stack = toast.parentElement;
    toast.remove();
    if (stack && !stack.childElementCount) stack.remove();
  }

  function showCategoryToast(message, error = false) {
    let toast = document.getElementById(CATEGORY_TOAST_ID);
    if (!toast) {
      toast = document.createElement('div');
      toast.id = CATEGORY_TOAST_ID;
      toast.className = 'stc-toast';
      toast.setAttribute('role', 'status');
      toast.setAttribute('aria-live', 'polite');
      toast.setAttribute('aria-atomic', 'true');
      toastStack().append(toast);
    }
    toast.dataset.error = error ? 'true' : 'false';
    toast.textContent = message;
    clearTimeout(categoryToastTimeout);
    categoryToastTimeout = setTimeout(() => {
      removeToast(toast);
      categoryToastTimeout = null;
    }, 3000);
  }

  function setCategoryButtonState(button, slug, name) {
    if (categorySavePending && button.disabled) return;
    const saved = settings.homepageCategories.some((item) => item.slug === slug);
    const label = saved ? 'Remove from My Categories' : 'Add to My Categories';
    const title = `${saved ? 'Remove' : 'Add'} ${name} ${saved ? 'from' : 'to'} My Categories`;
    if (button.textContent !== label) button.textContent = label;
    if (button.title !== title) button.title = title;
    if (button.getAttribute('aria-label') !== title) button.setAttribute('aria-label', title);
    if (button.dataset.categorySaved !== String(saved)) button.dataset.categorySaved = String(saved);
  }

  async function toggleCurrentCategory(slug, name, button) {
    if (categorySavePending || currentCategorySlug() !== slug) return;
    categorySavePending = true;
    button.disabled = true;
    const wasSaved = button.dataset.categorySaved === 'true';
    button.textContent = wasSaved ? 'Removing…' : 'Adding…';

    try {
      // Read the latest saved list before modifying it, including changes
      // from the settings popup or other Twitch tabs. Keep its existing order.
      const stored = await chrome.storage.local.get('homepageCategories');
      const existing = Object.prototype.hasOwnProperty.call(stored, 'homepageCategories')
        ? normaliseHomepageCategories(stored.homepageCategories)
        : DEFAULT_HOME_CATEGORIES.map((category) => ({ ...category }));
      const currentlySaved = existing.some((category) => category.slug === slug);
      const next = currentlySaved
        ? existing.filter((category) => category.slug !== slug)
        : [...existing, { name, slug }];
      await chrome.storage.local.set({ homepageCategories: next });
      settings.homepageCategories = next;
      showCategoryToast(currentlySaved ? 'Removed from My Categories' : 'Saved to My Categories');
    } catch (error) {
      console.error('Purplify: failed to update category', error);
      showCategoryToast('Could not update My Categories. Please try again.', true);
    } finally {
      categorySavePending = false;
      if (button.isConnected && currentCategorySlug() === slug) {
        button.disabled = false;
        setCategoryButtonState(button, slug, name);
      }
    }
  }

  function syncCategorySaveButton() {
    const slug = currentCategorySlug();
    if (!slug) {
      removeCategorySaveButton();
      return;
    }
    const heading = categoryTitleElement(slug);
    if (!heading) {
      removeCategorySaveButton();
      return;
    }
    const name = heading.textContent.trim();
    if (!name) return;

    let button = document.getElementById(CATEGORY_ADD_BUTTON_ID);
    if (button && button.dataset.categorySlug !== slug) {
      removeCategorySaveButton();
      button = null;
    }
    // Do not create an on-page button until Twitch has mounted a usable
    // native action. In particular, a visible heading is not proof that the
    // category header has finished loading.
    if (!findCategoryActionControl(heading)) {
      removeCategorySaveButton();
      return;
    }
    if (!button) {
      button = document.createElement('button');
      button.id = CATEGORY_ADD_BUTTON_ID;
      button.type = 'button';
      button.dataset.categorySlug = slug;
      button.addEventListener('click', () => {
        void toggleCurrentCategory(button.dataset.categorySlug, button.dataset.categoryName, button);
      });
    }
    button.dataset.categoryName = name;
    // Twitch may replace the action row during in-page navigation. Keep the
    // button attached only to the actual native controls, never the heading.
    placeCategoryAction(button, heading);
    setCategoryButtonState(button, slug, name);
  }

  function scheduleCategorySaveSync() {
    if (categorySaveSyncScheduled) return;
    categorySaveSyncScheduled = true;
    requestAnimationFrame(() => {
      categorySaveSyncScheduled = false;
      syncCategorySaveButton();
    });
  }


  // Custom homepage navigation and mini-player preservation.
  function ensurePageNavigationBridge() {
    const root = document.documentElement;
    if (root?.hasAttribute('data-stc-page-navigation-bridge')) {
      return Promise.resolve();
    }

    if (pageNavigationBridgePromise) {
      return pageNavigationBridgePromise;
    }

    pageNavigationBridgePromise = new Promise((resolve, reject) => {
      const script = document.createElement('script');
      script.src = chrome.runtime.getURL('page-navigation.js');
      script.async = false;

      script.addEventListener('load', () => {
        root?.setAttribute('data-stc-page-navigation-bridge', 'true');
        script.remove();
        resolve();
      }, { once: true });

      script.addEventListener('error', () => {
        script.remove();
        pageNavigationBridgePromise = null;
        reject(new Error('Page navigation bridge failed to load.'));
      }, { once: true });

      (document.head || root).append(script);
    });

    return pageNavigationBridgePromise;
  }

  async function handleInternalCategoryNavigation(event, href) {
    if (event.defaultPrevented || event.button !== 0) return;
    if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;

    event.preventDefault();

    try {
      // The bridge runs in Twitch's page context rather than the extension's
      // isolated world. Waiting for it here also avoids losing the first click
      // immediately after a hard refresh.
      await ensurePageNavigationBridge();

      document.dispatchEvent(new CustomEvent('stc:navigate', {
        detail: { href }
      }));
    } catch (error) {
      console.error("Purplify: internal navigation bridge failed", error);
      // Preserve a working fallback if Twitch or Chrome ever blocks the bridge.
      location.assign(href);
    }
  }

  function findHomepageHost() {
    return document.querySelector('main') || document.querySelector('[role="main"]');
  }

  function clearMiniPlayerPath() {
    document.querySelectorAll(`[${MINI_PLAYER_PATH_ATTRIBUTE}], [${MINI_PLAYER_ROOT_ATTRIBUTE}]`).forEach((element) => {
      element.removeAttribute(MINI_PLAYER_PATH_ATTRIBUTE);
      element.removeAttribute(MINI_PLAYER_ROOT_ATTRIBUTE);
    });
  }

  function syncMiniPlayerPath(host) {
    clearMiniPlayerPath();
    if (!(host instanceof Element)) return;

    const miniPlayer = host.querySelector('[data-a-player-type="site_mini"], .persistent-player__border--mini');
    if (!(miniPlayer instanceof Element)) return;

    miniPlayer.setAttribute(MINI_PLAYER_ROOT_ATTRIBUTE, 'true');

    let current = miniPlayer.parentElement;
    while (current && current !== host) {
      current.setAttribute(MINI_PLAYER_PATH_ATTRIBUTE, 'true');
      current = current.parentElement;
    }
  }

  // Reordering is local-only. The stored category array is also the render order
  // and is included unchanged in Purplify settings backups.
  async function moveHomepageCategory(fromSlug, toSlug) {
    if (homepageCategoryMovePending || fromSlug === toSlug) return;
    const old = settings.homepageCategories;
    const from = old.findIndex((item) => item.slug === fromSlug);
    const to = old.findIndex((item) => item.slug === toSlug);
    if (from < 0 || to < 0) return;

    const next = [...old];
    const [moved] = next.splice(from, 1);
    next.splice(to, 0, moved);
    homepageCategoryMovePending = true;
    try {
      await chrome.storage.local.set({ homepageCategories: next });
      settings.homepageCategories = next;
      syncCustomHomepage({ force: true });
    } catch (error) {
      console.error('Purplify: failed to save category order', error);
      const status = document.querySelector('#stc-category-edit-status');
      if (status) status.textContent = 'Could not save category order.';
    } finally {
      homepageCategoryMovePending = false;
    }
  }

  function buildCustomHomepage() {
    const root = document.createElement('div');
    root.id = HOMEPAGE_ID;

    const pageHeader = document.createElement('div');
    pageHeader.className = 'stc-homepage-header';
    const title = document.createElement('h1');
    title.textContent = 'My Categories';
    pageHeader.append(title);

    const edit = document.createElement('button');
    edit.type = 'button';
    edit.className = 'stc-edit-categories';
    edit.textContent = editingHomepageLayout ? 'Done' : 'Edit layout';
    edit.setAttribute('aria-pressed', String(editingHomepageLayout));
    edit.addEventListener('click', () => {
      editingHomepageLayout = !editingHomepageLayout;
      syncCustomHomepage({ force: true });
    });
    pageHeader.append(edit);
    root.append(pageHeader);

    if (settings.homepageCategories.length === 0) {
      const empty = document.createElement('div');
      empty.className = 'stc-homepage-empty';
      empty.textContent = 'No categories have been added yet. Add them from Purplify.';
      root.append(empty);
      return root;
    }

    const status = document.createElement('p');
    status.id = 'stc-category-edit-status';
    status.setAttribute('role', 'status');
    status.setAttribute('aria-live', 'polite');
    status.className = 'stc-category-edit-status';
    if (editingHomepageLayout) status.textContent = 'Drag a category onto another to change its position.';
    root.append(status);

    const grid = document.createElement('div');
    grid.className = 'stc-home-category-grid';

    settings.homepageCategories.forEach((category, index) => {
      const card = document.createElement(editingHomepageLayout ? 'div' : 'a');
      card.className = 'stc-home-category-tile';
      card.dataset.categorySlug = category.slug;

      if (editingHomepageLayout) {
        card.classList.add('stc-home-category-editing');
        card.draggable = true;
        card.setAttribute('role', 'group');
        card.setAttribute('aria-label', `Reorder ${category.name}`);
        card.addEventListener('dragstart', (event) => {
          event.dataTransfer.effectAllowed = 'move';
          event.dataTransfer.setData('text/plain', category.slug);
          card.classList.add('stc-dragging');
        });
        card.addEventListener('dragend', () => card.classList.remove('stc-dragging'));
        card.addEventListener('dragover', (event) => {
          event.preventDefault();
          event.dataTransfer.dropEffect = 'move';
        });
        card.addEventListener('drop', (event) => {
          event.preventDefault();
          const fromSlug = event.dataTransfer.getData('text/plain');
          if (settings.homepageCategories.some((item) => item.slug === fromSlug)) {
            void moveHomepageCategory(fromSlug, category.slug);
          }
        });
      } else {
        const href = categoryHref(category);
        card.href = href;
        card.setAttribute('aria-label', `Open ${category.name} on Twitch`);
        card.addEventListener('click', (event) => {
          void handleInternalCategoryNavigation(event, href);
        });
      }

      const titleElement = document.createElement('strong');
      titleElement.className = 'stc-home-category-title';
      titleElement.textContent = category.name;

      const action = document.createElement('span');
      action.className = 'stc-home-category-action';
      action.textContent = editingHomepageLayout ? 'Drag to reorder' : 'Open category →';
      card.append(titleElement, action);

      if (editingHomepageLayout) {
        const controls = document.createElement('div');
        controls.className = 'stc-category-reorder-controls';
        for (const [delta, label, symbol] of [[-1, 'Move left', '←'], [1, 'Move right', '→']]) {
          const button = document.createElement('button');
          button.type = 'button';
          button.textContent = symbol;
          button.dataset.direction = String(delta);
          button.setAttribute('aria-label', `${label}: ${category.name}`);
          button.disabled = index + delta < 0 || index + delta >= settings.homepageCategories.length;
          button.addEventListener('click', () => {
            const other = settings.homepageCategories[index + delta];
            if (other) void moveHomepageCategory(category.slug, other.slug);
          });
          controls.append(button);
        }
        card.append(controls);
      }
      grid.append(card);
    });

    root.append(grid);
    return root;
  }

  function removeCustomHomepage() {
    document.querySelectorAll(`[${HOMEPAGE_HOST_ATTRIBUTE}]`).forEach((host) => {
      host.removeAttribute(HOMEPAGE_HOST_ATTRIBUTE);
    });

    clearMiniPlayerPath();
    document.getElementById(HOMEPAGE_ID)?.remove();
  }

  function syncCustomHomepage({ force = false } = {}) {
    if (!settings.replaceHomepage || !isHomepageRoute()) {
      removeCustomHomepage();
      return;
    }

    const host = findHomepageHost();
    if (!host) return;

    const existing = document.getElementById(HOMEPAGE_ID);
    if (!force && existing && existing.parentElement === host && host.hasAttribute(HOMEPAGE_HOST_ATTRIBUTE)) {
      syncMiniPlayerPath(host);
      return;
    }

    // Capture focus before replacing the dashboard so keyboard reordering and
    // the editor toggle remain usable after storage-driven rebuilds.
    const previousScrollTop = existing?.scrollTop || 0;
    const active = document.activeElement;
    const focusedSlug = existing?.contains(active)
      ? active.closest('[data-category-slug]')?.dataset.categorySlug : null;
    const focusedDirection = active?.dataset.direction;
    const focusedEditor = existing?.contains(active) && active.classList.contains('stc-edit-categories');
    removeCustomHomepage();

    const homepage = buildCustomHomepage();
    // Keep the custom dashboard first in normal document flow. Twitch's
    // persistent mini-player branch can retain layout height even when its
    // sibling homepage content is hidden, so appending our dashboard after it
    // would push My Categories down the page.
    host.prepend(homepage);
    homepage.scrollTop = previousScrollTop;
    host.setAttribute(HOMEPAGE_HOST_ATTRIBUTE, 'true');
    syncMiniPlayerPath(host);
    if (focusedSlug) {
      const card = [...homepage.querySelectorAll('[data-category-slug]')]
        .find((item) => item.dataset.categorySlug === focusedSlug);
      const buttons = [...(card?.querySelectorAll('button') || [])].filter((button) => !button.disabled);
      const target = buttons.find((button) => button.dataset.direction === focusedDirection) || buttons[0];
      target?.focus({ preventScroll: true });
    } else if (focusedEditor) {
      homepage.querySelector('.stc-edit-categories')?.focus({ preventScroll: true });
    }
  }

  function scheduleHomepageSync() {
    if (homepageSyncScheduled) return;
    homepageSyncScheduled = true;

    requestAnimationFrame(() => {
      homepageSyncScheduled = false;
      syncCustomHomepage();
    });
  }

  function claimAvailableBonusPoints() {
    if (!settings.autoClaimBonusPoints || location.pathname !== observedBonusPointsPath ||
        !bonusPointsSummary?.isConnected) return;

    const button = bonusPointsSummary.querySelector(BONUS_POINTS_BUTTON_SELECTOR);
    if (!button || !button.getClientRects().length || getComputedStyle(button).visibility !== 'visible') {
      claimedBonusButton = null;
      return;
    }
    if (button === claimedBonusButton || button.matches(':disabled, [aria-disabled="true"]')) return;

    // Twitch can redraw an available bonus before removing it after a claim.
    claimedBonusButton = button;
    button.click();
  }

  const bonusPointsObserver = new MutationObserver(claimAvailableBonusPoints);

  function syncBonusPointsObservation() {
    observedBonusPointsPath = location.pathname;
    const channel = observedBonusPointsPath.match(/^\/([a-z0-9_]{1,25})\/?$/i)?.[1].toLowerCase();
    const summary = settings.autoClaimBonusPoints && channel && !RESERVED_PATHS.has(channel)
      ? document.querySelector(BONUS_POINTS_SUMMARY_SELECTOR) : null;
    if (summary === bonusPointsSummary) return;

    bonusPointsObserver.disconnect();
    bonusPointsSummary = summary;
    if (!summary) return;

    bonusPointsObserver.observe(summary, {
      childList: true,
      subtree: true,
      attributes: true,
      attributeFilter: ['aria-label', 'aria-disabled', 'class', 'disabled', 'hidden', 'style']
    });
    claimAvailableBonusPoints();
  }

  function handleMutations(mutations) {
    syncHiddenStreamerRoute();
    if (settings.autoClaimBonusPoints &&
        (location.pathname !== observedBonusPointsPath || !bonusPointsSummary?.isConnected)) {
      syncBonusPointsObservation();
    }
    if (recapShelf || isBrowseRoute()) {
      scheduleRecentRecapsSync();
    }
    if (settings.hideOfflineChannelBanner || hiddenOfflineBanner) scheduleOfflineBannerSync();
    if (currentCategorySlug() || document.getElementById(CATEGORY_ADD_BUTTON_ID)) {
      scheduleCategorySaveSync();
    }
    if (settings.sidebarPosition === 'right' || settings.chatPosition === 'left') scheduleSidebarPositionSync();
    if (settings.chatPosition === 'left' && shiftedChannelInfo) scheduleLeftChatPlayerGeometrySync();
    if (settings.replaceHomepage || document.getElementById(HOMEPAGE_ID)) {
      scheduleHomepageSync();
    }

    for (const mutation of mutations) {
      if (mutation.type === 'characterData') {
        if (hasDynamicCountHidingEnabled()) {
          inspectCountElement(mutation.target.parentElement);
        }
        if (settings.hideTopNavAdFree) {
          inspectTopNavPromoSubtree(mutation.target);
        }
        continue;
      }

      if (mutation.type === 'attributes') {
        if (mutation.attributeName === 'href' && hiddenStreamerSet.size > 0) {
          const anchor = mutation.target;

          inspectStreamPreviewCard(anchor.closest(STREAM_PREVIEW_CARD_SELECTOR));

          const card = anchor.querySelector?.(CARD_SELECTOR) || anchor.closest?.(CARD_SELECTOR);
          if (card) inspectSidebarEntry(card);
        }
        continue;
      }

      if (mutation.type !== 'childList') continue;

      // A recycled card can lose its preview link without being removed itself.
      if (hiddenStreamerSet.size && mutation.target instanceof Element) {
        inspectStreamPreviewCard(mutation.target.closest(STREAM_PREVIEW_CARD_SELECTOR));
        syncStreamPreviewSlot(mutation.target);
      }

      // Text replacement can remove the final child of a recycled control.
      if (settings.hideTopNavAdFree && mutation.target instanceof Element) {
        inspectTopNavPromoSubtree(mutation.target.closest(TOP_NAV_PROMO_SELECTOR));
      }

      if (pendingStreamMenuContext) {
        scheduleHiddenStreamerMenuScan();
      }

      if (hasDynamicCountHidingEnabled() &&
          mutation.target instanceof Element &&
          mutation.target.matches(COUNT_TEXT_SELECTOR)) {
        inspectCountElement(mutation.target);
      }

      for (const node of mutation.addedNodes) {
        if (hasDynamicCountHidingEnabled()) {
          inspectCountSubtree(node);
        }

        if (hiddenStreamerSet.size > 0) {
          inspectHiddenStreamerSubtree(node);
        }

        if (settings.hideTopNavAdFree) {
          inspectTopNavPromoSubtree(node);
        }

      }
    }
  }

  // DOM observation and persistent settings.
  function startObserver() {
    const root = document.documentElement;
    if (!root || observer) return;

    observer = new MutationObserver(handleMutations);
    observer.observe(root, {
      childList: true,
      subtree: true,
      characterData: true,
      attributes: true,
      attributeFilter: ['href', 'data-a-player-type']
    });
  }

  async function readSettings() {
    try {
      const stored = await chrome.storage.local.get([
        ...COUNT_KEYS,
        'replaceHomepage',
        'homepageCategories',
        'hideStories',
        'hideLiveChannels',
        'hideRecommendedCategories',
        'hideViewersAlsoWatch',
        'hideSaveYourStreak',
        'hideTopNavAdFree',
        'hideOfflineChannelBanner',
        'hideRecentRecaps',
        'autoClaimBonusPoints',
        'hiddenStreamers',
        'sidebarPosition',
        'chatPosition'
      ]);

      COUNT_KEYS.forEach((key) => {
        settings[key] = Object.prototype.hasOwnProperty.call(stored, key)
          ? stored[key] === true
          : DEFAULTS[key];
      });

      settings.replaceHomepage = stored.replaceHomepage === true;
      settings.homepageCategories = Object.prototype.hasOwnProperty.call(stored, 'homepageCategories')
        ? normaliseHomepageCategories(stored.homepageCategories)
        : DEFAULT_HOME_CATEGORIES.map((category) => ({ ...category }));
      settings.hideStories = stored.hideStories === true;
      settings.hideLiveChannels = stored.hideLiveChannels === true;
      settings.hideRecommendedCategories = stored.hideRecommendedCategories === true;
      settings.hideViewersAlsoWatch = stored.hideViewersAlsoWatch === true;
      settings.hideSaveYourStreak = stored.hideSaveYourStreak === true;
      settings.hideTopNavAdFree = stored.hideTopNavAdFree === true;
      settings.hideOfflineChannelBanner = stored.hideOfflineChannelBanner === true;
      settings.hideRecentRecaps = stored.hideRecentRecaps === true;
      settings.autoClaimBonusPoints = stored.autoClaimBonusPoints === true;
      settings.sidebarPosition = stored.sidebarPosition === 'right' ? 'right' : 'left';
      settings.chatPosition = stored.chatPosition === 'left' ? 'left' : 'right';
      updateHiddenStreamerSet(stored.hiddenStreamers);
    } catch (error) {
      console.error("Purplify: failed to load settings", error);
      COUNT_KEYS.forEach((key) => {
        settings[key] = DEFAULTS[key];
      });
      settings.replaceHomepage = DEFAULTS.replaceHomepage;
      settings.homepageCategories = DEFAULT_HOME_CATEGORIES.map((category) => ({ ...category }));
      settings.hideStories = DEFAULTS.hideStories;
      settings.hideLiveChannels = DEFAULTS.hideLiveChannels;
      settings.hideRecommendedCategories = DEFAULTS.hideRecommendedCategories;
      settings.hideViewersAlsoWatch = DEFAULTS.hideViewersAlsoWatch;
      settings.hideSaveYourStreak = DEFAULTS.hideSaveYourStreak;
      settings.hideTopNavAdFree = DEFAULTS.hideTopNavAdFree;
      settings.hideOfflineChannelBanner = DEFAULTS.hideOfflineChannelBanner;
      settings.hideRecentRecaps = DEFAULTS.hideRecentRecaps;
      settings.autoClaimBonusPoints = DEFAULTS.autoClaimBonusPoints;
      settings.sidebarPosition = DEFAULTS.sidebarPosition;
      settings.chatPosition = DEFAULTS.chatPosition;
      updateHiddenStreamerSet(DEFAULTS.hiddenStreamers);
    }
  }

  function listenForSettingChanges() {
    chrome.storage.onChanged.addListener((changes, areaName) => {
      if (areaName !== 'local') return;

      let countSettingChanged = false;
      COUNT_KEYS.forEach((key) => {
        if (!changes[key]) return;
        settings[key] = changes[key].newValue === true;
        countSettingChanged = true;
      });

      if (countSettingChanged) {
        applyCountSettings({ rescan: true });
      }

      if (changes.hideRecentRecaps) {
        settings.hideRecentRecaps = changes.hideRecentRecaps.newValue === true;
        applyRecentRecapsSetting();
      }

      if (changes.autoClaimBonusPoints) {
        settings.autoClaimBonusPoints = changes.autoClaimBonusPoints.newValue === true;
        syncBonusPointsObservation();
      }

      if (changes.replaceHomepage) {
        settings.replaceHomepage = changes.replaceHomepage.newValue === true;
        syncCustomHomepage({ force: true });
      }

      if (changes.homepageCategories) {
        settings.homepageCategories = normaliseHomepageCategories(changes.homepageCategories.newValue);
        syncCustomHomepage({ force: true });
        scheduleCategorySaveSync();
      }

      let leftNavigationSettingChanged = false;

      if (changes.hideStories) {
        settings.hideStories = changes.hideStories.newValue === true;
        leftNavigationSettingChanged = true;
      }

      if (changes.hideLiveChannels) {
        settings.hideLiveChannels = changes.hideLiveChannels.newValue === true;
        leftNavigationSettingChanged = true;
      }

      if (changes.hideRecommendedCategories) {
        settings.hideRecommendedCategories = changes.hideRecommendedCategories.newValue === true;
        leftNavigationSettingChanged = true;
      }

      if (changes.hideViewersAlsoWatch) {
        settings.hideViewersAlsoWatch = changes.hideViewersAlsoWatch.newValue === true;
        leftNavigationSettingChanged = true;
      }

      if (changes.hideSaveYourStreak) {
        settings.hideSaveYourStreak = changes.hideSaveYourStreak.newValue === true;
        leftNavigationSettingChanged = true;
      }

      if (leftNavigationSettingChanged) {
        applyLeftNavigationSettings();
      }

      if (changes.hideOfflineChannelBanner) {
        settings.hideOfflineChannelBanner = changes.hideOfflineChannelBanner.newValue === true;
        syncOfflineBanner();
      }

      if (changes.hideTopNavAdFree) {
        settings.hideTopNavAdFree = changes.hideTopNavAdFree.newValue === true;
        applyTopNavigationSettings({ rescan: true });
      }

      if (changes.sidebarPosition) {
        settings.sidebarPosition = changes.sidebarPosition.newValue === 'right' ? 'right' : 'left';
        applyLayoutPositions();
      }

      if (changes.chatPosition) {
        settings.chatPosition = changes.chatPosition.newValue === 'left' ? 'left' : 'right';
        applyLayoutPositions();
      }

      if (changes.hiddenStreamers) {
        updateHiddenStreamerSet(changes.hiddenStreamers.newValue);
        rescanHiddenStreamers();
      }
    });
  }

  async function initialise() {
    await readSettings();

    applyCountSettings();
    applyRecentRecapsSetting();
    syncRecentRecaps();
    applyLeftNavigationSettings();
    applyLayoutPositions();
    applyTopNavigationSettings();
    syncOfflineBanner();
    syncCustomHomepage();
    syncCategorySaveButton();
    syncBonusPointsObservation();
    // Back/forward navigation schedules these checks directly. Client-side
    // navigation is picked up when Twitch changes the observed DOM; pushState
    // itself does not trigger the MutationObserver.
    window.addEventListener('popstate', scheduleCategorySaveSync);
    window.addEventListener('popstate', scheduleOfflineBannerSync);
    window.addEventListener('popstate', scheduleRecentRecapsSync);
    window.addEventListener('popstate', syncBonusPointsObservation);
    window.addEventListener('popstate', syncHiddenStreamerRoute);
    startStreamCardMenuTracking();
    startObserver();

    if (hasDynamicCountHidingEnabled()) {
      inspectCountSubtree(document.documentElement);
    }

    if (hiddenStreamerSet.size > 0) {
      rescanHiddenStreamers();
    }

    if (settings.hideTopNavAdFree) {
      inspectTopNavPromoSubtree(document.documentElement);
    }

    listenForSettingChanges();
  }

  initialise().catch((error) => {
    console.error("Purplify: failed to initialise", error);
  });
})();
