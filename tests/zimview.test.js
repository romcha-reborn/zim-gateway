/* Тесты парсера zim-разметки. Запуск: node tests/zimview.test.js */
'use strict';

const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');

const {
  parsePage, renderPage, splitCells, highlight, resolvePageRef, inlineToHtml, blocksToText,
  isCopyableLine, stripEmphasis, copyText, setLang, getLang, t, formatSize, formatDate, pageCountText,
} = require('../viewer/zimview.js');

const ROOT = path.join(__dirname, '..');
let passed = 0;

function test(name, fn) {
  try {
    fn();
    passed++;
    console.log('  ok   ' + name);
  } catch (err) {
    console.error('  FAIL ' + name);
    console.error(err && err.stack || err);
    process.exitCode = 1;
  }
}

const ctx = (pageName, pageBase, pages) => ({
  pageName: pageName || 'Start',
  pageBase: pageBase || '',
  base: '../',
  pages: pages || new Map(),
  find: (name) => (pages && pages.has(name) ? name : null),
});

/* Как в живом приложении: имена на диске с «_», в ссылках — с пробелами. */
const makeCtx = (pageName, pageBase, names) => {
  const pages = new Map(names.map((n) => [n, { name: n }]));
  const alias = new Map(names.map((n) => [n.replace(/_/g, ' '), n]));
  return {
    pageName,
    pageBase,
    base: '../',
    pages,
    find: (n) => (pages.has(n) ? n : alias.get(String(n).replace(/_/g, ' ')) || null),
  };
};

const render = (text, c) => renderPage(parsePage(text), c || ctx()).html;

/* ------------------------------------------------------------- заголовки */

test('шапка файла отделяется от текста', () => {
  const page = parsePage('Content-Type: text/x-zim-wiki\nWiki-Format: zim 0.6\nCreation-Date: Mon, 12 May 2025 10:12:00 +0300\n\n====== Заголовок ======\n\nтекст\n');
  assert.strictEqual(page.meta['wiki-format'], 'zim 0.6');
  assert.strictEqual(page.meta['creation-date'], 'Mon, 12 May 2025 10:12:00 +0300');
  assert.strictEqual(page.blocks[0].type, 'heading');
  assert.strictEqual(page.blocks[0].text, 'Заголовок');
});

test('уровни заголовков как в Zim (====== → h1 … == → h5)', () => {
  const html = render('====== один ======\n\n===== два =====\n\n==== три ====\n\n=== четыре ===\n\n== пять ==\n');
  assert.ok(html.includes('<h1 id="один">один</h1>'), html);
  assert.ok(html.includes('<h2 id="два">два</h2>'), html);
  assert.ok(html.includes('<h3 id="три">три</h3>'), html);
  assert.ok(html.includes('<h4 id="четыре">четыре</h4>'), html);
  assert.ok(html.includes('<h5 id="пять">пять</h5>'), html);
});

test('заголовок попадает в оглавление', () => {
  const out = renderPage(parsePage('====== A ======\n\n===== B =====\n'), ctx());
  assert.deepStrictEqual(out.toc.map((t) => [t.level, t.text]), [[1, 'A'], [2, 'B']]);
});

/* --------------------------------------------------------------- inline  */

test('жирный, курсив, подчёркивание, зачёркивание', () => {
  const html = inlineToHtml('**жир** //кур// __подч__ ~~зач~~ x', ctx());
  assert.ok(html.includes('<strong>жир</strong>'));
  assert.ok(html.includes('<em>кур</em>'));
  assert.ok(html.includes('<mark class="mark">подч</mark>'), html);
  assert.ok(html.includes('<s>зач</s>'));
});

test('моноширинный фрагмент экранируется', () => {
  const html = inlineToHtml("''a < b''", ctx());
  assert.strictEqual(html, '<code class="verb">a &lt; b</code>');
});

test('подстрочный и надстрочный индекс', () => {
  const html = inlineToHtml('H_{2}O и mc^{2}', ctx());
  assert.ok(html.includes('H<sub>2</sub>O'));
  assert.ok(html.includes('mc<sup>2</sup>'));
});

test('тег @tag не съедает слово с собакой внутри', () => {
  const html = inlineToHtml('почта a@b.ru и тег @linux', ctx());
  assert.ok(html.includes('a@b.ru'), html);
  assert.ok(html.includes('<span class="tag">@linux</span>'), html);
});

test('HTML из текста экранируется', () => {
  const html = render('<script>alert(1)</script>');
  assert.ok(!html.includes('<script>'), html);
  assert.ok(html.includes('&lt;script&gt;'), html);
});

