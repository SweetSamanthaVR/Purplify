/*
 * Purplify
 * Copyright (c) 2026 SweetSamanthaVR
 * SPDX-License-Identifier: MIT
 */

(() => {
  'use strict';

  const EVENT_NAME = 'stc:navigate';

  document.addEventListener(EVENT_NAME, (event) => {
    const requestedHref = event?.detail?.href;
    if (typeof requestedHref !== 'string' || !requestedHref.startsWith('/')) return;

    const target = new URL(requestedHref, location.origin);
    if (target.origin !== location.origin) return;

    const nextUrl = `${target.pathname}${target.search}${target.hash}`;
    if (`${location.pathname}${location.search}${location.hash}` === nextUrl) return;

    // Execute in Twitch's page context so its History API wrappers can observe
    // the navigation. Dispatch popstate for compatible routers as an additional
    // signal; it is not a guarantee against future Twitch router changes.
    history.pushState(history.state, '', nextUrl);
    window.dispatchEvent(new PopStateEvent('popstate', { state: history.state }));
  });
})();
