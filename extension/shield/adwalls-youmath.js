// Lifted from Search (github.com/driceroland/Search at 258ef5b), AdWalls.swift lines 91-158,
// by scripts/lift_search.py. Copyright (c) 2026 Office Commun, MIT License (see
// LICENSES/search.txt). Edit lift_search.py, not this file.
(function () {
  'use strict';
  var hosts = ["youmath.it"], here = location.hostname;
  if (!hosts.some(function (h) { return here === h || here.slice(-h.length - 1) === '.' + h; })) return;
  var apply = Reflect.apply, define = Object.defineProperty;
  var answered = ["https://htlb.casalemedia.com/openrtb/pbjs","https://fastlane.rubiconproject.com/a/api/fastlane.json","https://eus.rubiconproject.com/usync.html"];
  function tested(u) {
    try {
      var url = String(new URL(u, location.href));
      return answered.some(function (a) { return url.indexOf(a) === 0; });
    } catch (e) { return false; }
  }
  if (answered.length) {
    try {
      var fetch = window.fetch;
      if (typeof fetch === 'function') {
        window.fetch = ({ fetch(input, init) {
          var u = typeof input === 'string' || input instanceof URL ? input : input && input.url;
          if (u && tested(u)) return Promise.resolve(new Response('', { status: 200, statusText: 'OK' }));
          return apply(fetch, this, arguments);
        } }).fetch;
      }
    } catch (e) {}
    try {
      var X = XMLHttpRequest.prototype, open = X.open, send = X.send, asked = new WeakMap();
      X.open = ({ open(method, u) {
        if (tested(u)) asked.set(this, String(new URL(u, location.href))); else asked.delete(this);
        return apply(open, this, arguments);
      } }).open;
      X.send = ({ send() {
        var u = asked.get(this);
        if (!u) return apply(send, this, arguments);
        var request = this;
        define(request, 'readyState', { value: 4 });
        define(request, 'status', { value: 200 });
        define(request, 'statusText', { value: 'OK' });
        define(request, 'responseText', { value: '' });
        define(request, 'response', { value: '' });
        define(request, 'responseURL', { value: u });
        setTimeout(function () {
          request.dispatchEvent(new Event('readystatechange'));
          request.dispatchEvent(new ProgressEvent('load'));
          request.dispatchEvent(new ProgressEvent('loadend'));
        }, 0);
      } }).send;
    } catch (e) {}
  }
  if (true) {
    // googletag as gpt.js leaves it, whoever sets it and when.
    try {
      if (!Object.prototype.hasOwnProperty.call(window, 'googletag')) {
        var tag;
        var version = ({ getVersion() { return ''; } }).getVersion;
        var fill = function (v) {
          try { if (v && typeof v === 'object' && typeof v.getVersion !== 'function') v.getVersion = version; } catch (e) {}
          return v;
        };
        define(window, 'googletag', {
          get: function () { return tag; },
          set: function (v) { tag = fill(v); },
          enumerable: true, configurable: true
        });
      }
    } catch (e) {}
    // adsbygoogle as an empty queue: pushed to, never read.
    try { if (window.adsbygoogle === undefined) window.adsbygoogle = []; } catch (e) {}
  }
})();