/* ---------------------------------------------------------------- ссылки  */

test('внутренняя ссылка ищется вверх по иерархии', () => {
  const pages = new Map([['Tasks:Scripting', {}], ['Start', {}]]);
  const c = ctx('Tasks:Terminal', 'Tasks', pages);
  assert.strictEqual(resolvePageRef('Scripting', c), 'Tasks:Scripting');
  assert.strictEqual(resolvePageRef('Start', c), 'Start');
  assert.strictEqual(resolvePageRef('+ Sub', c), 'Tasks:Terminal:Sub');
  assert.strictEqual(resolvePageRef(':Tasks:Scripting', c), 'Tasks:Scripting');
  assert.strictEqual(resolvePageRef('OS:Windows', ctx('OS:Linux', 'OS', pages)), 'OS:Windows');
});

test('ссылка на существующую страницу и на отсутствующую', () => {
  const pages = new Map([['Tasks:Scripting', {}]]);
  const html = inlineToHtml('[[Tasks:Scripting|скрипты]] и [[OS:Windows]]', ctx('Start', '', pages));
  assert.ok(html.includes('class="ilink"'), html);
  assert.ok(html.includes('скрипты'), html);
  assert.ok(html.includes('ilink missing'), html);
});

test('внешняя ссылка открывается в новой вкладке', () => {
  const html = inlineToHtml('[[http://zim-wiki.org|Zim]]', ctx());
  assert.ok(html.includes('href="http://zim-wiki.org"'), html);
  assert.ok(html.includes('target="_blank"'), html);
  assert.ok(html.includes('>Zim</a>'), html);
});

test('голый URL становится ссылкой, точка в конце не входит', () => {
  const html = inlineToHtml('см. https://example.org/a.', ctx());
  assert.ok(html.includes('href="https://example.org/a"'), html);
  assert.ok(html.trim().endsWith('.'), html);
});

/* ---------------------------------------------------------------- список  */

test('вложенные списки', () => {
  const html = render('* один\n* два\n\t* два-а\n');
  assert.ok(html.includes('<ul><li>'), html);
  assert.ok((html.match(/<ul>/g) || []).length === 2, html);
  assert.ok(html.includes('два-а'), html);
});

test('нумерованный список сохраняет начало', () => {
  const html = render('3. три\n4. четыре\n');
  assert.ok(html.includes('<ol start="3">'), html);
});

test('чекбоксы Zim: [*], [x], [ ]', () => {
  const html = render('[*] сделано\n[x] тоже\n[ ] нет\n');
  assert.ok(html.includes('class="cb dot"'), html);
  assert.ok(html.includes('class="cb box on"'), html);
  assert.ok(html.includes('class="cb box"'), html);
  assert.ok(html.includes('cb-list'), html);
});

/* --------------------------------------------------------------- таблицы  */

test('разбор ячеек с экранированной чертой', () => {
  assert.deepStrictEqual(splitCells('|a|b\\|c|d|'), ['a', 'b|c', 'd']);
});

test('таблица: заголовок, выравнивание, разметка в ячейках', () => {
  const html = render("|Команда|Что|Пример|\n|:--|:--:|--:|\n|''cd''|переход|cd /tmp|\n");
  assert.ok(html.includes('<table>'), html);
  assert.strictEqual((html.match(/<th[ >]/g) || []).length, 3);
  assert.strictEqual((html.match(/<td[ >]/g) || []).length, 3);
  assert.ok(html.includes('text-align:left'));
  assert.ok(html.includes('text-align:center'));
  assert.ok(html.includes('text-align:right'));
  assert.ok(html.includes('<code class="verb">cd</code>'), html);
});

test('маркер переноса < в заголовке убирается', () => {
  const cells = splitCells('|H1 <|H2|');
  assert.deepStrictEqual(cells, ['H1 <', 'H2']);
  const html = render('|H1 <|H2|\n|:--|:--|\n|a|b|\n');
  assert.ok(html.includes('<th style="text-align:left">H1</th>'), html);
});

/* ------------------------------------------------------------------- код  */

test('объект code: язык, содержимое, подсветка', () => {
  const html = render('{{{code: lang="bash" linenumbers="False"\n#! /bin/bash\nset -x\necho hi\n}}}\n');
  assert.ok(html.includes('<pre>'), html);
  assert.ok(html.includes('tok-c'), html);
  assert.ok(html.includes('set'), html);
});

test('объект code с номерами строк', () => {
  const html = render('{{{code: lang="python" linenumbers="True"\nprint(1)\n}}}\n');
  assert.ok(html.includes('codeblock numbered'), html);
  assert.ok(html.includes('class="line"'), html);
});

