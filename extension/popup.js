/*
 * Purplify
 * Copyright (c) 2026 SweetSamanthaVR
 * SPDX-License-Identifier: MIT
 */

(() => {
  'use strict';

  // Settings and defaults are duplicated in content.js; keep both definitions in sync.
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

  const BACKUP_FORMAT = 'purplify-settings';
  const BACKUP_SCHEMA_VERSION = 1;
  // Apply the same UTF-8 byte limit to files we create and files we read.
  const BACKUP_MAX_BYTES = 16 * 1024 * 1024;
  const BOOLEAN_SETTING_KEYS = Object.freeze([
    ...COUNT_KEYS,
    'replaceHomepage',
    'hideStories',
    'hideLiveChannels',
    'hideRecommendedCategories',
    'hideViewersAlsoWatch',
    'hideSaveYourStreak',
    'hideTopNavAdFree',
    'hideOfflineChannelBanner',
    'hideRecentRecaps',
    'autoClaimBonusPoints'
  ]);
  const OPTIONAL_BOOLEAN_BACKUP_KEYS = new Set([
    'hideOfflineChannelBanner', 'hideRecentRecaps', 'autoClaimBonusPoints'
  ]);

  const hideAllViewCounts = document.getElementById('hideAllViewCounts');
  const countInputs = Object.fromEntries(
    COUNT_KEYS.map((key) => [key, document.getElementById(key)])
  );

  const replaceHomepage = document.getElementById('replaceHomepage');
  const categoryForm = document.getElementById('categoryForm');
  const categoryNameInput = document.getElementById('categoryNameInput');
  const categorySlugInput = document.getElementById('categorySlugInput');
  const categoryList = document.getElementById('categoryList');
  const categoryEmptyState = document.getElementById('categoryEmptyState');
  const categoryMessage = document.getElementById('categoryMessage');

  const sidebarPositionInputs = Array.from(document.querySelectorAll('input[name="sidebarPosition"]'));
  const chatPositionInputs = Array.from(document.querySelectorAll('input[name="chatPosition"]'));
  const hideStories = document.getElementById('hideStories');
  const hideLiveChannels = document.getElementById('hideLiveChannels');
  const hideRecommendedCategories = document.getElementById('hideRecommendedCategories');
  const hideViewersAlsoWatch = document.getElementById('hideViewersAlsoWatch');
  const hideSaveYourStreak = document.getElementById('hideSaveYourStreak');
  const hideTopNavAdFree = document.getElementById('hideTopNavAdFree');
  const hideOfflineChannelBanner = document.getElementById('hideOfflineChannelBanner');
  const hideRecentRecaps = document.getElementById('hideRecentRecaps');
  const autoClaimBonusPoints = document.getElementById('autoClaimBonusPoints');
  const streamerForm = document.getElementById('streamerForm');
  const streamerInput = document.getElementById('streamerInput');
  const streamerSearchControls = document.getElementById('streamerSearchControls');
  const streamerSearchInput = document.getElementById('streamerSearchInput');
  const streamerList = document.getElementById('streamerList');
  const emptyState = document.getElementById('emptyState');
  const hiddenStreamerCount = document.getElementById('hiddenStreamerCount');
  const showMoreStreamers = document.getElementById('showMoreStreamers');
  const STREAMER_PAGE_SIZE = 5;
  const message = document.getElementById('message');
  const exportSettings = document.getElementById('exportSettings');
  const importSettings = document.getElementById('importSettings');
  const importSettingsFile = document.getElementById('importSettingsFile');
  const backupMessage = document.getElementById('backupMessage');

  let homepageCategories = [];
  let hiddenStreamers = [];
  let visibleStreamerCount = STREAMER_PAGE_SIZE;

  // Input normalisation and validation.
  function normaliseUsername(value) {
    return String(value || '').trim().replace(/^@/, '').toLowerCase();
  }

  function isValidUsername(username) {
    return /^[a-z0-9_]{1,25}$/i.test(username);
  }

  function setMessage(text = '') {
    message.textContent = text;
  }

  function setCategoryMessage(text = '') {
    categoryMessage.textContent = text;
  }

  function setBackupMessage(text = '', isError = false) {
    backupMessage.textContent = text;
    backupMessage.classList.toggle('error', isError);
  }

  function slugifyCategoryName(value) {
    return String(value || '')
      .normalize('NFKD')
      .replace(/[\u0300-\u036f]/g, '')
      .replace(/&/g, ' and ')
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '')
      .replace(/-{2,}/g, '-');
  }

  function normaliseCategorySlug(value, fallbackName = '') {
    let input = String(value || '').trim();

    if (!input) {
      return slugifyCategoryName(fallbackName);
    }

    try {
      const url = new URL(input, 'https://www.twitch.tv/');
      const host = url.hostname.toLowerCase();
      if (host === 'www.twitch.tv' || host === 'twitch.tv') {
        const match = url.pathname.match(/^\/directory\/category\/([^/]+)/i);
        if (match) input = decodeURIComponent(match[1]);
      }
    } catch {
      // Treat non-URL input as a plain Twitch category slug.
    }

    input = input
      .replace(/^\/directory\/category\//i, '')
      .split(/[/?#]/, 1)[0]
      .trim()
      .toLowerCase();

    return /^[a-z0-9-]+$/.test(input) ? input : '';
  }

  function normaliseHomepageCategories(value) {
    if (!Array.isArray(value)) return [];

    const seen = new Set();
    const output = [];

    value.forEach((entry) => {
      const name = String(entry?.name || '').trim();
      const slug = normaliseCategorySlug(entry?.slug || '', name);
      if (!name || !slug || seen.has(slug)) return;
      seen.add(slug);
      output.push({ name, slug });
    });

    return output;
  }

  function normaliseHiddenStreamers(value) {
    if (!Array.isArray(value)) return [];

    // Preserve the saved sequence. Newly hidden usernames are prepended below.
    // Do not alphabetise or add per-user timestamps.
    return [...new Set(
      value
        .map(normaliseUsername)
        .filter((username) => username && isValidUsername(username))
    )];
  }

  function buildCurrentSettings(stored) {
    const settings = {};

    BOOLEAN_SETTING_KEYS.forEach((key) => {
      settings[key] = Object.prototype.hasOwnProperty.call(stored, key)
        ? stored[key] === true
        : DEFAULTS[key] === true;
    });

    settings.homepageCategories = Object.prototype.hasOwnProperty.call(stored, 'homepageCategories')
      ? normaliseHomepageCategories(stored.homepageCategories)
      : DEFAULT_HOME_CATEGORIES.map((category) => ({ ...category }));
    settings.hiddenStreamers = normaliseHiddenStreamers(stored.hiddenStreamers);
    settings.sidebarPosition = stored.sidebarPosition === 'right' ? 'right' : 'left';
    settings.chatPosition = stored.chatPosition === 'left' ? 'left' : 'right';

    return settings;
  }

  function validateImportedSettings(value) {
    if (!value || typeof value !== 'object' || Array.isArray(value)) {
      throw new Error('The selected file does not contain valid settings.');
    }

    if (value.format !== BACKUP_FORMAT) {
      throw new Error('This file is not a Purplify settings backup.');
    }

    if (value.schemaVersion !== BACKUP_SCHEMA_VERSION) {
      throw new Error('This settings backup uses an unsupported format version.');
    }

    const source = value.settings;
    if (!source || typeof source !== 'object' || Array.isArray(source)) {
      throw new Error('The settings backup is missing its settings data.');
    }

    const imported = {};

    BOOLEAN_SETTING_KEYS.forEach((key) => {
      if (!Object.prototype.hasOwnProperty.call(source, key)) {
        // Older backups predate these settings.
        if (OPTIONAL_BOOLEAN_BACKUP_KEYS.has(key)) {
          imported[key] = DEFAULTS[key];
          return;
        }
        throw new Error(`The settings backup is missing ${key}.`);
      }

      if (typeof source[key] !== 'boolean') {
        throw new Error(`The settings backup contains an invalid on/off setting (${key}).`);
      }
      imported[key] = source[key];
    });

    if (!Array.isArray(source.homepageCategories)) {
      throw new Error('The settings backup contains an invalid homepage category list.');
    }
    const validCategoryEntries = source.homepageCategories.every((entry) =>
      entry &&
      typeof entry === 'object' &&
      !Array.isArray(entry) &&
      typeof entry.name === 'string' &&
      // On-page category names can exceed the manual input's 80-character
      // limit. Preserve those names when restoring our own exports.
      entry.name.trim().length > 0 &&
      typeof entry.slug === 'string' &&
      /^[a-z0-9-]+$/.test(entry.slug)
    );
    const categories = normaliseHomepageCategories(source.homepageCategories);
    if (!validCategoryEntries || categories.length !== source.homepageCategories.length) {
      throw new Error('The settings backup contains an invalid homepage category entry.');
    }
    imported.homepageCategories = categories;

    if (!Array.isArray(source.hiddenStreamers)) {
      throw new Error('The settings backup contains an invalid hidden streamer list.');
    }
    const validStreamerEntries = source.hiddenStreamers.every((username) =>
      typeof username === 'string' &&
      username === normaliseUsername(username) &&
      isValidUsername(username)
    );
    const streamers = normaliseHiddenStreamers(source.hiddenStreamers);
    if (!validStreamerEntries || streamers.length !== source.hiddenStreamers.length) {
      throw new Error('The settings backup contains an invalid hidden streamer entry.');
    }
    imported.hiddenStreamers = streamers;

    if (!['left', 'right'].includes(source.sidebarPosition)) {
      throw new Error('The settings backup contains an invalid sidebar position.');
    }
    imported.sidebarPosition = source.sidebarPosition;

    // Native backups from before the chat-position option default to right.
    if (source.chatPosition !== undefined &&
        !['left', 'right'].includes(source.chatPosition)) {
      throw new Error('The settings backup contains an invalid chat position.');
    }
    imported.chatPosition = source.chatPosition === 'left' ? 'left' : 'right';

    return imported;
  }

  function settingsBackupFilename() {
    const date = new Date().toISOString().slice(0, 10);
    return `purplify-settings-${date}.json`;
  }

  function downloadBackup(filename, blob) {
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = filename;
    document.body.append(link);
    link.click();
    link.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  // Storage helpers. Always read the latest list before mutating it: popup
  // state can be stale when another Twitch tab adds a category or streamer.
  // Chrome local storage has no compare-and-swap transaction, so simultaneous
  // writes from separate contexts still require a future coordination layer.
  async function latestCategories() {
    const stored = await chrome.storage.local.get('homepageCategories');
    return Object.prototype.hasOwnProperty.call(stored, 'homepageCategories')
      ? normaliseHomepageCategories(stored.homepageCategories)
      : DEFAULT_HOME_CATEGORIES.map((category) => ({ ...category }));
  }

  async function latestStreamers() {
    const stored = await chrome.storage.local.get('hiddenStreamers');
    return normaliseHiddenStreamers(stored.hiddenStreamers);
  }

  async function updateCategoryList(modify) {
    try {
      const next = modify(await latestCategories());
      if (next === null) return false;
      if (!await saveSettings({ homepageCategories: next }, setCategoryMessage)) return false;
      homepageCategories = next;
      renderCategoryList();
      return true;
    } catch (error) {
      console.error('Purplify: failed to update categories', error);
      setCategoryMessage('Could not save categories.');
      return false;
    }
  }

  async function updateStreamerList(modify) {
    try {
      const next = modify(await latestStreamers());
      if (next === null) return false;
      if (!await saveSettings({ hiddenStreamers: next })) return false;
      hiddenStreamers = next;
      renderStreamerList();
      return true;
    } catch (error) {
      console.error('Purplify: failed to update hidden streamers', error);
      setMessage('Could not save hidden streamers.');
      return false;
    }
  }

  async function saveSettings(update, errorTarget = setMessage) {
    try {
      await chrome.storage.local.set(update);
      return true;
    } catch (error) {
      console.error("Purplify: failed to save settings", error);
      errorTarget('Could not save settings.');
      return false;
    }
  }

  async function loadSettings() {
    return chrome.storage.local.get([
      ...BOOLEAN_SETTING_KEYS,
      'sidebarPosition',
      'chatPosition',
      'homepageCategories',
      'hiddenStreamers'
    ]);
  }

  // Popup rendering.
  function updateMasterCheckbox() {
    const values = COUNT_KEYS.map((key) => countInputs[key].checked);
    const enabledCount = values.filter(Boolean).length;

    hideAllViewCounts.checked = enabledCount === values.length;
    hideAllViewCounts.indeterminate = enabledCount > 0 && enabledCount < values.length;
  }

  function setCountControlsDisabled(disabled) {
    hideAllViewCounts.disabled = disabled;
    COUNT_KEYS.forEach((key) => {
      countInputs[key].disabled = disabled;
    });
  }

  // Rebuilding the list replaces its buttons. Restore the same category's
  // enabled arrow, switching direction when it reaches a list boundary.
  function renderCategoryList(focusTarget = null) {
    const active = document.activeElement;
    const focus = focusTarget || (categoryList.contains(active) && active.dataset.categorySlug
      ? { slug: active.dataset.categorySlug, direction: active.dataset.direction }
      : null);
    categoryList.replaceChildren();
    categoryEmptyState.hidden = homepageCategories.length > 0;

    homepageCategories.forEach((category, index) => {
      const item = document.createElement('li');

      // Both lines need their own ellipsis, otherwise a long path can grow
      // the entire Chrome popup beyond its intended width.
      const details = document.createElement('div');
      details.className = 'category-details';

      const name = document.createElement('span');
      name.className = 'category-name';
      name.textContent = category.name;
      name.title = category.name;

      const path = document.createElement('span');
      path.className = 'category-path';
      path.textContent = `/directory/category/${category.slug}`;
      path.title = path.textContent;
      details.append(name, path);

      const remove = document.createElement('button');
      remove.type = 'button';
      remove.className = 'remove';
      remove.textContent = 'Remove';
      remove.setAttribute('aria-label', `Remove ${category.name}`);
      remove.addEventListener('click', async () => {
        setCategoryMessage('');
        remove.disabled = true;

        await updateCategoryList((current) =>
          current.filter((entry) => entry.slug !== category.slug)
        );
        remove.disabled = false;
      });

      const controls = document.createElement('div');
      controls.className = 'category-controls';
      for (const [delta, symbol, label] of [[-1, '\u2191', 'Move up'], [1, '\u2193', 'Move down']]) {
        const button = document.createElement('button');
        button.type = 'button';
        button.className = 'move-category';
        button.dataset.categorySlug = category.slug;
        button.dataset.direction = String(delta);
        button.textContent = symbol;
        button.setAttribute('aria-label', `${label}: ${category.name}`);
        button.disabled = (index + delta < 0 || index + delta >= homepageCategories.length);
        button.addEventListener('click', async () => {
          controls.querySelectorAll('button').forEach((control) => { control.disabled = true; });
          await updateCategoryList((current) => {
            const position = current.findIndex((entry) => entry.slug === category.slug);
            const target = position + delta;
            if (position < 0 || target < 0 || target >= current.length) return current;
            const next = [...current];
            const [moved] = next.splice(position, 1);
            next.splice(target, 0, moved);
            return next;
          });
          renderCategoryList({ slug: category.slug, direction: String(delta) });
        });
        controls.append(button);
      }
      controls.append(remove);
      item.append(details, controls);
      categoryList.append(item);
    });
    if (focus) {
      const buttons = [...categoryList.querySelectorAll('.move-category')]
        .filter((button) => button.dataset.categorySlug === focus.slug && !button.disabled);
      const target = buttons.find((button) => button.dataset.direction === focus.direction) || buttons[0];
      target?.focus({ preventScroll: true });
    }
  }

  // Filter a view of the saved list; searching never changes its order or storage.
  function matchingStreamers() {
    const query = normaliseUsername(streamerSearchInput.value);
    return hiddenStreamers.filter((username) => username.includes(query));
  }

  function renderStreamerList() {
    const matches = matchingStreamers();
    const searching = normaliseUsername(streamerSearchInput.value).length > 0;
    // Keep an active search usable if removal shrinks the list below one page.
    streamerSearchControls.hidden = hiddenStreamers.length <= STREAMER_PAGE_SIZE &&
      !streamerSearchInput.value && document.activeElement !== streamerSearchInput;
    streamerList.replaceChildren();
    emptyState.hidden = matches.length > 0;
    emptyState.textContent = searching ? 'No hidden streamers match your search.' : 'No hidden streamers.';

    hiddenStreamerCount.textContent = searching
      ? `${matches.length} of ${hiddenStreamers.length} hidden`
      : `${hiddenStreamers.length} hidden`;
    showMoreStreamers.hidden = matches.length <= STREAMER_PAGE_SIZE;
    showMoreStreamers.textContent = visibleStreamerCount >= matches.length ? 'Show Less' : 'Show More';

    matches.slice(0, visibleStreamerCount).forEach((username) => {
      const item = document.createElement('li');

      const name = document.createElement('span');
      name.className = 'username';
      name.textContent = username;
      name.title = username;

      const remove = document.createElement('button');
      remove.type = 'button';
      remove.className = 'remove';
      remove.textContent = 'Remove';
      remove.setAttribute('aria-label', `Remove ${username}`);
      remove.addEventListener('click', async () => {
        setMessage('');
        remove.disabled = true;

        await updateStreamerList((current) =>
          current.filter((entry) => entry !== username)
        );
        remove.disabled = false;
      });

      item.append(name, remove);
      streamerList.append(item);
    });
  }

  function renderSettings(settings) {
    COUNT_KEYS.forEach((key) => {
      countInputs[key].checked = settings[key] === true;
    });

    replaceHomepage.checked = settings.replaceHomepage === true;
    homepageCategories = normaliseHomepageCategories(settings.homepageCategories);
    sidebarPositionInputs.forEach((input) => {
      input.checked = input.value === settings.sidebarPosition;
    });
    chatPositionInputs.forEach((input) => {
      input.checked = input.value === settings.chatPosition;
    });
    hideStories.checked = settings.hideStories === true;
    hideLiveChannels.checked = settings.hideLiveChannels === true;
    hideRecommendedCategories.checked = settings.hideRecommendedCategories === true;
    hideViewersAlsoWatch.checked = settings.hideViewersAlsoWatch === true;
    hideSaveYourStreak.checked = settings.hideSaveYourStreak === true;
    hideTopNavAdFree.checked = settings.hideTopNavAdFree === true;
    hideOfflineChannelBanner.checked = settings.hideOfflineChannelBanner === true;
    hideRecentRecaps.checked = settings.hideRecentRecaps === true;
    autoClaimBonusPoints.checked = settings.autoClaimBonusPoints === true;
    hiddenStreamers = normaliseHiddenStreamers(settings.hiddenStreamers);

    updateMasterCheckbox();
    renderCategoryList();
    renderStreamerList();
  }

  function bindBooleanSetting(input, storageKey, errorTarget = setMessage) {
    input.addEventListener('change', async () => {
      errorTarget('');
      const requestedValue = input.checked;
      input.disabled = true;

      const saved = await saveSettings({ [storageKey]: requestedValue }, errorTarget);

      input.disabled = false;
      if (!saved) input.checked = !requestedValue;
    });
  }

  // Initial state and event handlers.
  async function initialise() {
    const stored = await loadSettings();
    renderSettings(buildCurrentSettings(stored));
  }

  hideAllViewCounts.addEventListener('change', async () => {
    setMessage('');
    const requestedValue = hideAllViewCounts.checked;
    const previous = Object.fromEntries(COUNT_KEYS.map((key) => [key, countInputs[key].checked]));
    const update = Object.fromEntries(COUNT_KEYS.map((key) => [key, requestedValue]));

    COUNT_KEYS.forEach((key) => {
      countInputs[key].checked = requestedValue;
    });
    hideAllViewCounts.indeterminate = false;
    setCountControlsDisabled(true);

    const saved = await saveSettings(update);

    setCountControlsDisabled(false);
    if (!saved) {
      COUNT_KEYS.forEach((key) => {
        countInputs[key].checked = previous[key];
      });
    }
    updateMasterCheckbox();
  });

  COUNT_KEYS.forEach((key) => {
    countInputs[key].addEventListener('change', async () => {
      setMessage('');
      const input = countInputs[key];
      const requestedValue = input.checked;
      input.disabled = true;

      const saved = await saveSettings({ [key]: requestedValue });

      input.disabled = false;
      if (!saved) {
        input.checked = !requestedValue;
      }
      updateMasterCheckbox();
    });
  });

  streamerSearchInput.addEventListener('input', () => {
    visibleStreamerCount = STREAMER_PAGE_SIZE;
    renderStreamerList();
  });

  showMoreStreamers.addEventListener('click', () => {
    const matchCount = matchingStreamers().length;
    visibleStreamerCount = visibleStreamerCount >= matchCount
      ? STREAMER_PAGE_SIZE
      : Math.min(matchCount, visibleStreamerCount + STREAMER_PAGE_SIZE);
    renderStreamerList();
  });

  bindBooleanSetting(replaceHomepage, 'replaceHomepage', setCategoryMessage);
  sidebarPositionInputs.forEach((input) => {
    input.addEventListener('change', async () => {
      if (!input.checked) return;
      const previous = sidebarPositionInputs.find((option) => option !== input);
      const saved = await saveSettings({ sidebarPosition: input.value });
      if (!saved) { input.checked = false; previous.checked = true; }
    });
  });

  chatPositionInputs.forEach((input) => {
    input.addEventListener('change', async () => {
      if (!input.checked) return;
      const previous = chatPositionInputs.find((option) => option !== input);
      const saved = await saveSettings({ chatPosition: input.value });
      if (!saved) { input.checked = false; previous.checked = true; }
    });
  });

  bindBooleanSetting(hideStories, 'hideStories');
  bindBooleanSetting(hideLiveChannels, 'hideLiveChannels');
  bindBooleanSetting(hideRecommendedCategories, 'hideRecommendedCategories');
  bindBooleanSetting(hideViewersAlsoWatch, 'hideViewersAlsoWatch');
  bindBooleanSetting(hideSaveYourStreak, 'hideSaveYourStreak');
  bindBooleanSetting(hideTopNavAdFree, 'hideTopNavAdFree');
  bindBooleanSetting(hideOfflineChannelBanner, 'hideOfflineChannelBanner');
  bindBooleanSetting(hideRecentRecaps, 'hideRecentRecaps');
  bindBooleanSetting(autoClaimBonusPoints, 'autoClaimBonusPoints');

  exportSettings.addEventListener('click', async () => {
    setBackupMessage('');
    exportSettings.disabled = true;

    try {
      const stored = await loadSettings();
      const backup = {
        format: BACKUP_FORMAT,
        schemaVersion: BACKUP_SCHEMA_VERSION,
        extensionVersion: chrome.runtime.getManifest().version,
        exportedAt: new Date().toISOString(),
        settings: buildCurrentSettings(stored)
      };

      const blob = new Blob([`${JSON.stringify(backup, null, 2)}\n`], { type: 'application/json' });
      if (blob.size > BACKUP_MAX_BYTES) {
        setBackupMessage('Settings are too large to export as a restorable backup (16 MiB maximum).', true);
        return;
      }
      downloadBackup(settingsBackupFilename(), blob);
      setBackupMessage('Settings exported.');
    } catch (error) {
      console.error("Purplify: failed to export settings", error);
      setBackupMessage('Could not export settings.', true);
    } finally {
      exportSettings.disabled = false;
    }
  });

  importSettings.addEventListener('click', () => {
    setBackupMessage('');
    importSettingsFile.value = '';
    importSettingsFile.click();
  });

  importSettingsFile.addEventListener('change', async () => {
    const [file] = importSettingsFile.files || [];
    if (!file) return;

    setBackupMessage('');
    importSettings.disabled = true;
    exportSettings.disabled = true;

    try {
      if (file.size > BACKUP_MAX_BYTES) {
        throw new Error('The selected settings file exceeds the 16 MiB backup limit.');
      }

      const parsed = JSON.parse(await file.text());
      const imported = validateImportedSettings(parsed);

      if (!window.confirm('Import these settings and replace your current Purplify settings?')) {
        setBackupMessage('Import cancelled.');
        return;
      }

      await chrome.storage.local.set(imported);
      renderSettings(imported);
      setMessage('');
      setCategoryMessage('');
      setBackupMessage('Settings imported successfully.');
    } catch (error) {
      console.error("Purplify: failed to import settings", error);
      const text = error instanceof SyntaxError
        ? 'The selected file is not valid JSON.'
        : error.message || 'Could not import settings.';
      setBackupMessage(text, true);
    } finally {
      importSettings.disabled = false;
      exportSettings.disabled = false;
      importSettingsFile.value = '';
    }
  });

  categoryForm.addEventListener('submit', async (event) => {
    event.preventDefault();
    setCategoryMessage('');

    const name = categoryNameInput.value.trim();
    if (!name) {
      setCategoryMessage('Enter a Twitch category name.');
      categoryNameInput.focus();
      return;
    }

    const slug = normaliseCategorySlug(categorySlugInput.value, name);
    if (!slug) {
      setCategoryMessage('Enter a valid Twitch category slug or category URL.');
      categorySlugInput.focus();
      return;
    }

    if (homepageCategories.some((entry) => entry.slug === slug)) {
      setCategoryMessage('That category is already in your homepage list.');
      categoryNameInput.select();
      return;
    }

    const submitButton = categoryForm.querySelector('button[type="submit"]');
    submitButton.disabled = true;
    const saved = await updateCategoryList((current) => {
      if (current.some((entry) => entry.slug === slug)) {
        setCategoryMessage('That category is already in your homepage list.');
        return null;
      }
      return [...current, { name, slug }];
    });
    submitButton.disabled = false;
    if (!saved) return;

    categoryNameInput.value = '';
    categorySlugInput.value = '';
    categoryNameInput.focus();
  });

  streamerForm.addEventListener('submit', async (event) => {
    event.preventDefault();
    setMessage('');

    const username = normaliseUsername(streamerInput.value);

    if (!username) {
      setMessage('Enter a Twitch username.');
      streamerInput.focus();
      return;
    }

    if (!isValidUsername(username)) {
      setMessage('Use only letters, numbers and underscores.');
      streamerInput.focus();
      return;
    }

    if (hiddenStreamers.includes(username)) {
      setMessage('That streamer is already hidden.');
      streamerInput.select();
      return;
    }

    const submitButton = streamerForm.querySelector('button[type="submit"]');
    submitButton.disabled = true;
    const saved = await updateStreamerList((current) => {
      if (current.includes(username)) {
        setMessage('That streamer is already hidden.');
        return null;
      }
      return [username, ...current];
    });
    submitButton.disabled = false;
    if (!saved) return;

    visibleStreamerCount = STREAMER_PAGE_SIZE;
    streamerInput.value = '';
    renderStreamerList();
    streamerInput.focus();
  });

  chrome.storage.onChanged.addListener((changes, areaName) => {
    if (areaName !== 'local') return;
    if (changes.homepageCategories) {
      homepageCategories = normaliseHomepageCategories(changes.homepageCategories.newValue);
      renderCategoryList();
    }
    if (changes.hiddenStreamers) {
      hiddenStreamers = normaliseHiddenStreamers(changes.hiddenStreamers.newValue);
      renderStreamerList();
    }
  });

  initialise().catch((error) => {
    console.error("Purplify: popup failed to initialise", error);
    setMessage('Could not load settings.');
    setCategoryMessage('Could not load settings.');
  });
})();
