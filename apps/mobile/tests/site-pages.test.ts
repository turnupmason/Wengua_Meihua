/** 官网静态四页（site/public）与首页共用一套外壳：样式、页脚、脚本四份一字不差，页脚与 WebWelcome 的一致。 */
import { existsSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { renderToString } from 'react-dom/server';
import { createElement } from 'react';
import { describe, expect, it } from 'vitest';
import { WORDS } from '../src/keepTail';
import { SITE_META } from '../src/site/meta';
import { Site } from '../src/site/Site';

const pub = resolve(process.cwd(), '../../site/public');
const read = (f: string) => readFileSync(resolve(pub, f), 'utf8').replaceAll('href="https://wengualabs.com/', 'href="/');
const pages = ['support.html', 'privacy.html', 'terms.html', '404.html'];
const cut = (s: string, from: string, to: string) => s.slice(s.indexOf(from), s.indexOf(to));
const footLinks = (html: string) => [...cut(html, '<footer', '</footer>').matchAll(/<a [^>]*href="([^"]+)"[^>]*>([^<]+)</g)].map((m) => [m[1], m[2]]);

describe('官网静态四页', () => {
  it('样式、页脚与脚本四份相同', () => {
    for (const f of pages.slice(1)) {
      expect(cut(read(f), '<style>', '</style>'), f).toBe(cut(read(pages[0]), '<style>', '</style>'));
      expect(cut(read(f), '<footer', '</html>'), f).toBe(cut(read(pages[0]), '<footer', '</html>'));
    }
    expect(read(pages[0])).toContain(`'${WORDS}'`);
  });

  it('引用的字体文件都在', () => {
    const css = readFileSync('src/site-shell.css', 'utf8') + read(pages[0]);
    const fonts = [...new Set([...css.matchAll(/\/fonts\/((?:site|meihua)-heading-\w+\.woff2)/g)].map((m) => m[1]))];
    expect(fonts).toHaveLength(2);
    for (const f of fonts) expect(existsSync(resolve(pub, 'fonts', f)), f).toBe(true);
  });

  it('目录指得到、页内锚点都在', () => {
    for (const f of pages) {
      const html = read(f);
      for (const [, id] of html.matchAll(/href="#([\w-]+)"/g)) expect(html, `${f}#${id}`).toContain(`id="${id}"`);
    }
    for (const id of ['almanac', 'english', 'cancel', 'refund', 'records', 'login']) expect(read('support.html')).toContain(`id="${id}"`); // 黄历 App 与旧信件里的链接
  });
});

describe('官网三页预渲染', () => {
  it('服务器上出得来正文，页脚与静态页相同，各页有自己的标题', () => {
    for (const page of ['home', 'about', 'welcome'] as const) {
      const html = renderToString(createElement(Site, { initial: page }));
      expect(html).toContain('<h1');
      expect(html.startsWith('<div class="ww')).toBe(true); // scripts/prerender-site.mjs 在这个标签后面插夜间脚本
      expect(footLinks(html)).toEqual(footLinks(read(pages[0])));
    }
    expect(new Set(Object.values(SITE_META).map((m) => m.title)).size).toBe(3);
  });
});

it('隐私政策写全黄历会发给服务器的：预产期、几项推算，中英文都有', () => {
  const p = read('privacy.html').replace(/<\/?span[^>]*>/g, '');
  for (const w of ['填了预产期的，连同预产期一起发送', '「出行看日子」、「古书论日」和「宿曜」', '哪年哪月动工', 'the due date if you entered one', '出行看日子 (travel dates)']) expect(p).toContain(w);
  expect(p).not.toMatch(/只有八字合婚|The one exception/);
});