test('дословный блок \'\'\' не разбирает разметку', () => {
  const html = render("'''\n**не жирный**\n[[не ссылка]]\n'''\n");
  assert.ok(html.includes('**не жирный**'), html);
  assert.ok(html.includes('[[не ссылка]]'), html);
});

test('подсветка не ломает экранирование', () => {
  const html = highlight('if (a < b) { return "x"; }', 'js');
  assert.ok(html.includes('&lt;'), html);
  assert.ok(html.includes('tok-k'), html);
  assert.ok(html.includes('tok-s'), html);
});

/* --------------------------------------------------------------- картинки */

test('картинка: путь относительно страницы и ширина', () => {
  const html = inlineToHtml('{{./attachments/pic.png?width=300|подпись}}', ctx('Tasks:Scripting', 'Tasks/Scripting'));
  assert.ok(html.includes('src="../Tasks/Scripting/attachments/pic.png"'), html);
  assert.ok(html.includes('width:300px'), html);
  assert.ok(html.includes('alt="подпись"'), html);
});

test('не-картинка превращается в файл-ссылку', () => {
  const html = inlineToHtml('{{./attachments/doc.pdf}}', ctx('X', 'X'));
  assert.ok(html.includes('class="file"'), html);
  assert.ok(html.includes('href="../X/attachments/doc.pdf"'), html);
});

/* ------------------------- регрессии по реальному блокноту (Windows-пути) */

test('картинка с обратным слэшем: ..\\file.jpg от папки страницы', () => {
  const html = inlineToHtml('{{..\\sql_order_sequence.jpg}}', ctx('Database&LLM:PostgreSQL', 'Database&LLM/PostgreSQL'));
  assert.ok(html.includes('src="../Database%26LLM/sql_order_sequence.jpg"'), html);
  assert.ok(!html.includes('..%5C'), html);
});

test('картинка: ./file.jpeg лежит в папке страницы, а не рядом с ней', () => {
  const html = inlineToHtml('{{./dev_tools.jpeg?width=600}}', ctx('GUI Apps&Service', 'GUI_Apps&Service'));
  assert.ok(html.includes('src="../GUI_Apps%26Service/dev_tools.jpeg"'), html);
  assert.ok(html.includes('width:600px'), html);
});

test('картинка: ../file.png и ..\\..\\Sub\\file.png поднимаются на нужный уровень', () => {
  const up = inlineToHtml('{{../wg_status_cmd.png?width=400}}', ctx('CLI Apps&Tools:wg', 'CLI_Apps&Tools/wg'));
  assert.ok(up.includes('src="../CLI_Apps%26Tools/wg_status_cmd.png"'), up);

  const deep = inlineToHtml('{{..\\..\\Tasks\\win7.png}}', ctx('CLI Apps&Tools:strongSwan', 'CLI_Apps&Tools/strongSwan'));
  assert.ok(deep.includes('src="../Tasks/win7.png"'), deep);
});

test('ссылка с пробелами находит страницу с подчёркиваниями', () => {
  const pages = new Map([['CLI_Apps&Tools:cron', { name: 'CLI_Apps&Tools:cron' }]]);
  const c = ctx('CLI Apps&Tools:iptables', 'CLI_Apps&Tools/iptables', pages);
  c.find = (name) => {
    if (pages.has(name)) return name;
    const spaced = name.replace(/_/g, ' ');
    for (const key of pages.keys()) if (key.replace(/_/g, ' ') === spaced) return key;
    return null;
  };
  const html = inlineToHtml('[[CLI Apps&Tools:cron|cron]]', c);
  assert.ok(html.includes('href="#/CLI_Apps&amp;Tools:cron"'), html);
  assert.ok(!html.includes('missing'), html);
});

/* ----------------------------------------------------- переносы строк Zim */

test('переводы строк внутри абзаца сохраняются как <br>', () => {
  const html = render('Первая строка\nВторая строка\nТретья\n');
  assert.ok(html.includes('Первая строка<br>Вторая строка<br>Третья'), html);
  assert.strictEqual((html.match(/<p>/g) || []).length, 1, html);
});

test('блок из bold-строк Zim не слипается в одну строку', () => {
  const src = 'Библиотеки в venv:\n'
    + '**__sudo apt install python3-venv__**\n'
    + '**__python3 -m venv ~/venvs/env__**\n'
    + '**__source ~/venvs/env/bin/activate__**\n'
    + '**__pip install telethon__**\n';
  const html = render(src);
  assert.strictEqual((html.match(/<br>/g) || []).length, 4, html);
  assert.strictEqual((html.match(/<strong><mark class="mark">/g) || []).length, 4, html);
});

