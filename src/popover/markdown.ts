import { Marked } from 'marked';
import DOMPurify from 'dompurify';

export type UrlKind = 'image' | 'link' | 'markdown';

/**
 * 相対パスを解決する関数。既定では baseUrl を基準に URL を組み立てます。
 * 単一 HTML に画像を埋め込みたい場合などは、ここで data: URL を返せます。
 */
export type ResolveUrl = (url: string, kind: UrlKind, baseUrl: string) => string;

export const defaultResolveUrl: ResolveUrl = (url, _kind, baseUrl) => {
  if (/^([a-z][a-z0-9+.-]*:|#|\/\/)/i.test(url)) return url; // 絶対 URL・data:・ページ内リンク
  try {
    return new URL(url, baseUrl).href;
  } catch {
    return url;
  }
};

const marked = new Marked({ gfm: true, breaks: true, async: false });

/** HTML をサニタイズし、リンクと画像のパスを解決した DocumentFragment にします */
export function sanitizeToFragment(html: string, baseUrl: string, resolveUrl: ResolveUrl): DocumentFragment {
  const clean = DOMPurify.sanitize(html, {
    USE_PROFILES: { html: true },
    ADD_ATTR: ['target'],
  });
  const tpl = document.createElement('template');
  tpl.innerHTML = clean;
  const frag = tpl.content;

  for (const img of Array.from(frag.querySelectorAll('img'))) {
    const src = img.getAttribute('src');
    if (src) img.setAttribute('src', resolveUrl(src, 'image', baseUrl));
    img.setAttribute('loading', 'lazy');
    img.setAttribute('decoding', 'async');
  }
  for (const a of Array.from(frag.querySelectorAll('a[href]'))) {
    const href = a.getAttribute('href')!;
    if (href.startsWith('#')) continue;
    a.setAttribute('href', resolveUrl(href, 'link', baseUrl));
    a.setAttribute('target', '_blank');
    a.setAttribute('rel', 'noopener noreferrer');
  }
  return frag;
}

/** Markdown を安全な DOM に変換します */
export function renderMarkdown(
  markdown: string,
  baseUrl: string,
  resolveUrl: ResolveUrl = defaultResolveUrl,
): DocumentFragment {
  const html = marked.parse(markdown) as string;
  return sanitizeToFragment(html, baseUrl, resolveUrl);
}
