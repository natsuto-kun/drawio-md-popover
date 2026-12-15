import type { DiagramPage } from './load.js';

/**
 * 1つのノード（または矢印）に設定されたポップアップ用の内容。
 *
 * draw.io の「データを編集」(Ctrl/Cmd+M) でプロパティを追加すると、
 * XML では <object id="..." md="..."> の属性として保存されます。
 */
export interface CellNote {
  /** セル ID（SVG の data-cell-id と一致します） */
  id: string;
  /** ノードのラベル（HTML タグを除いたテキスト） */
  label: string;
  /** インラインの Markdown（既定のプロパティ名は `md`） */
  markdown?: string;
  /** 外部 Markdown ファイルへのパス（既定のプロパティ名は `md-src`） */
  markdownSrc?: string;
  /** draw.io 標準の「ノート」(note プロパティ、HTML) */
  html?: string;
  /** 矢印（エッジ）かどうか */
  edge: boolean;
}

export interface ExtractOptions {
  /** インライン Markdown のプロパティ名。既定 `md` */
  attr?: string;
  /** 外部 Markdown ファイルのプロパティ名。既定 `md-src` */
  srcAttr?: string;
  /** draw.io 標準ノート（HTML）のプロパティ名。null で無効。既定 `note` */
  noteAttr?: string | null;
}

export interface PageNotes {
  page: DiagramPage;
  notes: Map<string, CellNote>;
  /** ページ内の全セル ID（SVG とページの突き合わせに使います） */
  cellIds: Set<string>;
}

function htmlToText(html: string): string {
  if (!/[<&]/.test(html)) return html.trim();
  const doc = new DOMParser().parseFromString(html, 'text/html');
  return (doc.body.textContent ?? '').replace(/\s+/g, ' ').trim();
}

function nonEmpty(v: string | null): string | undefined {
  return v != null && v.trim() !== '' ? v : undefined;
}

/** 1ページ分のモデルから、ポップアップ内容を持つセルを集めます */
export function extractNotes(page: DiagramPage, options: ExtractOptions = {}): PageNotes {
  const attr = options.attr ?? 'md';
  const srcAttr = options.srcAttr ?? 'md-src';
  const noteAttr = options.noteAttr === undefined ? 'note' : options.noteAttr;

  const notes = new Map<string, CellNote>();
  const cellIds = new Set<string>();

  const root = Array.from(page.model.children).find((c) => c.localName === 'root');
  if (!root) return { page, notes, cellIds };

  for (const el of Array.from(root.children)) {
    // 独自プロパティを持つセルは <object>/<UserObject> が <mxCell> を包む形になります
    const isWrapper = el.localName === 'object' || el.localName === 'UserObject';
    const cell = isWrapper
      ? Array.from(el.children).find((c) => c.localName === 'mxCell') ?? null
      : el.localName === 'mxCell'
        ? el
        : null;
    const id = el.getAttribute('id');
    if (!id || !cell) continue;
    cellIds.add(id);
    if (!isWrapper) continue;

    const markdown = nonEmpty(el.getAttribute(attr));
    const markdownSrc = nonEmpty(el.getAttribute(srcAttr));
    const html = noteAttr ? nonEmpty(el.getAttribute(noteAttr)) : undefined;
    if (!markdown && !markdownSrc && !html) continue;

    notes.set(id, {
      id,
      label: htmlToText(el.getAttribute('label') ?? ''),
      markdown,
      markdownSrc,
      html,
      edge: cell.getAttribute('edge') === '1',
    });
  }

  return { page, notes, cellIds };
}

/**
 * SVG に含まれるセル ID と最もよく一致するページを選びます。
 * （.drawio.svg には全ページの XML が入っていても、描画されるのは1ページだけのため）
 */
export function pickPage(pages: PageNotes[], svgCellIds: Iterable<string>): PageNotes | null {
  if (pages.length === 0) return null;
  const ids = Array.from(svgCellIds);
  if (ids.length === 0) return pages[0];

  let best = pages[0];
  let bestScore = -1;
  for (const p of pages) {
    let score = 0;
    for (const id of ids) if (p.cellIds.has(id)) score++;
    if (score > bestScore) {
      best = p;
      bestScore = score;
    }
  }
  return best;
}