/* --------------------------------------------------------- заголовки-якоря */

test('якорь заголовка строится как в Zim (heading_to_anchor)', () => {
  const html = render('===== Curl в Windows =====\n');
  assert.ok(html.includes('id="curl-в-windows"'), html);
});

test('ссылка с якорем ведёт на страницу и сохраняет якорь', () => {
  const html = inlineToHtml('[[CLI Apps&Tools:curl#curl-в-windows|curl]]',
    makeCtx('Start', '', ['CLI_Apps&Tools:curl']));
  assert.ok(html.includes('href="#/CLI_Apps&amp;Tools:curl#curl-%D0%B2-windows"'), html);
  assert.ok(!html.includes('missing'), html);
});


/* ------------------------------------------------- кнопка «скопировать» */

test('блок кода получает кнопку копирования с исходным текстом', () => {
  const out = renderPage(parsePage('{{{code: lang="bash"\necho one\necho two\n}}}\n'), ctx());
  const m = /<button class="copy" data-copy="(\d+)"/.exec(out.html);
  assert.ok(m, out.html);
  assert.strictEqual(copyText(m[1]), 'echo one\necho two');
});

test('нумерованный блок кода тоже копируется без номеров строк', () => {
  const out = renderPage(parsePage('{{{code: lang="py" linenumbers="True"\na = 1\nb = 2\n}}}\n'), ctx());
  const m = /<button class="copy" data-copy="(\d+)"/.exec(out.html);
  assert.ok(m, out.html);
  assert.strictEqual(copyText(m[1]), 'a = 1\nb = 2');
});

test('строка целиком bold/mark получает кнопку со своим текстом без разметки', () => {
  const out = renderPage(parsePage('**__sudo apt install python3-venv__**\n'), ctx());
  const m = /<button class="copy inline" data-copy="(\d+)"/.exec(out.html);
  assert.ok(m, out.html);
  assert.strictEqual(copyText(m[1]), 'sudo apt install python3-venv');
});

test('обычный абзац и жирное слово внутри фразы кнопки не получают', () => {
  const plain = renderPage(parsePage('Просто текст без разметки.\n'), ctx()).html;
  assert.ok(!plain.includes('button class="copy'), plain);
  const mixed = renderPage(parsePage('**Жирное** слово в середине фразы.\n'), ctx()).html;
  assert.ok(!mixed.includes('button class="copy'), mixed);
});

test('isCopyableLine и stripEmphasis разбирают вложенную разметку', () => {
  assert.strictEqual(isCopyableLine('**a**'), true);
  assert.strictEqual(isCopyableLine('__a__'), true);
  assert.strictEqual(isCopyableLine('**__a__**'), true);
  assert.strictEqual(isCopyableLine('**a** и **b**'), false);
  assert.strictEqual(isCopyableLine('**a**\n**b**'), false);
  assert.strictEqual(stripEmphasis('**__cmd__**'), 'cmd');
});

test('регрессия: bold+mark строка внутри абзаца получает кнопку копирования', () => {
  // Раньше isCopyableLine получал весь абзац с «\n» и кнопка была только у одинокой строки в конце файла.
  const src = 'Введите команду:\n**__sudo apt update__**\nзатем нажмите Enter.\n';
  const out = renderPage(parsePage(src), ctx());
  const m = /<button class="copy inline" data-copy="(\d+)"/.exec(out.html);
  assert.ok(m, out.html);
  assert.strictEqual(copyText(m[1]), 'sudo apt update');
  // кнопка стоит сразу после своей строки, до <br>, а не в конце абзаца
  assert.ok(out.html.includes('sudo apt update</mark></strong><button class="copy inline"'), out.html);
  assert.ok(out.html.indexOf('<button') < out.html.lastIndexOf('<br>'), out.html);
  assert.ok(out.html.includes('затем нажмите Enter.'), out.html);
});

test('регрессия: у каждой bold+mark строки в блоке своя кнопка и свой текст', () => {
  const src = 'Библиотеки в venv:\n'
    + '**__python3 -m venv ~/venvs/env__**\n'
    + '**__source ~/venvs/env/bin/activate__**\n'
    + '**__pip install telethon__**\n';
  const out = renderPage(parsePage(src), ctx());
  const ids = Array.from(out.html.matchAll(/<button class="copy inline" data-copy="(\d+)"/g), (m) => m[1]);
  assert.deepStrictEqual(ids.map(copyText), [
    'python3 -m venv ~/venvs/env',
    'source ~/venvs/env/bin/activate',
    'pip install telethon',
  ]);
  assert.strictEqual((out.html.match(/<br>/g) || []).length, 3, out.html);
});

