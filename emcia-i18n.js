(() => {
  const doc = document;
  const arabic = /\p{Script=Arabic}/u;
  const escape = text => text.replace(/[.*+?^$${}()|[\]\\]/g, '\\$&');
  const normalize = text => text.normalize('NFC').replace(/\s+/g, ' ').trim();
  const words = '[\\p{L}\\p{M}]';
  const catalog = window.EMCIA_TRANSLATIONS;
  const byLanguage = new Map();
  const textHistory = new WeakMap();
  const attrHistory = new WeakMap();
  const attrs = ['placeholder', 'title', 'aria-label', 'aria-description', 'aria-valuetext', 'alt', 'label'];
  const exclude = 'script,style,noscript,pre,code,[data-emcia-arabic],[data-emcia-untranslated]';

  function languageCatalog(lang) {
    if (byLanguage.has(lang)) return byLanguage.get(lang);
    const dictionary = new Map();
    const patterns = [];
    for (const [original, fr, en] of catalog) {
      const key = normalize(original);
      const value = lang === 'fr' ? fr : en;
      if (key.includes('⟦…⟧')) {
        const parts = key.split('⟦…⟧');
        if (parts.join('').length >= 14 && parts.length === value.split('⟦…⟧').length) {
          patterns.push([new RegExp('^' + parts.map(escape).join('(.{1,150}?)') + '$', 'u'), value]);
        }
      } else {
        dictionary.set(key, value);
      }
    }
    const alternatives = [...dictionary.keys()].sort((a, b) => b.length - a.length).map(escape);
    const matching = new RegExp('(?<!' + words + ')(?:' + alternatives.join('|') + ')(?!' + words + ')', 'gu');
    const result = {dictionary, patterns, matching};
    byLanguage.set(lang, result);
    return result;
  }

  function translate(value, lang = doc.documentElement.lang, protectedValues) {
    if ((lang !== 'fr' && lang !== 'en') || typeof value !== 'string' || !/[\p{Script=Arabic}،؛؟٪]/u.test(value)) return value;
    if (value.includes('\n')) return value.split('\n').map(line => translate(line, lang, protectedValues)).join('\n');
    const normalized = normalize(value);
    if (protectedValues?.has(normalized)) return value;
    const {dictionary, patterns, matching} = languageCatalog(lang);
    const exact = dictionary.get(normalized);
    const prefix = value.match(/^\s*/)[0], suffix = value.match(/\s*$/)[0];
    if (exact) return prefix + exact + suffix;
    if (normalized.length >= 14) {
      for (const [pattern, target] of patterns) {
        const match = normalized.match(pattern);
        if (!match) continue;
        const pieces = target.split('⟦…⟧');
        return prefix + pieces.map((piece, i) => (i ? translate(match[i], lang, protectedValues) : '') + piece).join('') + suffix;
      }
    }
    const punctuation = {'،':',','؛':';','؟':'?','٪':'%'};
    const interpolate = part => part.replace(matching, key => protectedValues?.has(key) ? key : dictionary.get(key))
      .replace(/[،؛؟٪]/g, mark => punctuation[mark]);
    if (!protectedValues?.size) return prefix + interpolate(normalized) + suffix;
    const protectedInText = [...protectedValues].filter(key => key.length > 2 && normalized.includes(key));
    if (!protectedInText.length) return prefix + interpolate(normalized) + suffix;
    const protect = new RegExp('(' + protectedInText.sort((a, b) => b.length - a.length).map(escape).join('|') + ')', 'gu');
    return prefix + normalized.split(protect).map((part, i) => i % 2 ? part : interpolate(part)).join('') + suffix;
  }

  function translateRecord(record, value, lang, protectedValues) {
    if (!record || record.rendered !== value) {
      if (!arabic.test(value) && !/[،؛؟٪]/u.test(value)) return null;
      record = {source: value, rendered: value};
    }
    record.rendered = translate(record.source, lang, protectedValues);
    return record;
  }

  function translateNode(node, lang, protectedValues) {
    if (!node.parentElement || node.parentElement.closest(exclude + ',textarea,[contenteditable]')) return;
    const value = node.data;
    const record = translateRecord(textHistory.get(node), value, lang, protectedValues);
    if (!record) return;
    const option = node.parentElement.closest('option');
    if (option && !option.hasAttribute('value') && record.rendered !== value) {
      option.value = option.value;
    }
    textHistory.set(node, record);
    if (record.rendered !== value) node.data = record.rendered;
  }

  function translateAttributes(element, lang, protectedValues) {
    if (element.closest(exclude)) return;
    const records = attrHistory.get(element) || {};
    for (const attr of attrs) {
      const value = element.getAttribute(attr);
      if (value === null) continue;
      const record = translateRecord(records[attr], value, lang, protectedValues);
      if (!record) continue;
      records[attr] = record;
      if (record.rendered !== value) element.setAttribute(attr, record.rendered);
    }
    if (Object.keys(records).length) attrHistory.set(element, records);
  }

  function localize(root, lang = doc.documentElement.lang, userText = true) {
    if (!root) return;
    const values = userText ? window.EMCIA_I18N.protectedValues?.() : undefined;
    if (root.nodeType === Node.TEXT_NODE) {
      translateNode(root, lang, values);
      return;
    }
    if (!root.querySelectorAll) return;
    const selector = attrs.map(attr => '[' + attr + ']').join(',');
    if (root.matches?.(selector)) translateAttributes(root, lang, values);
    for (const element of root.querySelectorAll(selector)) translateAttributes(element, lang, values);
    const text = doc.createTreeWalker(root, NodeFilter.SHOW_TEXT);
    while (text.nextNode()) translateNode(text.currentNode, lang, values);
  }

  window.EMCIA_I18N = {translate, localize};
  doc.addEventListener('DOMContentLoaded', () => {
    const observer = new MutationObserver(records => {
      if (!doc.body) return;
      if (records.some(record => record.target === doc.documentElement)) {
        localize(doc.body);
        return;
      }
      const lang = doc.documentElement.lang;
      if (lang === 'ar') return;
      const roots = new Set();
      for (const record of records) {
        if (record.type === 'childList') {
          for (const node of record.addedNodes) if (node.isConnected) roots.add(node);
        } else if (record.target.isConnected) {
          roots.add(record.target);
        }
      }
      for (const root of roots) localize(root, lang);
    });
    observer.observe(doc.body, {subtree:true, childList:true, characterData:true, attributes:true, attributeFilter:attrs});
    observer.observe(doc.documentElement, {attributes:true, attributeFilter:['lang']});
    localize(doc.body);
  });
})();
