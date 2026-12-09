/* 12A7 Original Edition — page loading and same-site navigation transitions. */
(function () {
  'use strict';
  var loader = document.getElementById('a7-page-loader');
  if (!loader || window.__A7_PAGE_LOADER__) return;
  window.__A7_PAGE_LOADER__ = true;

  var caption = loader.querySelector('.a7-loader-caption');
  function updateCaption(pathname) {
    var isArticlePage = /(?:^|\/)baiviet\.html$/i.test(pathname || window.location.pathname);
    if (caption) caption.textContent = isArticlePage ? 'ĐANG TẢI BÀI VIẾT' : 'ĐANG TẢI TRANG';
    loader.setAttribute('aria-label', isArticlePage ? 'Đang tải bài viết 12A7' : 'Đang tải Cổng thông tin lớp 12A7');
  }
  updateCaption(window.location.pathname);

  var startedAt = Date.now();
  var MIN_VISIBLE_MS = 680;
  var MAX_VISIBLE_MS = 4800;
  var hideTimer = null;
  var fallbackTimer = null;

  function show() {
    window.clearTimeout(hideTimer);
    loader.style.display = 'flex';
    loader.classList.remove('a7-loader-leaving');
    loader.classList.add('a7-loader-visible');
    loader.setAttribute('aria-hidden', 'false');
  }

  function hide(immediate) {
    var wait = immediate ? 0 : Math.max(0, MIN_VISIBLE_MS - (Date.now() - startedAt));
    window.clearTimeout(hideTimer);
    hideTimer = window.setTimeout(function () {
      loader.classList.add('a7-loader-leaving');
      loader.classList.remove('a7-loader-visible');
      loader.setAttribute('aria-hidden', 'true');
      window.setTimeout(function () {
        if (loader.classList.contains('a7-loader-leaving')) loader.style.display = 'none';
      }, 410);
    }, wait);
  }

  // The initial overlay is already visible in markup to prevent a white flash.
  show();
  fallbackTimer = window.setTimeout(function () { hide(true); }, MAX_VISIBLE_MS);

  if (document.readyState === 'complete') {
    window.clearTimeout(fallbackTimer);
    hide(false);
  } else {
    window.addEventListener('load', function () {
      window.clearTimeout(fallbackTimer);
      hide(false);
    }, { once: true });
  }

  // Show the same loader briefly before following ordinary same-site links.
  document.addEventListener('click', function (event) {
    if (event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    var anchor = event.target && event.target.closest ? event.target.closest('a[href]') : null;
    if (!anchor || anchor.hasAttribute('download') || anchor.target && anchor.target.toLowerCase() !== '_self' || anchor.hasAttribute('data-no-loader')) return;
    var rawHref = anchor.getAttribute('href');
    if (!rawHref || rawHref.charAt(0) === '#' || /^\s*(javascript:|mailto:|tel:)/i.test(rawHref)) return;
    var destination;
    try { destination = new URL(rawHref, window.location.href); } catch (_) { return; }
    if (destination.origin !== window.location.origin) return;
    if (destination.pathname === window.location.pathname && destination.search === window.location.search) return;
    event.preventDefault();
    updateCaption(destination.pathname);
    show();
    window.setTimeout(function () { window.location.assign(destination.href); }, 105);
  }, true);

  // A BFCache-restored page is already ready; never leave the overlay covering it.
  window.addEventListener('pageshow', function (event) {
    if (event.persisted) {
      window.clearTimeout(fallbackTimer);
      window.clearTimeout(hideTimer);
      loader.classList.remove('a7-loader-visible', 'a7-loader-leaving');
      loader.setAttribute('aria-hidden', 'true');
      loader.style.display = 'none';
    }
  });
})();