test('регрессия: bold+mark строка с отступом (indent) тоже получает кнопку', () => {
  const out = renderPage(parsePage('\t**__make install__**\n'), ctx());
  const m = /<button class="copy inline" data-copy="(\d+)"/.exec(out.html);
  assert.ok(m, out.html);
  assert.strictEqual(copyText(m[1]), 'make install');
});

test('регрессия: жирное слово в строке с обычным текстом кнопки не получает', () => {
  const out = renderPage(parsePage('Обычный текст\nи **__кусок__** строки дальше\n'), ctx());
  assert.ok(!out.html.includes('<button class="copy inline"'), out.html);
});

/* ------------------------------------------------------------ язык ru/en */

test('английский язык: подписи кнопок и форматирование', () => {
  try {
    assert.strictEqual(getLang(), 'ru');
    setLang('en');
    assert.strictEqual(t('copy'), 'Copy');
    assert.strictEqual(t('refreshed', { count: 5 }), 'Refreshed: 5 pages');
    const out = renderPage(parsePage('**__make all__**\n'), ctx());
    assert.ok(out.html.includes('aria-label="Copy"'), out.html);
    assert.ok(out.html.includes('title="Copy"'), out.html);
    assert.strictEqual(copyText(/data-copy="(\d+)"/.exec(out.html)[1]), 'make all');
    assert.strictEqual(formatSize(2048), '2.0 KB');
    assert.strictEqual(formatDate(new Date(2026, 11, 17)), 'Dec 17, 2026');
    assert.strictEqual(pageCountText(1), '1 page');
    assert.strictEqual(pageCountText(3), '3 pages');
  } finally {
    setLang('ru');
  }
});

test('русский язык: подписи и форматирование по умолчанию', () => {
  assert.strictEqual(getLang(), 'ru');
  assert.strictEqual(t('copy'), 'Скопировать');
  assert.strictEqual(formatSize(2048), '2,0 КБ');
  assert.strictEqual(formatDate(new Date(2026, 11, 17)), '17.12.2026');
  assert.strictEqual(pageCountText(1), '1 страница');
  assert.strictEqual(pageCountText(2), '2 страницы');
  assert.strictEqual(pageCountText(5), '5 страниц');
  assert.strictEqual(pageCountText(11), '11 страниц');
  const out = renderPage(parsePage('**__make all__**\n'), ctx());
  assert.ok(out.html.includes('aria-label="Скопировать"'), out.html);
});

test('демо-блокнот разбирается без ошибок и без сырой разметки', () => {
  const files = [];
  const walk = (dir) => {
    for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
      const full = path.join(dir, entry.name);
      if (entry.isDirectory()) walk(full);
      else if (entry.name.endsWith('.txt')) files.push(full);
    }
  };
  walk(path.join(ROOT, 'sample-notebook'));
  assert.ok(files.length >= 5, 'найдено файлов: ' + files.length);

  const missing = [];
  for (const file of files) {
    const rel = path.relative(path.join(ROOT, 'sample-notebook'), file).replace(/\\/g, '/');
    const name = rel.replace(/\.txt$/, '').replace(/\//g, ':');
    const page = parsePage(fs.readFileSync(file, 'utf8'));
    const out = renderPage(page, ctx(name, rel.replace(/\.txt$/, '')));
    assert.ok(out.html.length > 0, file);
    assert.ok(!/\{\{|\}\}/.test(out.html), 'осталась разметка картинки в ' + rel);
    assert.ok(!/\[\[|\]\]/.test(out.html), 'осталась разметка ссылки в ' + rel);
    assert.ok(blocksToText(page.blocks).length > 0, file);

    // все картинки и вложения демо-блокнота должны существовать на диске
    for (const m of out.html.matchAll(/<(?:img|a class="file")[^>]*?(?:src|href)="([^"]+)"/g)) {
      const target = path.join(ROOT, 'sample-notebook', decodeURIComponent(m[1].replace(/^\.\.\//, '')));
      if (!fs.existsSync(target)) missing.push(rel + ' → ' + m[1]);
    }
  }
  assert.deepStrictEqual(missing, [], 'не найдены файлы:\n' + missing.join('\n'));
});

test('пустой файл не роняет парсер', () => {
  const out = renderPage(parsePage(''), ctx());
  assert.strictEqual(out.html, '');
  assert.deepStrictEqual(out.toc, []);
});

console.log('\nпройдено: ' + passed);
