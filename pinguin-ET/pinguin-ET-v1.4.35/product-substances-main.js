// MAIN-world copy of product-substances.js, kept identical below this header (see tests).
// Chrome injects one file path only once per frame, even when the manifest lists it
// for different worlds, so the MAIN world needs its own file.
(() => {
  'use strict';
  if (globalThis.PGETProductSubstances) return;
  const rules = [
    ['DHEA', /(?<![\p{L}\p{N}])(?:d\s*\.?\s*h\s*\.?\s*e\s*\.?\s*a|dehydroepiandrosterone?|дег[іи]дроеп[іи]андростерон(?:у|а|ом|і|е)?|дегидроэпиандростерон(?:а|у|ом|е)?|prasterone?|прастерон(?:у|а|ом|і|е)?)(?![\p{L}\p{N}])/iu],
    ['Амігдалін', /(?<![\p{L}\p{N}])(?:amygdalin|amigdalin|amegdalin|ам[іие]гдал[іи]н(?:у|а|ом|і|е)?)(?![\p{L}\p{N}])/iu],
    ['Чистотіл', /(?<![\p{L}\p{N}])(?:чистот[іие]л(?:у|а|ом|і|е|я|ю|ем|ь)?|чистот[оі]л(?:у|а|ом|і|е)?|chelidonium(?:\s+majus)?|greater\s+celandine)(?![\p{L}\p{N}])/iu],
  ];
  // Same semantic boundaries as the V6 rich-editor document text. Inert template:
  // never attach user HTML to the live DOM, and ignore attributes and script/style.
  const blockTags = new Set('p div h1 h2 h3 h4 h5 h6 blockquote li ul ol pre hr br table tr td th caption section article'.split(' '));
  function htmlText(value) {
    const template = document.createElement('template');
    template.innerHTML = String(value ?? '');
    const parts = [];
    function walk(node) {
      if (node.nodeType === 3) { parts.push(node.nodeValue || ''); return; }
      if (node.nodeType !== 1 || /^(script|style|template|noscript)$/i.test(node.localName)) return;
      const block = blockTags.has(node.localName);
      if (block) parts.push(' ');
      for (const child of node.childNodes) walk(child);
      if (block) parts.push(' ');
    }
    for (const node of template.content.childNodes) walk(node);
    return parts.join('').replace(/\s+/gu, ' ').trim();
  }
  function find(value, html = false) {
    const source = html ? htmlText(value) : String(value ?? '');
    const normalized = source.normalize('NFKC').replace(/[\u00ad\u200b-\u200d\u2060\ufeff]/gu, '');
    return rules.filter(([, re]) => re.test(normalized)).map(([label]) => label);
  }
  function stats(value, html = true) {
    const text = html ? htmlText(value) : String(value ?? '');
    const words = typeof Intl.Segmenter === 'function'
      ? [...new Intl.Segmenter('uk', {granularity:'word'}).segment(text)].filter(part=>part.isWordLike).length
      : text.trim() ? text.trim().split(/\s+/u).length : 0;
    return `${[...text].length} символів · ${words} слів`;
  }
  const formSelector = 'form[action], [data-type="form"][data-href]';
  // article is the product card, price is its variant with composition fields.
  function isProductForm(node) {
    const raw = node?.getAttribute?.('action') || node?.getAttribute?.('data-href') || '';
    const args = new URLSearchParams(raw.split('/p/run/').at(-1));
    return args.get('a[name]') === 'rowSave' && ['article','price'].includes(args.get('a[table]')) &&
      ['insert','update'].includes(args.get('a[action]'));
  }
  function productRoot(node) {
    let result = null;
    for (let current=node?.closest?.(formSelector); current; current=current.parentElement?.closest(formSelector)) {
      if (isProductForm(current)) result=current;
    }
    return result;
  }
  function isContentField(input) {
    if (!input.matches('textarea, input:not([type]), input[type="text"]')) return false;
    if (input.disabled || !input.matches('[name], [data-name], textarea[data-addon="editor"]')) return false;
    const name = input.getAttribute('name') || input.getAttribute('data-name') || '';
    // Product article text, translated text, and custom composition properties.
    // Skip identifiers, filters, slugs, URLs and non-content inputs.
    if (/(?:^|[\[_.-])(?:id|extid|localid|sku|code|barcode|vendorcode|slug|url|href|alias|search|filter|password|login|email|price|quantity|stock)(?:$|[\]_.-])/iu.test(name) ||
      /^(?:id|extid|local_id|vendor_code|offer_ids|etalon_id|product_url|stock_quantity|nameSlug|nameUrl|searchString)$/iu.test(name)) return false;
    return !input.closest('[data-pget-rich-toolbar], [data-pget-banned-summary]');
  }
  function isHtmlField(input) {
    return input.matches('textarea[data-addon="editor"]') || !!input.previousElementSibling?.matches('.pell') ||
      (input.matches('textarea') && /<\/?[a-z][^>]*>/i.test(input.value));
  }
  function violations(root, overrides = new Map()) {
    if (!root) return [];
    return [...root.querySelectorAll('input,textarea')].filter(isContentField).flatMap(input => {
      const value = overrides.has(input) ? overrides.get(input) : input.value;
      const hits = find(value, isHtmlField(input) || (input.matches('textarea') && /<\/?[a-z][^>]*>/i.test(value)));
      return hits.length ? [{input,hits}] : [];
    });
  }
  globalThis.PGETProductSubstances = Object.freeze({find, htmlText, stats, isProductForm, productRoot, violations, formSelector});
})();
