/* zimview.js — Zim Gateway: просмотрщик блокнотов Zim Wiki (только чтение).
 * SPDX-License-Identifier: GPL-2.0-or-later (см. LICENSE).
 *
 * Разметка реализована по официальному парсеру Zim: zim/formats/wiki.py.
 * Файл работает и в браузере, и в node (для тестов).
 */
(function (global) {
  'use strict';

  /* ============================== язык ================================= */

  // Язык интерфейса: ru / en. Выбирается в меню вьюера, по умолчанию — из ?lang=... или языка браузера.
  let LANG = 'ru';
  let COLLATOR = new Intl.Collator('ru', { numeric: true, sensitivity: 'base' });

  const TEXT = {
    ru: {
      copy: 'Скопировать',
      expand: 'Развернуть',
      pathOnComputer: 'Путь на компьютере, а не файл блокнота: {href}',
      pageNotFoundTitle: 'Страница не найдена: {name}',
      favorites: 'Избранное',
      recent: 'Недавние',
      contents: 'Содержание',
      pageNotFoundInIndex: 'Страница не найдена в индексе',
      created: 'создано',
      modified: 'изменено',
      sizeUnits: [' Б', ' КБ', ' МБ'],
      decimalComma: true,
      noSuchPage: 'нет такой страницы',
      pageNotFound: 'Страница не найдена',
      pageNotFoundHint: 'Возможно, страница была переименована или ещё не синхронизирована через git.',
      toContents: 'К содержанию блокнота',
      loading: 'Загрузка…',
      openFailed: 'Не удалось открыть страницу',
      checkServer: 'Проверьте, что сервер запущен в папке блокнота.',
      emptyNotebook: 'Блокнот пуст',
      emptyNotebookHint: 'В выбранной папке не найдено ни одной страницы <code>.txt</code>.',
      pageOne: 'страница',
      pageFew: 'страницы',
      pageMany: 'страниц',
      refreshed: 'Обновлено: {count} стр.',
      found: 'Найдено: {count}',
      searchInText: 'Искать «{query}» в тексте страниц',
      fullTextSearch: 'Полнотекстовый поиск',
      foundInText: 'Найдено в тексте: {count}',
      copied: 'Скопировано',
      copyFailed: 'Не удалось скопировать',
      toc: 'Оглавление',
      themeAuto: 'авто',
      themeLight: 'светлая',
      themeDark: 'тёмная',
      theme: 'Тема',
      themeSet: 'Тема: {theme}',
      textSize: 'Размер текста',
      textSizeSet: 'Размер: {size} px',
      removeFavorite: 'Убрать из избранного',
      addFavorite: 'В избранное',
      removedFavorite: 'Убрано из избранного',
      addedFavorite: 'Добавлено в избранное',
      refreshNotebook: 'Обновить блокнот',
      afterGitPull: 'после git pull',
      notebookContents: 'Содержание блокнота',
      language: 'Язык',
      about: 'О программе',
      menu: 'Меню',
      aboutP1: 'Просмотрщик блокнотов <b>Zim Wiki</b> для телефона. Только чтение: никакой правки и синхронизации — для этого есть Zim на компьютере и git.',
      aboutP2: 'Понимает родную разметку Zim: заголовки, списки и чекбоксы, таблицы, блоки кода с подсветкой, картинки и вложения, ссылки между страницами.',
      aboutNotebook: 'Блокнот: {name} · страниц: {count}',
      aboutVersion: 'Версия {version}',
      imageNotFound: 'Изображение не найдено: ',
      startFailed: 'Не удалось запустить вьюер',
      startFailedHint: 'Откройте страницу через <code>tools/zimserve.py</code> — он отдаёт индекс блокнота.',
      searchPlaceholder: 'Поиск по страницам…',
      close: 'Закрыть',
    },
    en: {
      copy: 'Copy',
      expand: 'Expand',
      pathOnComputer: 'Path on the computer, not a notebook file: {href}',
      pageNotFoundTitle: 'Page not found: {name}',
      favorites: 'Favorites',
      recent: 'Recent',
      contents: 'Contents',
      pageNotFoundInIndex: 'Page not found in the index',
      created: 'created',
      modified: 'modified',
      sizeUnits: [' B', ' KB', ' MB'],
      decimalComma: false,
      noSuchPage: 'no such page',
      pageNotFound: 'Page not found',
      pageNotFoundHint: 'The page may have been renamed, or it has not been synced via git yet.',
      toContents: 'Go to notebook contents',
      loading: 'Loading…',
      openFailed: 'Could not open the page',
      checkServer: 'Check that the server is running in the notebook folder.',
      emptyNotebook: 'The notebook is empty',
      emptyNotebookHint: 'No <code>.txt</code> pages were found in the selected folder.',
      pageOne: 'page',
      pageFew: 'pages',
      pageMany: 'pages',
      refreshed: 'Refreshed: {count} pages',
      found: 'Found: {count}',
      searchInText: 'Search “{query}” in page text',
      fullTextSearch: 'Full-text search',
      foundInText: 'Found in text: {count}',
      copied: 'Copied',
      copyFailed: 'Could not copy',
      toc: 'Table of contents',
      themeAuto: 'auto',
      themeLight: 'light',
      themeDark: 'dark',
      theme: 'Theme',
      themeSet: 'Theme: {theme}',
      textSize: 'Text size',
      textSizeSet: 'Size: {size} px',
      removeFavorite: 'Remove from favorites',
      addFavorite: 'Add to favorites',
      removedFavorite: 'Removed from favorites',
      addedFavorite: 'Added to favorites',
      refreshNotebook: 'Refresh notebook',
      afterGitPull: 'after git pull',
      notebookContents: 'Notebook contents',
      language: 'Language',
      about: 'About',
      menu: 'Menu',
      aboutP1: 'A viewer for <b>Zim Wiki</b> notebooks on your phone. Read-only: no editing or syncing — use Zim on the desktop and git for that.',
      aboutP2: 'Understands native Zim markup: headings, lists and checkboxes, tables, syntax-highlighted code blocks, images and attachments, links between pages.',
      aboutNotebook: 'Notebook: {name} · pages: {count}',
      aboutVersion: 'Version {version}',
      imageNotFound: 'Image not found: ',
      startFailed: 'Could not start the viewer',
      startFailedHint: 'Open the page via <code>tools/zimserve.py</code> — it serves the notebook index.',
      searchPlaceholder: 'Search pages…',
      close: 'Close',
    },
  };

  function setLang(lang) {
    LANG = lang === 'en' ? 'en' : 'ru';
    COLLATOR = new Intl.Collator(LANG, { numeric: true, sensitivity: 'base' });
  }

  /** Строка интерфейса по ключу; {name} подставляется из vars. */
  function t(key, vars) {
    const table = TEXT[LANG] || TEXT.ru;
    let value = table[key];
    if (value === undefined) value = TEXT.ru[key];
    if (value === undefined) return key;
    if (typeof value !== 'string') return value;
    if (!vars) return value;
    return value.replace(/\{(\w+)\}/g, (match, name) => (vars[name] !== undefined ? String(vars[name]) : match));
  }

  /* ============================== утилиты ============================== */

  const ESC_MAP = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };

  function esc(value) {
    return String(value == null ? '' : value).replace(/[&<>"']/g, (ch) => ESC_MAP[ch]);
  }

  function encodePath(path) {
    return String(path).split('/').map(encodeURIComponent).join('/');
  }

  /** Разбирает путь с учётом и «/», и «\» (блокноты, сделанные в Windows). */
  function normalizePath(path) {
    const out = [];
    for (const segment of String(path).split(/[\\/]+/)) {
      if (!segment || segment === '.') continue;
      if (segment === '..') out.pop();
      else out.push(segment);
    }
    return out.join('/');
  }

  function decodeSafe(value) {
    try { return decodeURIComponent(value); } catch (err) { return value; }
  }

  function pageHash(name, anchor) {
    const tail = anchor ? '#' + encodeURIComponent(anchor) : '';
    return '#/' + encodeURI(name).replace(/[#?]/g, (ch) => (ch === '#' ? '%23' : '%3F')) + tail;
  }

  /** Zim хранит пробелы в именах файлов как подчёркивания, а показывает — пробелами. */
  function displayName(name) {
    return String(name == null ? '' : name).replace(/_/g, ' ');
  }

  /** Текст заголовка без разметки — для оглавления и поиска. */
  function stripMarkup(text) {
    return String(text)
      .replace(/\{\{[^}]*\}\}/g, '')
      .replace(/\[\[(?:[^\]|]*\|)?([^\]]*)\]\]/g, '$1')
      .replace(/''([^']*)''/g, '$1')
      .replace(/[_^]\{([^}]*)\}/g, '$1')
      .replace(/\*\*|~~|\/\/|__/g, '')
      .trim();
  }

  /* ========================= разметка Zim (inline) ===================== */

  const BULLET_RE = /^(\t*)([*\u2022]|\[[ *x><]\]|\d+\.|[a-zA-Z]\.)[ \t]+(.*)$/;

  /** Пути к файлам: /abs, ./rel, ../rel, ~/home, X:\win */
  const PATH_REF_RE = /^(\/|\.\.?[\\/]|~.*[\\/]|[A-Za-z]:[\\/])/;

  const INLINE_RULES = [
    { kind: 'url', re: /(?:(?:https?|ftp|file|ssh|sftp):\/\/|mailto:)[^\s<>"'`]+/gi, pre: 0 },
    // как в Zim: \[\[(?!\[)(.*?)\]\] — внутренние [ ] допустимы ([[~/.local/[app].desktop]])
    { kind: 'link', re: /\[\[(?!\[)([^\n]*?)\]\]/g, pre: 0 },
    { kind: 'anchor', re: /\{\{id:\s*([\w-]+)\s*\}\}/g, pre: 0 },
    { kind: 'image', re: /\{\{([^{}]*?)\}\}/g, pre: 0 },
    { kind: 'tag', re: /(^|[\s(\[{>«"'])@([\w][\w.-]*)/gm, pre: 1 },
    { kind: 'italic', re: /\/\/(?!\/)([^\n]*?[^:])\/\//g, pre: 0 },
    { kind: 'strong', re: /\*\*(?!\*)([^\n]*?)\*\*/g, pre: 0 },
    { kind: 'mark', re: /__(?!_)([^\n]*?)__/g, pre: 0 },
    { kind: 'sub', re: /_\{(?!~)([^\n]+?)\}/g, pre: 0 },
    { kind: 'sup', re: /\^\{(?!~)([^\n]+?)\}/g, pre: 0 },
    { kind: 'strike', re: /~~(?!~)([^\n]+?)~~/g, pre: 0 },
    { kind: 'verb', re: /''(?!')([^\n]+?)''/g, pre: 0 },
  ];

  const SCHEME_RE = /^(?:https?|ftps?|sftp|ssh|file|mailto|tel|news|irc|xmpp|magnet|data):/i;
  const INTERWIKI_RE = /^[a-z][\w.-]*\?/i;

  function isExternalUrl(href) {
    return SCHEME_RE.test(href);
  }

  /** Ссылка [[...]]: тип, адрес. */
  function splitLink(spec) {
    const text = String(spec).trim();
    const bar = text.indexOf('|');
    if (bar < 0) return { href: text, label: null };
    return { href: text.slice(0, bar).trim(), label: text.slice(bar + 1).trim() || null };
  }

  /** Разрешение [[...]] в имя страницы блокнота. */
  function resolvePageRef(href, ctx) {
    const current = ctx.pageName || '';

    // Имя на диске может содержать «_» там, где в ссылке пробел
    const lookup = (name) => {
      if (ctx.find) {
        const hit = ctx.find(name);
        if (hit) return hit;
      }
      return ctx.pages && ctx.pages.has(name) ? name : null;
    };

    if (!href) return '';

    if (href.startsWith('+')) {
      const target = current + ':' + href.slice(1).replace(/^:/, '').trim();
      return lookup(target) || target;
    }
    if (href.startsWith(':') || href.startsWith('/') || href.startsWith('\\')) {
      const target = href.replace(/^[:\/\\]+/, '').replace(/[\\/]/g, ':');
      return lookup(target) || target;
    }

    if (href.startsWith('./') || href.startsWith('../')) {
      const segments = current.split(':');
      segments.pop();                       // отбрасываем имя самой страницы
      for (const part of href.split(/[\\/]+/)) {
        if (!part || part === '.') continue;
        if (part === '..') segments.pop();
        else segments.push(part);
      }
      const target = segments.join(':');
      return lookup(target) || target;
    }

    // Ссылка с пространством имён считается абсолютной
    if (href.indexOf(':') >= 0) return lookup(href) || href;

    // Zim ищет страницу «на том же уровне или выше»
    const base = current.split(':');
    base.pop();
    for (let i = base.length; i >= 0; i--) {
      const candidate = base.slice(0, i).concat(href).join(':');
      const found = lookup(candidate);
      if (found) return found;
    }
    return base.concat(href).join(':');
  }

  function renderUrl(raw) {
    let url = raw;
    let tail = '';
    while (url.length && /[.,;:!?»«"')\]]/.test(url[url.length - 1])) {
      const ch = url[url.length - 1];
      if (ch === ')' && (url.match(/\(/g) || []).length >= (url.match(/\)/g) || []).length) break;
      tail = ch + tail;
      url = url.slice(0, -1);
    }
    return `<a class="ext" href="${esc(url)}" target="_blank" rel="noopener">${esc(url)}</a>${esc(tail)}`;
  }

  function renderLink(spec, ctx) {
    const { href, label } = splitLink(spec);
    if (!href) return '';

    const labelHtml = label ? inlineToHtml(label, ctx) : null;

    if (isExternalUrl(href)) {
      return `<a class="ext" href="${esc(href)}" target="_blank" rel="noopener">${labelHtml || esc(href)}</a>`;
    }
    if (INTERWIKI_RE.test(href)) {
      return `<span class="ext-link" title="interwiki: ${esc(href)}">${labelHtml || esc(href)}</span>`;
    }

    // [[Страница#якорь]] — якорь отдельно от имени страницы
    const cut = href.indexOf('#');
    const pagePart = cut >= 0 ? href.slice(0, cut) : href;
    const anchor = cut >= 0 ? decodeSafe(href.slice(cut + 1)) : '';

    // Zim считает путём всё, что начинается с /, ./, ../, ~/ или X:\ (zim/parse/links.py: is_path_re)
    if (PATH_REF_RE.test(href)) {
      const text = labelHtml || esc(href);
      // Абсолютные пути компьютера и ~/ — в блокноте их нет, сделаем справкой
      if (/^(\/|~|[A-Za-z]:[\\/])/.test(href)) {
        return `<span class="filepath" title="${esc(t('pathOnComputer', { href }))}">${text}</span>`;
      }
      const url = resolveResource(href, ctx);
      // .txt рядом со страницей — это её исходник, покажем страницу, а не сырой файл
      const rel = resourcePath(href, ctx);
      if (/\.txt$/i.test(rel)) {
        const asPage = rel.replace(/\.txt$/i, '').replace(/\//g, ':');
        const hit = ctx.find ? ctx.find(asPage) : (ctx.pages && ctx.pages.has(asPage) ? asPage : null);
        if (hit) return `<a class="ilink" href="${esc(pageHash(hit))}">${text}</a>`;
      }
      return `<a class="file" href="${esc(url)}" target="_blank" rel="noopener" title="${esc(href)}">${text}</a>`;
    }

    const target = resolvePageRef(pagePart, ctx);
    const exists = ctx.find ? !!ctx.find(target) : !!(ctx.pages && ctx.pages.has(target));
    const cls = exists ? 'ilink' : 'ilink missing';
    const title = exists ? '' : ` title="${esc(t('pageNotFoundTitle', { name: displayName(target) }))}"`;
    return `<a class="${cls}" href="${esc(pageHash(target, anchor))}"${title}>${labelHtml || esc(displayName(target))}</a>`;
  }

  function parseImageSpec(spec) {
    let src = String(spec);
    let alt = null;
    const bar = src.indexOf('|');
    if (bar >= 0) { alt = src.slice(bar + 1).trim(); src = src.slice(0, bar); }

    const options = {};
    const query = src.indexOf('?');
    if (query > 0) {
      const raw = src.slice(query + 1);
      src = src.slice(0, query);
      for (const pair of raw.split('&')) {
        const eq = pair.indexOf('=');
        if (eq < 0) continue;
        let value = pair.slice(eq + 1);
        try { value = decodeURIComponent(value); } catch (err) { /* оставляем как есть */ }
        options[pair.slice(0, eq).toLowerCase()] = value;
      }
    }
    return { src: src.trim(), alt: alt || null, options };
  }

  /** Вложения Zim лежат в папке страницы: Page/Page.txt + Page/файл.png,
   *  поэтому «./x» — это Page/x, а «../x» — рядом с файлом страницы. */
  /** Путь файла относительно корня блокнота (вложения лежат рядом с .txt страницы). */
  function resourcePath(src, ctx) {
    if (/^[a-z][a-z0-9+.-]*:/i.test(src) || src.startsWith('//')) return src;
    const pageBase = ctx.pageBase != null ? ctx.pageBase : (ctx.pageDir || '');
    const absolute = src.startsWith('/') || src.startsWith('\\');
    return absolute
      ? normalizePath(src)
      : normalizePath((pageBase ? pageBase + '/' : '') + src);
  }

  function resolveResource(src, ctx) {
    const rel = resourcePath(src, ctx);
    if (/^[a-z][a-z0-9+.-]*:/i.test(rel) || rel.startsWith('//')) return rel;
    return ctx.base + encodePath(rel);
  }

  function cssSize(value) {
    const text = String(value).trim();
    return /^\d+(?:\.\d+)?$/.test(text) ? text + 'px' : text;
  }

  const FILE_ICON = '<svg class="ico" viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8z"/><path d="M14 3v5h5"/></svg>';

  function renderImage(spec, ctx) {
    const { src, alt, options } = parseImageSpec(spec);
    if (!src) return '';

    const url = resolveResource(src, ctx);
    const clean = src.split(/[?#]/)[0];
    const isImage = /^data:image\//i.test(url) || /\.(png|jpe?g|gif|svg|webp|bmp|ico|avif)$/i.test(clean);

    if (!isImage) {
      return `<a class="file" href="${esc(url)}" target="_blank" rel="noopener">${FILE_ICON}<span>${esc(alt || src)}</span></a>`;
    }

    let style = '';
    if (options.width) style += `width:${cssSize(options.width)};`;
    if (options.height) style += `height:${cssSize(options.height)};`;

    const img = `<img src="${esc(url)}" alt="${esc(alt || '')}" loading="lazy" decoding="async"${style ? ` style="${esc(style)}"` : ''}>`;
    const linked = options.href
      ? `<a href="${esc(resolveResource(options.href, ctx))}" target="_blank" rel="noopener">${img}</a>`
      : img;

    return `<span class="img-wrap">${linked}</span>`;
  }

  /** Инлайн-разметка → HTML. */
  function inlineToHtml(text, ctx) {
    const source = String(text == null ? '' : text);
    let out = '';
    let pos = 0;
    let guard = 0;

    while (pos < source.length && guard++ < 20000) {
      let best = null;
      for (const rule of INLINE_RULES) {
        rule.re.lastIndex = pos;
        const match = rule.re.exec(source);
        if (!match) continue;
        if (!best || match.index < best.match.index) best = { rule, match };
      }
      if (!best) break;

      const { rule, match } = best;
      const start = match.index;
      if (start > pos) out += esc(source.slice(pos, start));

      let html = '';
      switch (rule.kind) {
        case 'url': html = renderUrl(match[0]); break;
        case 'link': html = renderLink(match[1], ctx); break;
        case 'anchor': html = `<span class="anchor" id="a-${esc(match[1])}"></span>`; break;
        case 'image': html = renderImage(match[1], ctx); break;
        case 'tag': html = esc(match[1]) + `<span class="tag">@${esc(match[2])}</span>`; break;
        case 'italic': html = `<em>${inlineToHtml(match[1], ctx)}</em>`; break;
        case 'strong': html = `<strong>${inlineToHtml(match[1], ctx)}</strong>`; break;
        case 'mark': html = `<mark class="mark">${inlineToHtml(match[1], ctx)}</mark>`; break;
        case 'sub': html = `<sub>${inlineToHtml(match[1], ctx)}</sub>`; break;
        case 'sup': html = `<sup>${inlineToHtml(match[1], ctx)}</sup>`; break;
        case 'strike': html = `<s>${inlineToHtml(match[1], ctx)}</s>`; break;
        case 'verb': html = `<code class="verb">${esc(match[1])}</code>`; break;
        default: html = esc(match[0]); break;
      }

      out += html;
      pos = start + match[0].length;
    }

    if (pos < source.length) out += esc(source.slice(pos));
    return out;
  }

  /* ========================= разметка Zim (блоки) ====================== */

  function stripIndent(line, indent) {
    let count = 0;
    while (count < indent && line[count] === '\t') count++;
    return line.slice(count);
  }

  function prepareLine(line) {
    return line.replace(/^((?: {4})+)/, (spaces) => '\t'.repeat(spaces.length / 4));
  }

  function parseParams(text) {
    const out = {};
    const re = /([\w-]+)=("(?:[^"]|"")*"|\S*)/g;
    let match;
    while ((match = re.exec(text))) {
      let value = match[2];
      if (value.startsWith('"') && value.length > 1) value = value.slice(1, -1).replace(/""/g, '"');
      out[match[1].toLowerCase()] = value;
    }
    return out;
  }

  function parseObject(header, body) {
    const match = /^([\w.+-]+)[ \t]*:[ \t]*(.*)$/.exec(header);
    if (!match) return { type: 'pre', text: body };

    const kind = match[1].toLowerCase();
    const params = parseParams(match[2]);

    if (kind === 'code') {
      return {
        type: 'code',
        lang: params.lang || params.language || '',
        linenumbers: params.linenumbers || '',
        text: body,
      };
    }
    if (kind === 'table') {
      const lines = body.split('\n');
      return { type: 'table', header: lines[0] || '', align: lines[1] || null, rows: lines.slice(2) };
    }
    if (kind === 'image' || kind.startsWith('image+')) {
      const spec = params.src ? params.src + (params.alt ? '|' + params.alt : '') : body;
      return { type: 'image', spec };
    }
    return { type: 'pre', text: body };
  }

  function isBlockStart(line) {
    return /^(?:={2,}[ \t]|\|.*\|[ \t]*$|-{4,}[ \t]*$|\t+\S)/.test(line)
      || BULLET_RE.test(line)
      || /^(\t*)'''[ \t]*$/.test(line)
      || /^(\t*)\{\{\{[ \t]*\S+:/.test(line);
  }

  function parseBlocks(lines) {
    const blocks = [];
    let i = 0;

    while (i < lines.length) {
      const line = lines[i];
      if (!line.trim()) { i++; continue; }

      let match = /^(\t*)'''[ \t]*$/.exec(line);
      if (match) {
        const indent = match[1].length;
        const body = [];
        i++;
        while (i < lines.length) {
          const close = /^(\t*)'''[ \t]*$/.exec(lines[i]);
          if (close && close[1].length >= indent) { i++; break; }
          body.push(stripIndent(lines[i], indent));
          i++;
        }
        blocks.push({ type: 'pre', text: body.join('\n') });
        continue;
      }

      match = /^(\t*)\{\{\{[ \t]*(\S+:.*)$/.exec(line);
      if (match) {
        const indent = match[1].length;
        const header = match[2].trim();
        const body = [];
        i++;
        while (i < lines.length) {
          const close = /^(\t*)\}\}\}[ \t]*$/.exec(lines[i]);
          if (close && close[1].length >= indent) { i++; break; }
          body.push(stripIndent(lines[i], indent));
          i++;
        }
        blocks.push(parseObject(header, body.join('\n')));
        continue;
      }

      match = /^(={2,})[ \t]+(\S.*?)[ \t]*=*[ \t]*$/.exec(line);
      if (match) {
        const level = Math.max(1, Math.min(5, 7 - Math.min(6, match[1].length)));
        blocks.push({ type: 'heading', level, text: match[2] });
        i++;
        continue;
      }

      if (/^\|.*\|[ \t]*$/.test(line)) {
        const header = line;
        const rows = [];
        let align = null;
        i++;
        if (i < lines.length && /^\|[ \t|:\-]*\|[ \t]*$/.test(lines[i]) && /[-:]/.test(lines[i])) {
          align = lines[i];
          i++;
        }
        while (i < lines.length && /^\|.*\|[ \t]*$/.test(lines[i])) { rows.push(lines[i]); i++; }
        blocks.push({ type: 'table', header, align, rows });
        continue;
      }

      if (/^-{4,}[ \t]*$/.test(line)) {
        blocks.push({ type: 'hr' });
        i++;
        continue;
      }

      if (BULLET_RE.test(line)) {
        const items = [];
        while (i < lines.length) {
          const item = BULLET_RE.exec(lines[i]);
          if (!item) break;
          items.push({ indent: item[1].length, bullet: item[2], text: item[3] });
          i++;
        }
        blocks.push({ type: 'list', items });
        continue;
      }

      match = /^(\t+)\S/.exec(line);
      if (match) {
        const indent = match[1].length;
        const body = [];
        while (i < lines.length) {
          const next = /^(\t+)(.*)$/.exec(lines[i]);
          if (!next || next[1].length < indent) break;
          if (BULLET_RE.test(lines[i])) break;
          body.push(lines[i].slice(indent));
          i++;
        }
        blocks.push({ type: 'indent', indent, text: body.join('\n') });
        continue;
      }

      const paragraph = [line];
      i++;
      while (i < lines.length) {
        if (!lines[i].trim()) break;
        if (isBlockStart(lines[i])) break;
        paragraph.push(lines[i]);
        i++;
      }
      blocks.push({ type: 'paragraph', text: paragraph.join('\n') });
    }

    return blocks;
  }

  /* =============================== подсветка =========================== */

  const LANG_ALIAS = {
    bash: 'sh', shell: 'sh', zsh: 'sh', ksh: 'sh', console: 'sh',
    py: 'python', python3: 'python',
    js: 'js', javascript: 'js', typescript: 'js', ts: 'js', node: 'js',
    json: 'json',
    ini: 'ini', conf: 'ini', config: 'ini', ini_file: 'ini',
    sql: 'sql', mysql: 'sql', pgsql: 'sql', postgresql: 'sql',
    html: 'html', xml: 'html', svg: 'html',
    css: 'css',
    java: 'java', kotlin: 'kotlin', kt: 'kotlin',
    c: 'c', h: 'c', 'c++': 'cpp', cpp: 'cpp',
    go: 'go', rust: 'rust', ruby: 'ruby', php: 'php', lua: 'lua',
    yaml: 'yaml', yml: 'yaml',
    awk: 'sh', gawk: 'sh', sed: 'sh',
  };

  const LANGS = {
    sh: {
      comment: [/#[^\n]*/g],
      string: [/'(?:[^'\\\n]|\\.)*'/g, /"(?:[^"\\\n]|\\.)*"/g],
      variable: [/\$\{[^}\n]*\}/g, /\$[\w@#?*!$-]+/g],
      number: [/\b\d+(?:\.\d+)?\b/g],
      keyword: ('if then else elif fi case esac for while until do done in function return exit local export ' +
        'readonly declare set unset shift trap break continue eval exec source alias type echo cd pwd read ' +
        'test sudo printf wait kill sleep cat grep sed awk curl wget git mkdir rm cp mv chmod chown ls find ' +
        'tar ssh scp nohup timeout true false').split(' '),
    },
    python: {
      comment: [/#[^\n]*/g],
      string: [/'''[\s\S]*?'''/g, /"""[\s\S]*?"""/g, /'(?:[^'\\\n]|\\.)*'/g, /"(?:[^"\\\n]|\\.)*"/g],
      number: [/\b\d+(?:\.\d+)?\b/g],
      keyword: ('def class import from as return yield if elif else for while try except finally with lambda ' +
        'pass raise in is not and or None True False self global nonlocal assert del print async await').split(' '),
    },
    js: {
      comment: [/\/\/[^\n]*/g, /\/\*[\s\S]*?\*\//g],
      string: [/'(?:[^'\\\n]|\\.)*'/g, /"(?:[^"\\\n]|\\.)*"/g, /`[^`]*`/g],
      number: [/\b\d+(?:\.\d+)?\b/g],
      keyword: ('const let var function return if else for while do switch case break continue new class extends ' +
        'super this typeof instanceof null undefined true false try catch finally throw async await import export ' +
        'from of in delete void yield').split(' '),
    },
    json: {
      string: [/"(?:[^"\\\n]|\\.)*"/g],
      number: [/-?\b\d+(?:\.\d+)?\b/g],
      keyword: ['true', 'false', 'null'],
    },
    ini: {
      comment: [/[;#][^\n]*/g],
      string: [/"(?:[^"\\\n]|\\.)*"/g, /'(?:[^'\\\n]|\\.)*'/g],
      pattern: [/\[[^\]\n]+\]/g],
      number: [/\b\d+(?:\.\d+)?\b/g],
    },
    sql: {
      comment: [/--[^\n]*/g, /\/\*[\s\S]*?\*\//g],
      string: [/'(?:[^'\\\n]|\\.)*'/g, /"(?:[^"\\\n]|\\.)*"/g],
      number: [/\b\d+(?:\.\d+)?\b/g],
      keyword: ('select from where insert into values update set delete create table drop alter add column index ' +
        'join left right inner outer on group by order having limit offset as and or not null is in like distinct ' +
        'union all case when then else end primary key foreign references default').split(' '),
    },
    html: {
      comment: [/<!--[\s\S]*?-->/g],
      string: [/"[^"\n]*"/g, /'[^'\n]*'/g],
      pattern: [/<\/?[a-zA-Z][\w:-]*/g, /\/?>/g],
    },
    css: {
      comment: [/\/\*[\s\S]*?\*\//g],
      string: [/"[^"\n]*"/g, /'[^'\n]*'/g],
      pattern: [/[.#][\w-]+/g, /@[\w-]+/g],
      number: [/\b\d+(?:\.\d+)?(?:px|em|rem|%|vh|vw|s|ms)?\b/g],
    },
    java: {
      comment: [/\/\/[^\n]*/g, /\/\*[\s\S]*?\*\//g],
      string: [/"(?:[^"\\\n]|\\.)*"/g, /'(?:[^'\\\n]|\\.)*'/g],
      number: [/\b\d+(?:\.\d+)?\b/g],
      keyword: ('public private protected class interface extends implements static final void int long double ' +
        'float boolean char String new return if else for while do switch case break continue try catch finally ' +
        'throw throws import package this super null true false').split(' '),
    },
    kotlin: {
      comment: [/\/\/[^\n]*/g, /\/\*[\s\S]*?\*\//g],
      string: [/"""(?:[\s\S]*?)"""/g, /"(?:[^"\\\n]|\\.)*"/g],
      number: [/\b\d+(?:\.\d+)?\b/g],
      keyword: ('fun val var class object interface data private public internal protected override suspend ' +
        'return if else when for while do try catch finally throw import package this super null true false ' +
        'companion init constructor').split(' '),
    },
    c: {
      comment: [/\/\/[^\n]*/g, /\/\*[\s\S]*?\*\//g],
      string: [/"(?:[^"\\\n]|\\.)*"/g, /'(?:[^'\\\n]|\\.)*'/g],
      number: [/\b\d+(?:\.\d+)?\b/g],
      keyword: ('int char float double void long short unsigned signed struct union enum typedef static const ' +
        'if else for while do switch case break continue return sizeof goto extern inline').split(' '),
    },
    cpp: {
      comment: [/\/\/[^\n]*/g, /\/\*[\s\S]*?\*\//g],
      string: [/"(?:[^"\\\n]|\\.)*"/g, /'(?:[^'\\\n]|\\.)*'/g],
      number: [/\b\d+(?:\.\d+)?\b/g],
      keyword: ('int char float double void long short unsigned signed struct class union enum typedef static ' +
        'const constexpr if else for while do switch case break continue return sizeof new delete public private ' +
        'protected virtual override namespace using template typename auto nullptr true false').split(' '),
    },
    go: {
      comment: [/\/\/[^\n]*/g, /\/\*[\s\S]*?\*\//g],
      string: [/`[^`]*`/g, /"(?:[^"\\\n]|\\.)*"/g],
      number: [/\b\d+(?:\.\d+)?\b/g],
      keyword: ('func package import var const type struct interface map chan go defer return if else for range ' +
        'switch case break continue select nil true false').split(' '),
    },
    rust: {
      comment: [/\/\/[^\n]*/g, /\/\*[\s\S]*?\*\//g],
      string: [/"(?:[^"\\\n]|\\.)*"/g],
      number: [/\b\d+(?:\.\d+)?\b/g],
      keyword: ('fn let mut pub struct enum trait impl for while loop if else match return use mod crate self ' +
        'Some None Ok Err true false').split(' '),
    },
    ruby: {
      comment: [/#[^\n]*/g],
      string: [/'(?:[^'\\\n]|\\.)*'/g, /"(?:[^"\\\n]|\\.)*"/g],
      number: [/\b\d+(?:\.\d+)?\b/g],
      keyword: ('def end class module if elsif else unless while until do return yield require include extend ' +
        'attr_accessor nil true false self new puts').split(' '),
    },
    php: {
      comment: [/\/\/[^\n]*/g, /#[^\n]*/g, /\/\*[\s\S]*?\*\//g],
      string: [/'(?:[^'\\\n]|\\.)*'/g, /"(?:[^"\\\n]|\\.)*"/g],
      variable: [/\$\w+/g],
      number: [/\b\d+(?:\.\d+)?\b/g],
      keyword: ('function class public private protected static return if else elseif foreach for while do ' +
        'switch case break continue new echo print null true false use namespace').split(' '),
    },
    lua: {
      comment: [/--[^\n]*/g],
      string: [/'(?:[^'\\\n]|\\.)*'/g, /"(?:[^"\\\n]|\\.)*"/g],
      number: [/\b\d+(?:\.\d+)?\b/g],
      keyword: ('function local end if then else elseif for while do repeat until return nil true false and or not ' +
        'in pairs ipairs self').split(' '),
    },
    yaml: {
      comment: [/#[^\n]*/g],
      string: [/"(?:[^"\\\n]|\\.)*"/g, /'(?:[^'\n]|'')*'/g],
      number: [/\b\d+(?:\.\d+)?\b/g],
      keyword: ['true', 'false', 'null', 'yes', 'no'],
    },
  };

  const COMPILED = new Map();

  function compileLang(name) {
    const key = LANG_ALIAS[name] || name;
    if (COMPILED.has(key)) return COMPILED.get(key);
    const cfg = LANGS[key];
    if (!cfg) { COMPILED.set(key, null); return null; }

    const rules = [];
    const clone = (re) => new RegExp(re.source, re.flags.includes('g') ? re.flags : re.flags + 'g');

    for (const re of cfg.comment || []) rules.push({ re: clone(re), cls: 'c' });
    for (const re of cfg.string || []) rules.push({ re: clone(re), cls: 's' });
    for (const re of cfg.variable || []) rules.push({ re: clone(re), cls: 'v' });
    for (const re of cfg.number || []) rules.push({ re: clone(re), cls: 'n' });
    if (cfg.keyword && cfg.keyword.length) {
      const words = cfg.keyword.filter((w) => typeof w === 'string' && w.trim()).sort((a, b) => b.length - a.length);
      rules.push({ re: new RegExp('\\b(?:' + words.join('|').replace(/\+/g, '\\+') + ')\\b', 'g'), cls: 'k' });
    }
    for (const re of cfg.pattern || []) rules.push({ re: clone(re), cls: 'k' });

    COMPILED.set(key, rules);
    return rules;
  }

  /** Подсветка кода: возвращает HTML с <span class="tok-*">. */
  function highlight(code, lang) {
    const rules = compileLang(String(lang || '').toLowerCase());
    if (!rules || !rules.length) return esc(code);

    let out = '';
    let pos = 0;
    let guard = 0;

    while (pos < code.length && guard++ < 50000) {
      let best = null;
      for (const rule of rules) {
        rule.re.lastIndex = pos;
        const match = rule.re.exec(code);
        if (!match || !match[0]) continue;
        if (!best || match.index < best.match.index) best = { rule, match };
      }
      if (!best) break;

      const { rule, match } = best;
      if (match.index > pos) out += esc(code.slice(pos, match.index));
      out += `<span class="tok-${rule.cls}">${esc(match[0])}</span>`;
      pos = match.index + match[0].length;
    }

    out += esc(code.slice(pos));
    return out;
  }

  /* ============================== страница ============================= */

  function parsePage(raw) {
    const text = String(raw == null ? '' : raw)
      .replace(/^\uFEFF/, '')
      .replace(/\r\n?/g, '\n')
      .replace(/\u2028/g, '\n')
      .replace(/\u2029/g, ' ');

    const lines = text.split('\n');
    const meta = {};
    let start = 0;

    if (/^(Content-Type|Wiki-Format|Creation-Date):/.test(lines[0] || '')) {
      let i = 0;
      while (i < lines.length) {
        const match = /^([\w-]+):[ \t]+(.*)$/.exec(lines[i]);
        if (!match) break;
        const key = match[1].toLowerCase();
        let value = match[2].trim();
        i++;
        while (i < lines.length && /^[ \t]+\S/.test(lines[i])) { value += '\n' + lines[i].trim(); i++; }
        meta[key] = value;
      }
      while (i < lines.length && !lines[i].trim()) i++;
      start = i;
    }

    const body = lines.slice(start).map(prepareLine);
    return { meta, blocks: parseBlocks(body) };
  }

  function splitCells(line) {
    let text = String(line).trim();
    if (text.startsWith('|')) text = text.slice(1);
    if (text.endsWith('|')) text = text.slice(0, -1);

    const cells = [];
    let current = '';
    for (let i = 0; i < text.length; i++) {
      const ch = text[i];
      if (ch === '\\' && text[i + 1] === '|') { current += '|'; i++; continue; }
      if (ch === '|') { cells.push(current); current = ''; continue; }
      current += ch;
    }
    cells.push(current);
    return cells.map((cell) => cell.trim());
  }

  function renderTable(block, ctx) {
    const headers = splitCells(block.header).map((cell) => cell.replace(/<\s*$/, '').trim());
    let aligns = [];
    if (block.align) {
      aligns = splitCells(block.align).map((cell) => {
        const text = cell.trim();
        if (text.startsWith(':') && text.endsWith(':')) return 'center';
        if (text.startsWith(':')) return 'left';
        if (text.endsWith(':')) return 'right';
        return '';
      });
    }

    const rows = block.rows.map((line) => splitCells(line));
    let cols = headers.length;
    for (const row of rows) cols = Math.max(cols, row.length);

    const alignOf = (i) => aligns[i] || '';
    const style = (i) => (alignOf(i) ? ` style="text-align:${alignOf(i)}"` : '');

    let html = '<div class="table-wrap"><table><thead><tr>';
    for (let i = 0; i < cols; i++) {
      html += `<th${style(i)}>${inlineToHtml(headers[i] || '', ctx)}</th>`;
    }
    html += '</tr></thead><tbody>';
    for (const row of rows) {
      html += '<tr>';
      for (let i = 0; i < cols; i++) {
        html += `<td${style(i)}>${inlineToHtml(row[i] || '', ctx)}</td>`;
      }
      html += '</tr>';
    }
    html += '</tbody></table></div>';
    return html;
  }

  function listKind(bullet) {
    if (bullet === '*' || bullet === '\u2022') return 'ul';
    if (/^\[[ *x><]\]$/.test(bullet)) return 'cb';
    return 'ol';
  }

  function checkboxGlyph(bullet) {
    if (bullet === '[ ]') return '<span class="cb box"></span>';
    if (bullet === '[x]') return '<span class="cb box on">✓</span>';
    if (bullet === '[*]') return '<span class="cb dot"></span>';
    if (bullet === '[>]') return '<span class="cb arrow">▸</span>';
    if (bullet === '[<]') return '<span class="cb arrow">◂</span>';
    return '';
  }

  function renderListChildren(nodes, ctx) {
    let html = '';
    let i = 0;

    while (i < nodes.length) {
      const kind = nodes[i].kind;
      const group = [];
      while (i < nodes.length && nodes[i].kind === kind) group.push(nodes[i++]);

      if (kind === 'ol') {
        const first = group[0].bullet;
        const type = /^[a-z]\.$/.test(first) ? 'a' : /^[A-Z]\.$/.test(first) ? 'A' : '1';
        const start = /^\d+\.$/.test(first) ? parseInt(first, 10) : 1;
        html += `<ol${type !== '1' ? ` type="${type}"` : ''}${start > 1 ? ` start="${start}"` : ''}>`;
      } else if (kind === 'cb') {
        html += '<ul class="cb-list">';
      } else {
        html += '<ul>';
      }

      for (const node of group) {
        const glyph = kind === 'cb' ? checkboxGlyph(node.bullet) : '';
        html += `<li${kind === 'cb' ? ' class="cb-item"' : ''}>${glyph}<span class="li-text">${inlineToHtml(node.text, ctx)}</span>${renderListChildren(node.children, ctx)}</li>`;
      }

      html += kind === 'ol' ? '</ol>' : '</ul>';
    }

    return html;
  }

  function renderList(items, ctx) {
    const root = { indent: -1, children: [] };
    const stack = [root];

    for (const item of items) {
      while (stack.length > 1 && item.indent <= stack[stack.length - 1].indent) stack.pop();
      const node = {
        indent: item.indent,
        kind: listKind(item.bullet),
        bullet: item.bullet,
        text: item.text,
        children: [],
      };
      stack[stack.length - 1].children.push(node);
      stack.push(node);
    }

    return renderListChildren(root.children, ctx);
  }

  /* Кнопка «скопировать»: текст храним рядом с html, чтобы не мучиться с атрибутами */
  let copyBuffer = new Map();
  let copySeq = 0;

  function copyButton(text, inline) {
    if (!text) return '';
    const id = String(++copySeq);
    copyBuffer.set(id, text);
    const cls = inline ? 'copy inline' : 'copy';
    const label = esc(t('copy'));
    return `<button class="${cls}" data-copy="${id}" type="button" aria-label="${label}" title="${label}">`
      + '<svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">'
      + '<rect x="9" y="9" width="11" height="11" rx="2"/><path d="M5 15V5a2 2 0 0 1 2-2h10"/></svg>'
      + '</button>';
  }

  /** Строка целиком из жирного/подсвеченного — это команда, её чаще всего и копируют. */
  function isCopyableLine(text) {
    const value = String(text).trim();
    if (!value || value.length > 300 || value.indexOf('\n') >= 0) return false;

    const inner = stripEmphasis(value);
    if (inner === value) return false;          // разметки не было — обычный абзац
    return !/\*\*|__/.test(inner);              // внутри не должно остаться маркеров
  }

  /** Снимает внешние ** и __, возвращает текст внутри. */
  function stripEmphasis(value) {
    let out = String(value).trim();
    let changed = true;
    while (changed) {
      changed = false;
      if (/^\*\*[\s\S]+\*\*$/.test(out)) {
        out = out.slice(2, -2).trim();
        changed = true;
      } else if (/^__[\s\S]+__$/.test(out)) {
        out = out.slice(2, -2).trim();
        changed = true;
      }
    }
    return out;
  }

  /** HTML строк абзаца (с <br>); каждая строка целиком bold/mark получает свою кнопку копирования. */
  function renderLines(text, ctx) {
    const lines = String(text).split('\n');
    const htmlLines = inlineToHtml(text, ctx).split('\n');
    return htmlLines.map((html, i) => {
      const line = lines[i] === undefined ? '' : lines[i];
      return isCopyableLine(line) ? html + copyButton(stripEmphasis(line), true) : html;
    }).join('<br>');
  }

  function renderCode(block) {
    let lang = String(block.lang || '').trim().toLowerCase();
    const code = block.text;
    const button = copyButton(code, false);

    // Шебанг важнее атрибута lang: в блокнотах часто стоит lang="ini" на bash-скрипте
    const shebang = /^#!\s*(?:\S*[\/\\])?(bash|sh|zsh|python3?|perl|ruby|node)\b/.exec(code);
    if (shebang) {
      const name = shebang[1];
      lang = name === 'bash' || name === 'sh' || name === 'zsh' ? 'sh' : name;
    }

    if (/^(true|yes|1|on)$/i.test(String(block.linenumbers || ''))) {
      const lines = code.split('\n').map((line, i) => `<span class="line"><i>${i + 1}</i><span class="code">${highlight(line, lang)}</span></span>`);
      return `<div class="codeblock numbered">${button}<pre>${lines.join('')}</pre></div>`;
    }

    return `<div class="codeblock">${button}<pre><code class="lang-${esc(lang || 'text')}">${highlight(code, lang)}</code></pre></div>`;
  }

  function renderBlock(block, ctx, toc) {
    switch (block.type) {
      case 'heading': {
        // якорь как в Zim: zim/formats/__init__.py heading_to_anchor()
        const text = stripMarkup(block.text);
        const id = headingAnchor(text) || 'h' + (toc.length + 1);
        toc.push({ id, level: block.level, text });
        return `<h${block.level} id="${esc(id)}">${inlineToHtml(block.text, ctx)}</h${block.level}>`;
      }
      case 'paragraph': {
        // Zim сохраняет переводы строк внутри абзаца. Раньше кнопка копирования смотрела на весь абзац
        // целиком и поэтому у строки bold/mark появлялась, только если та была единственной строкой файла.
        return `<p>${renderLines(block.text, ctx)}</p>`;
      }
      case 'pre':
        return `<pre class="verbatim"><code>${esc(block.text)}</code></pre>`;
      case 'code':
        return renderCode(block);
      case 'table':
        return renderTable(block, ctx);
      case 'list':
        return renderList(block.items, ctx);
      case 'indent': {
        return `<div class="indent" style="margin-left:${Math.min(block.indent, 6)}em">${renderLines(block.text, ctx)}</div>`;
      }
      case 'image':
        return renderImage(block.spec, ctx);
      case 'hr':
        return '<hr>';
      default:
        return '';
    }
  }

  function renderPage(parsed, ctx) {
    const toc = [];
    copyBuffer = new Map();
    copySeq = 0;
    let html = '';
    for (const block of parsed.blocks) html += renderBlock(block, ctx, toc);
    return { html, toc, blocks: parsed.blocks, meta: parsed.meta };
  }

  /** Плоский текст страницы — для полнотекстового поиска. */
  function blocksToText(blocks) {
    const parts = [];
    const walk = (list) => {
      for (const block of list) {
        if (block.type === 'table') {
          parts.push(splitCells(block.header).join(' · '));
          for (const row of block.rows) parts.push(splitCells(row).join(' · '));
          continue;
        }
        if (block.text) parts.push(block.text);
        if (block.items) for (const item of block.items) parts.push(item.text);
        if (block.rows) parts.push(block.rows.join('\n'));
        if (block.children) walk(block.children);
      }
    };
    walk(blocks);
    return stripMarkup(parts.join('\n')).replace(/\s+/g, ' ');
  }

  /* ============================ состояние/UI =========================== */

  const Store = {
    get(key, fallback) {
      try {
        const raw = global.localStorage.getItem('zimview:' + key);
        return raw ? JSON.parse(raw) : fallback;
      } catch (err) { return fallback; }
    },
    set(key, value) {
      try { global.localStorage.setItem('zimview:' + key, JSON.stringify(value)); } catch (err) { /* ignore */ }
    },
  };

  const App = {
    pages: new Map(),
    alias: new Map(),
    namespaces: new Set(),
    tree: null,
    notebook: { name: 'Zim Gateway', home: '' },
    base: '../',
    current: null,
    cache: new Map(),
    toc: [],
    sheetItems: [],
    overlayOpen: false,
    searchMode: '',
    prefs: {
      theme: 'auto',
      size: 17,
      stars: [],
      recent: [],
      expanded: [''],
    },
  };

  const $ = (selector) => global.document.querySelector(selector);

  function loadPrefs() {
    const saved = Store.get('prefs', {});
    return Object.assign({}, App.prefs, saved || {});
  }

  function savePrefs() {
    Store.set('prefs', App.prefs);
  }

  function applyPrefs() {
    const root = global.document.documentElement;
    const dark = App.prefs.theme === 'dark'
      || (App.prefs.theme === 'auto' && global.matchMedia('(prefers-color-scheme: dark)').matches);
    root.dataset.theme = dark ? 'dark' : 'light';
    root.style.setProperty('--fs', App.prefs.size + 'px');
    const meta = global.document.querySelector('meta[name="theme-color"]');
    if (meta) meta.setAttribute('content', dark ? '#0f1216' : '#ffffff');
  }

  /** Язык: ?lang=ru|en (его передаёт приложение) → выбранный в меню → язык браузера. */
  function detectLang() {
    try {
      const param = new URLSearchParams(global.location.search).get('lang');
      if (param === 'ru' || param === 'en') return param;
    } catch (err) { /* ignore */ }
    const saved = Store.get('prefs', {});
    if (saved && (saved.lang === 'ru' || saved.lang === 'en')) return saved.lang;
    const nav = global.navigator && global.navigator.language;
    if (typeof global.document !== 'undefined' && nav) return /^ru/i.test(nav) ? 'ru' : 'en';
    return 'ru';
  }

  /** Статические подписи из index.html и <html lang>. */
  function applyLanguage() {
    const doc = global.document;
    doc.documentElement.lang = LANG;
    const setText = (sel, text) => { const n = $(sel); if (n) n.textContent = text; };
    const setAttr = (sel, name, text) => { const n = $(sel); if (n) n.setAttribute(name, text); };
    setAttr('#btnMenu', 'aria-label', t('notebookContents'));
    setAttr('#btnToc', 'aria-label', t('toc'));
    setAttr('#btnMore', 'aria-label', t('menu'));
    setAttr('#drawerClose', 'aria-label', t('close'));
    setAttr('#searchInput', 'placeholder', t('searchPlaceholder'));
    setText('#nbName', 'Zim Gateway');
    if (!App.current) setText('#title', 'Zim Gateway');
    const loading = doc.querySelector('#main .loading');
    if (loading) loading.textContent = t('loading');
  }

  /* ---------------------------- индекс ------------------------------- */

  async function loadIndex() {
    try {
      const response = await fetch('index.json', { cache: 'no-store' });
      if (response.ok) {
        const data = await response.json();
        if (data && Array.isArray(data.pages)) return data;
      }
    } catch (err) { /* переходим к обходу каталогов */ }
    return crawlIndex();
  }

  /** Резервный режим: обход листингов каталогов (python -m http.server и подобные). */
  async function crawlIndex() {
    const pages = [];
    const seen = new Set();
    const base = '../';

    const walk = async (rel, depth) => {
      if (depth > 8 || seen.has(rel)) return;
      seen.add(rel);
      const url = base + (rel ? encodePath(rel) + '/' : '');
      let html;
      try {
        const response = await fetch(url, { cache: 'no-store' });
        if (!response.ok) return;
        html = await response.text();
      } catch (err) { return; }
      if (!/<\s*(!doctype|html)/i.test(html)) return;

      const doc = new global.DOMParser().parseFromString(html, 'text/html');
      for (const link of doc.querySelectorAll('a[href]')) {
        const href = link.getAttribute('href');
        if (!href || /^(?:[a-z]+:|\/|\?|#)/i.test(href) || href.startsWith('..')) continue;
        const name = decodeSafe(href);
        if (name.endsWith('/')) {
          await walk(rel ? rel + '/' + name.slice(0, -1) : name.slice(0, -1), depth + 1);
        } else if (/\.txt$/i.test(name)) {
          const path = rel ? rel + '/' + name : name;
          pages.push({ name: path.slice(0, -4).replace(/\//g, ':'), path, size: 0, mtime: 0 });
        }
      }
    };

    await walk('', 0);

    const notebook = { name: 'Zim Gateway', home: '' };
    try {
      const response = await fetch(base + 'notebook.zim', { cache: 'no-store' });
      if (response.ok) {
        const config = {};
        for (const line of (await response.text()).split('\n')) {
          const match = /^([\w-]+)\s*=\s*(.*)$/.exec(line.trim());
          if (match) config[match[1].toLowerCase()] = match[2];
        }
        notebook.name = config.name || notebook.name;
        notebook.home = config.home || '';
      }
    } catch (err) { /* без настроек блокнота */ }

    return { base, notebook, pages };
  }

  /* ---------------------------- дерево ------------------------------- */

  function buildTree(pages) {
    const root = { key: '', label: '', children: new Map(), count: 0, page: null };

    for (const page of pages) {
      const segments = page.name.split(':');
      let node = root;
      segments.forEach((segment, i) => {
        let child = node.children.get(segment);
        if (!child) {
          child = { key: segments.slice(0, i + 1).join(':'), label: segment, children: new Map(), count: 0, page: null };
          node.children.set(segment, child);
        }
        child.count++;
        if (i === segments.length - 1) child.page = page;
        node = child;
      });
    }

    return root;
  }

  const CHEV_RIGHT = '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M9 6l6 6-6 6"/></svg>';
  const CHEV_DOWN = '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M6 9l6 6 6-6"/></svg>';

  function treeRows(node, depth) {
    const children = Array.from(node.children.values()).sort((a, b) => COLLATOR.compare(a.label, b.label));
    let html = '';

    for (const child of children) {
      const hasChildren = child.children.size > 0;
      const expanded = App.prefs.expanded.indexOf(child.key) >= 0;
      const cls = hasChildren ? 'row ns' : 'row page';
      html += `<div class="${cls}${child.page ? ' has-page' : ''}" data-key="${esc(child.key)}" data-page="${child.page ? esc(child.page.name) : ''}" style="--d:${depth}">`;
      html += `<button class="twisty" tabindex="-1" aria-label="${esc(t('expand'))}">${hasChildren ? (expanded ? CHEV_DOWN : CHEV_RIGHT) : ''}</button>`;
      html += `<span class="label">${esc(displayName(child.label))}</span>`;
      if (hasChildren) html += `<span class="count">${child.count}</span>`;
      html += '</div>';
      if (hasChildren && expanded) html += treeRows(child, depth + 1);
    }

    return html;
  }

  function pageRow(name, depth) {
    const segment = displayName(name.split(':').pop());
    return `<div class="row page" data-page="${esc(name)}" style="--d:${depth}"><span class="twisty"></span><span class="label">${esc(segment)}</span></div>`;
  }

  function section(title, content) {
    if (!content) return '';
    return `<div class="drawer-section"><div class="drawer-section-title">${esc(title)}</div>${content}</div>`;
  }

  function drawerHtml() {
    if (App.searchMode) return App.searchMode;
    const stars = App.prefs.stars.filter((name) => App.pages.has(name)).map((name) => pageRow(name, 0)).join('');
    const recent = App.prefs.recent.filter((name) => App.pages.has(name)).slice(0, 8)
      .map((name) => pageRow(name, 0)).join('');
    const tree = treeRows(App.tree, 0);
    return section(t('favorites'), stars) + section(t('recent'), recent) + section(t('contents'), tree);
  }

  function renderDrawer() {
    const body = $('#drawerBody');
    if (!body) return;
    body.innerHTML = drawerHtml();
    const active = body.querySelector(`.row[data-page="${(global.CSS && CSS.escape) ? CSS.escape(App.current || '') : (App.current || '')}"]`);
    if (active) active.classList.add('active');
  }

  function toggleExpand(key) {
    const list = App.prefs.expanded;
    const index = list.indexOf(key);
    if (index >= 0) list.splice(index, 1);
    else list.push(key);
    savePrefs();
    renderDrawer();
  }

  function ensureExpanded(name) {
    const segments = name.split(':');
    let changed = false;
    for (let i = 1; i < segments.length; i++) {
      const key = segments.slice(0, i).join(':');
      if (App.prefs.expanded.indexOf(key) < 0) { App.prefs.expanded.push(key); changed = true; }
    }
    if (changed) { savePrefs(); renderDrawer(); }
  }

  /* --------------------------- оверлеи -------------------------------- */

  function openOverlay(node, withHistory) {
    node.hidden = false;
    requestAnimationFrame(() => node.classList.add('open'));
    global.document.body.classList.add('no-scroll');
    if (withHistory && !App.overlayOpen) {
      App.overlayOpen = true;
      try { global.history.pushState({ overlay: true }, ''); } catch (err) { /* ignore */ }
    }
  }

  /** Закрывает всё без обращения к истории. Возвращает true, если был открыт drawer. */
  function closeUi() {
    const hadHistory = App.overlayOpen;
    App.overlayOpen = false;
    for (const node of global.document.querySelectorAll('.open')) {
      node.classList.remove('open');
      global.setTimeout(() => { if (!node.classList.contains('open')) node.hidden = true; }, 240);
    }
    const scrim = $('#scrim');
    if (scrim) scrim.classList.remove('show');
    global.document.body.classList.remove('no-scroll');
    return hadHistory;
  }

  function requestClose() {
    if (App.overlayOpen) global.history.back();
    else closeUi();
  }

  function openDrawer() {
    renderDrawer();
    $('#scrim').classList.add('show');
    openOverlay($('#drawer'), true);
  }

  if (typeof global.addEventListener === 'function') {
    global.addEventListener('popstate', () => {
      if (App.overlayOpen) closeUi();
    });
  }

  /** Переход на страницу; если был открыт drawer — заменяем его запись в истории. */
  function navigate(name) {
    const hash = pageHash(name);
    if (location.hash === hash) {
      if (App.overlayOpen) global.history.back();
      else closeUi();
      return;
    }
    if (closeUi()) {
      try { global.history.replaceState(null, '', hash); } catch (err) { location.hash = hash; return; }
      route();
    } else {
      location.hash = hash;
    }
  }

  function openSheet(title, items) {
    const sheet = $('#sheet');
    sheet.innerHTML = '<div class="sheet-inner"><div class="sheet-grip"></div>'
      + `<div class="sheet-title">${esc(title)}</div><div class="sheet-list">`
      + items.map((item, i) => `<button class="sheet-item" data-i="${i}">`
        + `<span class="si-label">${esc(item.label)}</span>`
        + (item.hint ? `<span class="si-hint">${esc(item.hint)}</span>` : '')
        + '</button>').join('')
      + '</div></div>';
    App.sheetItems = items;
    openOverlay(sheet, false);
  }

  function toast(message) {
    const node = $('#toast');
    node.textContent = message;
    node.classList.add('show');
    global.setTimeout(() => node.classList.remove('show'), 1800);
  }

  /* ---------------------------- страницы ------------------------------ */

  async function loadPage(name) {
    const page = App.pages.get(name);
    if (!page) throw new Error(t('pageNotFoundInIndex'));

    const response = await fetch(App.base + encodePath(page.path), { cache: 'no-store' });
    if (!response.ok) throw new Error('HTTP ' + response.status + ' — ' + page.path);
    const text = await response.text();

    const parsed = parsePage(text);
    const ctx = {
      pageName: name,
      pageBase: page.path.replace(/\.txt$/i, ''),
      base: App.base,
      pages: App.pages,
      find: findPage,
    };
    const rendered = renderPage(parsed, ctx);
    rendered.page = page;
    App.cache.set(name, rendered);
    return rendered;
  }

  /** Поиск страницы с учётом того, что Zim пишет пробелы как «_». */
  function findPage(name) {
    if (App.pages.has(name)) return name;
    return App.alias.get(String(name).replace(/_/g, ' ')) || null;
  }

  /** Якорь заголовка по правилам Zim: нижний регистр, пробелы → «-», прочее убрать. */
  function headingAnchor(text) {
    return String(text).trim().toLowerCase()
      .replace(/\s/g, '-')
      .replace(/[^\p{L}\p{N}_-]/gu, '');
  }

  const EN_MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

  function formatDate(date) {
    if (LANG === 'en') return EN_MONTHS[date.getMonth()] + ' ' + date.getDate() + ', ' + date.getFullYear();
    const pad = (n) => String(n).padStart(2, '0');
    return `${pad(date.getDate())}.${pad(date.getMonth() + 1)}.${date.getFullYear()}`;
  }

  function parseZimDate(value) {
    if (!value) return null;
    const date = new Date(value);
    return isNaN(date.getTime()) ? null : date;
  }

  function formatSize(bytes) {
    if (!bytes) return '';
    const units = t('sizeUnits');
    const num = (value) => value.toFixed(1).replace('.', t('decimalComma') ? ',' : '.');
    if (bytes < 1024) return bytes + units[0];
    if (bytes < 1024 * 1024) return num(bytes / 1024) + units[1];
    return num(bytes / 1024 / 1024) + units[2];
  }

  function pageFooter(name, page, meta) {
    const parts = [];
    const created = parseZimDate(meta['creation-date']);
    if (created) parts.push(t('created') + ' ' + formatDate(created));
    if (page.mtime) parts.push(t('modified') + ' ' + formatDate(new Date(page.mtime * 1000)));
    if (page.size) parts.push(formatSize(page.size));
    parts.push(displayName(name));
    return `<div class="page-foot">${parts.map(esc).join(' · ')}</div>`;
  }

  function renderChrome(name) {
    const segments = name.split(':');
    const leaf = displayName(segments.pop());
    $('#title').textContent = leaf;
    $('#subtitle').textContent = segments.length ? segments.map(displayName).join(' › ') : App.notebook.name;
    global.document.title = leaf + ' — ' + App.notebook.name;
    $('#btnToc').hidden = App.toc.length < 2;
  }

  function renderMissing(name) {
    App.current = name;
    $('#title').textContent = displayName(name.split(':').pop());
    $('#subtitle').textContent = t('noSuchPage');
    document.title = displayName(name.split(':').pop()) + ' — ' + App.notebook.name;
    $('#btnToc').hidden = true;
    $('#main').innerHTML = `<div class="empty">
      <h2>${esc(t('pageNotFound'))}</h2>
      <p><code>${esc(name)}</code></p>
      <p>${esc(t('pageNotFoundHint'))}</p>
      <button class="btn" id="toHome">${esc(t('toContents'))}</button>
    </div>`;
    const button = global.document.getElementById('toHome');
    if (button) button.addEventListener('click', () => navigate(App.notebook.home || ''));
  }

  async function openPage(name, anchor) {
    const page = App.pages.get(name);
    if (!page) { renderMissing(name); return; }

    App.current = name;
    closeUi();
    App.toc = [];
    renderChrome(name);
    ensureExpanded(name);

    const main = $('#main');
    const cached = App.cache.get(name);

    if (cached) {
      App.toc = cached.toc;
      renderChrome(name);
      main.innerHTML = cached.html + pageFooter(name, page, cached.meta);
      fixBrokenImages();
    } else {
      main.innerHTML = '<div class="loading">' + esc(t('loading')) + '</div>';
      try {
        const rendered = await loadPage(name);
        if (App.current !== name) return;
        App.toc = rendered.toc;
        renderChrome(name);
        main.innerHTML = rendered.html + pageFooter(name, page, rendered.meta);
        fixBrokenImages();
      } catch (err) {
        main.innerHTML = `<div class="loaderr"><h2>${esc(t('openFailed'))}</h2>
          <p><code>${esc(page.path)}</code></p><p>${esc(err.message)}</p>
          <p class="hint">${esc(t('checkServer'))}</p></div>`;
        return;
      }
    }

    renderDrawer();
    if (anchor) scrollToAnchor(anchor);
    else window.scrollTo({ top: 0, behavior: 'instant' in global ? 'instant' : 'auto' });

    const recent = App.prefs.recent.filter((item) => item !== name);
    recent.unshift(name);
    App.prefs.recent = recent.slice(0, 12);
    savePrefs();
  }

  /* ---------------------------- маршруты ------------------------------ */

  function firstPage() {
    return App.notebook.home && App.pages.has(App.notebook.home)
      ? App.notebook.home
      : (App.tree && App.tree.children.size ? Array.from(App.tree.children.values())[0].key : '');
  }

  async function route() {
    closeUi();
    const raw = location.hash.replace(/^#/, '');
    const cut = raw.indexOf('#');
    const pathPart = cut >= 0 ? raw.slice(0, cut) : raw;
    const anchor = cut >= 0 ? decodeSafe(raw.slice(cut + 1)) : '';

    let name = '';
    if (pathPart.startsWith('/')) name = decodeSafe(pathPart.slice(1));
    if (!name) name = firstPage();
    if (!name) { renderEmptyNotebook(); return; }

    // адрес всегда содержит страницу — ссылку можно переслать
    if (decodeSafe(pathPart.replace(/^\//, '')) !== name) {
      try { global.history.replaceState(null, '', pageHash(name, anchor)); } catch (err) { /* ignore */ }
    }

    await openPage(name, anchor);
  }

  /** Прокрутка к заголовку по якорю из ссылки [[Страница#якорь]]. */
  function scrollToAnchor(anchor) {
    if (!anchor) return;
    const node = global.document.getElementById(anchor)
      || global.document.getElementById(decodeSafe(anchor));
    if (!node) return;
    node.scrollIntoView({ block: 'start' });
    node.classList.add('target');
    setTimeout(() => node.classList.remove('target'), 1200);
  }

  function renderEmptyNotebook() {
    $('#main').innerHTML = `<div class="empty"><h2>${esc(t('emptyNotebook'))}</h2>`
      + `<p>${t('emptyNotebookHint')}</p></div>`;
  }

  /** Перечитывает индекс и текущую страницу — после git pull. */
  async function refreshAll() {
    const index = await loadIndex();
    App.base = index.base || '../';
    App.notebook = index.notebook || App.notebook;

    App.pages.clear();
    App.alias.clear();
    App.namespaces.clear();
    for (const page of index.pages) {
      App.pages.set(page.name, page);
      App.alias.set(page.name.replace(/_/g, ' '), page.name);
      const segments = page.name.split(':');
      for (let i = 1; i < segments.length; i++) App.namespaces.add(segments.slice(0, i).join(':'));
    }
    App.tree = buildTree(index.pages);
    App.cache.clear();

    $('#nbName').textContent = App.notebook.name || 'Zim Gateway';
    $('#nbCount').textContent = pageCountText(App.pages.size);

    renderDrawer();
    const target = App.current && App.pages.has(App.current) ? App.current : firstPage();
    if (target) await openPage(target);
    else renderEmptyNotebook();
    toast(t('refreshed', { count: App.pages.size }));
  }

  /* ------------------------------ поиск ------------------------------- */

  function searchTitles(query) {
    const needle = query.trim().toLowerCase();
    if (!needle) { App.searchMode = ''; renderDrawer(); return; }

    const hits = [];
    for (const name of App.pages.keys()) {
      if (name.toLowerCase().includes(needle)) hits.push(name);
    }
    hits.sort((a, b) => COLLATOR.compare(a, b));

    const rows = hits.slice(0, 200).map((name) => {
      const parts = name.split(':');
      const leaf = displayName(parts.pop());
      const path = parts.map(displayName).join(':');
      return `<div class="row page" data-page="${esc(name)}"><span class="twisty"></span>`
        + `<span class="label">${esc(leaf)}${path ? `<span class="path">${esc(path)}</span>` : ''}</span></div>`;
    }).join('');

    App.searchMode = `<div class="drawer-section"><div class="drawer-section-title">${esc(t('found', { count: hits.length }))}</div>${rows}`
      + `<button class="drawer-action" id="btnFullText">${esc(t('searchInText', { query: query.trim() }))}</button></div>`;
    renderDrawer();
  }

  async function fullTextSearch(query) {
    const needle = query.trim().toLowerCase();
    if (!needle) return;

    const body = $('#drawerBody');
    const total = App.pages.size;
    let done = 0;
    const hits = [];

    App.searchMode = `<div class="drawer-section"><div class="drawer-section-title">${esc(t('fullTextSearch'))}</div>
      <div class="search-progress" id="searchProgress">0 / ${total}</div></div>`;
    renderDrawer();

    for (const name of App.pages.keys()) {
      let rendered = App.cache.get(name);
      if (!rendered) {
        try { rendered = await loadPage(name); } catch (err) { rendered = null; }
      }
      if (rendered) {
        const text = blocksToText(rendered.blocks);
        const lower = text.toLowerCase();
        const at = lower.indexOf(needle);
        if (at >= 0) {
          hits.push({ name, snippet: text.slice(Math.max(0, at - 40), at + 100).trim() });
        }
      }
      done++;
      if (done % 5 === 0 || done === total) {
        const progress = $('#searchProgress');
        if (progress) progress.textContent = `${done} / ${total}`;
        await new Promise((resolve) => global.setTimeout(resolve, 0));
      }
    }

    const rows = hits.map((hit) => `<div class="row page hit" data-page="${esc(hit.name)}">`
      + `<span class="twisty"></span><span class="label">${esc(hit.name.replace(/_/g, ' '))}<span class="snippet">…${esc(hit.snippet)}…</span></span></div>`).join('');

    App.searchMode = `<div class="drawer-section"><div class="drawer-section-title">${esc(t('foundInText', { count: hits.length }))}</div>${rows}</div>`;
    renderDrawer();
  }

  /* ---------------------------- обработчики --------------------------- */

  /* ---------------------------- буфер обмена --------------------------- */

  async function copyToClipboard(text) {
    if (!text) return;
    let ok = false;
    try {
      if (global.navigator.clipboard && global.isSecureContext) {
        await global.navigator.clipboard.writeText(text);
        ok = true;
      }
    } catch (err) { /* ниже — старый способ */ }

    if (!ok) {
      try {
        const area = global.document.createElement('textarea');
        area.value = text;
        area.setAttribute('readonly', '');
        area.style.position = 'fixed';
        area.style.top = '-200px';
        area.style.opacity = '0';
        global.document.body.appendChild(area);
        area.select();
        ok = global.document.execCommand('copy');
        area.remove();
      } catch (err) { ok = false; }
    }

    toast(ok ? t('copied') : t('copyFailed'));
  }

  function bindUi() {
    $('#btnMenu').addEventListener('click', openDrawer);
    $('#scrim').addEventListener('click', requestClose);
    $('#drawerClose').addEventListener('click', requestClose);
    $('#btnToc').addEventListener('click', openToc);
    $('#btnMore').addEventListener('click', openMenu);

    $('#drawerBody').addEventListener('click', (event) => {
      const row = event.target.closest('.row');
      if (!row) return;
      const page = row.dataset.page;
      const key = row.dataset.key;

      if (event.target.closest('.twisty') && key) { toggleExpand(key); return; }
      if (page) { navigate(page); return; }
      if (key) toggleExpand(key);
    });

    const search = $('#searchInput');
    search.addEventListener('input', () => searchTitles(search.value));
    search.addEventListener('keydown', (event) => {
      if (event.key === 'Enter') {
        event.preventDefault();
        fullTextSearch(search.value);
      }
    });

    $('#drawerBody').addEventListener('click', (event) => {
      if (event.target.closest('#btnFullText')) fullTextSearch(search.value);
    });

    $('#sheet').addEventListener('click', (event) => {
      if (event.target.id === 'sheet') { closeUi(); return; }
      const item = event.target.closest('.sheet-item');
      if (!item) return;
      const action = App.sheetItems[Number(item.dataset.i)];
      closeUi();
      if (action && action.run) global.setTimeout(() => action.run(), 200);
    });

    $('#main').addEventListener('click', (event) => {
      const copy = event.target.closest('button.copy');
      if (copy) {
        event.preventDefault();
        copyToClipboard(copyBuffer.get(copy.dataset.copy) || '');
        return;
      }

      const image = event.target.closest('.img-wrap img');
      if (image) { openLightbox(image.src); return; }
      const link = event.target.closest('a.ilink');
      if (link) { closeUi(); }
    });

    // Битая картинка (нет файла в блокноте) — показываем плашку вместо иконки
    $('#main').addEventListener('error', (event) => {
      const img = event.target;
      if (!img || img.tagName !== 'IMG') return;
      replaceBrokenImage(img);
    }, true);

    global.addEventListener('hashchange', () => { route(); });
    global.addEventListener('keydown', (event) => {
      if (event.key === 'Escape') requestClose();
    });

    global.matchMedia('(prefers-color-scheme: dark)').addEventListener('change', () => {
      if (App.prefs.theme === 'auto') applyPrefs();
    });
  }

  function openToc() {
    if (!App.toc.length) return;
    const items = App.toc.map((entry) => ({
      label: entry.text || '—',
      hint: entry.level > 1 ? '·'.repeat(entry.level - 1) : '',
      run: () => {
        const node = global.document.getElementById(entry.id);
        if (node) node.scrollIntoView({ behavior: 'smooth', block: 'start' });
      },
    }));
    // отступ по уровню — через hint не выйдет, поэтому собираем вручную
    const sheet = $('#sheet');
    sheet.innerHTML = '<div class="sheet-inner"><div class="sheet-grip"></div>'
      + `<div class="sheet-title">${esc(t('toc'))}</div><div class="sheet-list toc">`
      + App.toc.map((entry, i) => `<button class="sheet-item toc-item lvl${entry.level}" data-i="${i}">`
        + `<span class="si-label">${esc(entry.text || '—')}</span></button>`).join('')
      + '</div></div>';
    App.sheetItems = items;
    openOverlay(sheet, false);
  }

  function openMenu() {
    const themes = { auto: t('themeAuto'), light: t('themeLight'), dark: t('themeDark') };
    const items = [
      {
        label: t('theme'),
        hint: themes[App.prefs.theme],
        run: () => {
          App.prefs.theme = App.prefs.theme === 'auto' ? 'dark' : App.prefs.theme === 'dark' ? 'light' : 'auto';
          savePrefs();
          applyPrefs();
          toast(t('themeSet', { theme: themes[App.prefs.theme] }));
        },
      },
      {
        label: t('textSize'),
        hint: App.prefs.size + ' px',
        run: () => {
          App.prefs.size = App.prefs.size >= 22 ? 14 : App.prefs.size + 1;
          savePrefs();
          applyPrefs();
          toast(t('textSizeSet', { size: App.prefs.size }));
        },
      },
      {
        label: t('language'),
        hint: LANG === 'ru' ? 'Русский' : 'English',
        run: () => {
          App.prefs.lang = LANG === 'ru' ? 'en' : 'ru';
          savePrefs();
          // ?lang= из адреса сильнее сохранённого выбора — убираем его, чтобы выбор в меню сработал
          try {
            const url = new URL(global.location.href);
            if (url.searchParams.has('lang')) {
              url.searchParams.delete('lang');
              global.history.replaceState(null, '', url.toString());
            }
          } catch (err) { /* ignore */ }
          global.location.reload();
        },
      },
      {
        label: App.prefs.stars.indexOf(App.current) >= 0 ? t('removeFavorite') : t('addFavorite'),
        hint: '',
        run: () => {
          const list = App.prefs.stars;
          const at = list.indexOf(App.current);
          if (at >= 0) list.splice(at, 1);
          else if (App.current) list.push(App.current);
          savePrefs();
          renderDrawer();
          toast(at >= 0 ? t('removedFavorite') : t('addedFavorite'));
        },
      },
      {
        label: t('refreshNotebook'),
        hint: t('afterGitPull'),
        run: () => { refreshAll(); },
      },
      {
        label: t('notebookContents'),
        hint: '',
        run: () => { global.document.documentElement.classList.remove('no-scroll'); openDrawer(); },
      },
      {
        label: t('about'),
        hint: 'v1.4',
        run: () => openAbout(),
      },
    ];
    openSheet(t('menu'), items);
  }

  function openAbout() {
    const sheet = $('#sheet');
    sheet.innerHTML = '<div class="sheet-inner"><div class="sheet-grip"></div>'
      + '<div class="sheet-title">Zim Gateway</div><div class="about">'
      + `<p>${t('aboutP1')}</p>`
      + `<p>${t('aboutP2')}</p>`
      + `<p class="muted">${esc(t('aboutNotebook', { name: App.notebook.name, count: App.pages.size }))}</p>`
      + `<p class="muted">${esc(t('aboutVersion', { version: '1.4' }))}</p>`
      + '</div></div>';
    App.sheetItems = [];
    openOverlay(sheet, false);
  }

  function replaceBrokenImage(img) {
    const box = global.document.createElement('span');
    box.className = 'img-missing';
    box.textContent = t('imageNotFound') + decodeSafe(img.getAttribute('src') || '');
    img.replaceWith(box);
  }

  /** Картинки с loading="lazy" могут сломаться ещё до вставки в DOM — проверяем после рендера. */
  function fixBrokenImages() {
    for (const img of global.document.querySelectorAll('#main img')) {
      if (img.complete && img.naturalWidth === 0) replaceBrokenImage(img);
    }
  }

  function openLightbox(src) {
    const box = $('#lightbox');
    box.innerHTML = `<img src="${esc(src)}" alt="">`;
    box.hidden = false;
    requestAnimationFrame(() => box.classList.add('open'));
    box.addEventListener('click', () => {
      box.classList.remove('open');
      global.setTimeout(() => { box.hidden = true; }, 200);
    }, { once: true });
  }

  /* ------------------------------ запуск ------------------------------ */

  async function init() {
    App.prefs = loadPrefs();
    setLang(detectLang());
    App.prefs.lang = LANG;
    applyPrefs();
    applyLanguage();
    bindUi();

    const index = await loadIndex();
    App.base = index.base || '../';
    App.notebook = index.notebook || { name: 'Zim Gateway', home: '' };

    App.pages.clear();
    App.alias.clear();
    App.namespaces.clear();
    for (const page of index.pages) {
      App.pages.set(page.name, page);
      App.alias.set(page.name.replace(/_/g, ' '), page.name);
      const segments = page.name.split(':');
      for (let i = 1; i < segments.length; i++) App.namespaces.add(segments.slice(0, i).join(':'));
    }
    App.tree = buildTree(index.pages);

    const nbName = App.notebook.name || 'Zim Gateway';
    $('#nbName').textContent = nbName;
    $('#nbCount').textContent = pageCountText(App.pages.size);

    renderDrawer();
    await route();

    // Всё уже в assets: service worker нужен только браузерному варианту
    if ('serviceWorker' in global.navigator && location.protocol.indexOf('http') === 0) {
      global.navigator.serviceWorker.register('sw.js').catch(() => { /* не критично */ });
    }
  }

  function plural(n, one, few, many) {
    const mod10 = n % 10;
    const mod100 = n % 100;
    if (mod10 === 1 && mod100 !== 11) return one;
    if (mod10 >= 2 && mod10 <= 4 && (mod100 < 12 || mod100 > 14)) return few;
    return many;
  }

  /** «5 страниц» / «5 pages». */
  function pageCountText(n) {
    if (LANG === 'en') return n + ' ' + (n === 1 ? t('pageOne') : t('pageFew'));
    return n + ' ' + plural(n, t('pageOne'), t('pageFew'), t('pageMany'));
  }

  function fatal(err) {
    const main = $('#main');
    if (main) {
      main.innerHTML = `<div class="loaderr"><h2>${esc(t('startFailed'))}</h2><p>${esc(err && err.message || err)}</p>
        <p class="hint">${t('startFailedHint')}</p></div>`;
    }
  }

  if (typeof global.document !== 'undefined' && global.document.getElementById('main')) {
    global.document.addEventListener('DOMContentLoaded', () => {
      init().catch(fatal);
    });
  }

  /* --------------------------- экспорт для тестов ---------------------- */
  const api = {
    parsePage,
    parseBlocks,
    renderPage,
    inlineToHtml,
    splitCells,
    highlight,
    resolvePageRef,
    blocksToText,
    esc,
    isCopyableLine,
    stripEmphasis,
    copyText: (id) => copyBuffer.get(String(id)),
    setLang,
    getLang: () => LANG,
    t,
    formatSize,
    formatDate,
    pageCountText,
  };

  global.ZimView = api;
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
}(typeof window !== 'undefined' ? window : globalThis));
