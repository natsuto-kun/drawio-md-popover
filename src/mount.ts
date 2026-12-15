import type { Placement } from './types.js';
import { getEmbeddedXml, parseMxfile } from './parser/load.js';
import { extractNotes, pickPage, type CellNote, type ExtractOptions } from './parser/extract.js';
import { addBadge, collectCells, makeResponsive, parseSvg } from './render/svg.js';
import { defaultResolveUrl, renderMarkdown, sanitizeToFragment, type ResolveUrl } from './popover/markdown.js';
import { Popover } from './popover/popover.js';

export type Trigger = 'hover' | 'click';

export interface MountOptions extends ExtractOptions {
  /** draw.io が書き出した SVG の文字列（必須） */
  svg: string;
  /**
   * .drawio の XML 文字列。省略時は SVG に埋め込まれた XML（content 属性）を使います。
   * 「図のコピーを含める」をオフにして書き出した SVG の場合に指定してください。
   */
  xml?: string;
  /** Markdown 内の相対パス（画像・リンク・md-src）の基準 URL。既定は document.baseURI */
  baseUrl?: string;
  /** 'hover'（既定）: ホバーで表示、クリックで固定 / 'click': クリックでのみ表示 */
  trigger?: Trigger;
  /** ポップアップの表示位置。既定 'right-start'（入りきらなければ自動で反転） */
  placement?: Placement;
  /** ノートのあるセルに目印を付けるか。既定 true */
  badges?: boolean;
  /** 表示までの待ち時間 (ms)。既定 120 */
  showDelay?: number;
  /** 非表示までの猶予 (ms)。ポップアップ内へマウスを移すための時間。既定 200 */
  hideDelay?: number;
  /** 相対パスの解決方法を差し替えます */
  resolveUrl?: ResolveUrl;
  /** md-src の読み込み方法を差し替えます。既定は fetch */
  loadMarkdown?: (url: string) => Promise<string>;
  /** ポップアップ要素を追加する場所。既定は target */
  popoverHost?: ShadowRoot | HTMLElement;
  onShow?: (note: CellNote) => void;
  onHide?: () => void;
}

export interface MountedDiagram {
  /** 描画した SVG 要素 */
  svg: SVGSVGElement;
  /** ノートを持つセル */
  notes: CellNote[];
  /** data-cell-id が見つからず、紐付けできなかった場合に true */
  missingCellIds: boolean;
  show(id: string): Promise<void>;
  hide(): void;
  setTrigger(trigger: Trigger): void;
  destroy(): void;
}

const isInside = (node: EventTarget | null, container: Element): boolean =>
  node instanceof Node && container.contains(node);

/**
 * SVG を target に描画し、ノートのあるセルにポップアップを設定します。
 */
export async function mount(target: HTMLElement | ShadowRoot, options: MountOptions): Promise<MountedDiagram> {
  const baseUrl = options.baseUrl ?? document.baseURI;
  const resolveUrl = options.resolveUrl ?? defaultResolveUrl;
  const loadMarkdown =
    options.loadMarkdown ??
    (async (url: string) => {
      const res = await fetch(url);
      if (!res.ok) throw new Error(`${res.status} ${res.statusText}`);
      // 開発サーバーなどが 404 の代わりに index.html を返す場合に備える
      const text = await res.text();
      if (/^\s*<(!doctype\s+html|html[\s>])/i.test(text)) {
        throw new Error(`${url} が見つかりません（HTML ページが返されました）`);
      }
      return text;
    });
  const showDelay = options.showDelay ?? 120;
  const hideDelay = options.hideDelay ?? 200;
  let trigger: Trigger = options.trigger ?? 'hover';

  // 1. SVG と XML を読み込む
  const svg = parseSvg(options.svg);
  const xml = options.xml ?? getEmbeddedXml(svg);
  if (!xml) {
    throw new Error(
      'SVG に図のデータが含まれていません。draw.io で「図のコピーを含める」を有効にして書き出すか、xml（.drawio ファイル）を指定してください。',
    );
  }
  const pages = (await parseMxfile(xml)).map((p) => extractNotes(p, options));
  const svgCells = collectCells(svg);
  const page = pickPage(pages, svgCells.keys());
  makeResponsive(svg);
  target.appendChild(svg);

  // 2. セルとノートを紐付ける
  const notes = new Map<string, CellNote>();
  const cellEls = new Map<string, SVGGElement>();
  for (const [id, note] of page?.notes ?? []) {
    const el = svgCells.get(id);
    if (!el) continue;
    notes.set(id, note);
    cellEls.set(id, el);
    el.classList.add('dmp-cell');
    el.dataset.dmpNote = id;
    el.setAttribute('tabindex', '0');
    el.setAttribute('role', 'button');
    el.setAttribute('aria-haspopup', 'dialog');
    el.setAttribute('aria-label', `${note.label || id} の詳細を表示`);
  }
  const missingCellIds = svgCells.size === 0 && (page?.notes.size ?? 0) > 0;
  if (missingCellIds) {
    console.warn(
      '[drawio-md-popover] SVG に data-cell-id がありません。draw.io の書き出しで「最適化」をオフにするか、「セルのメタデータを埋め込む」をオンにしてください。',
    );
  }
  if (options.badges !== false) {
    // レイアウト確定後に目印を描く
    requestAnimationFrame(() => {
      for (const [id, el] of cellEls) addBadge(el, notes.get(id)!.edge);
    });
  }

  // 3. ポップアップ
  const popover = new Popover(options.popoverHost ?? target, options.placement);
  const mdCache = new Map<string, Promise<string>>();
  let activeId: string | null = null;
  let pinned = false;
  let showTimer = 0;
  let hideTimer = 0;
  let token = 0;

  const clearTimers = () => {
    clearTimeout(showTimer);
    clearTimeout(hideTimer);
  };

  const message = (text: string, cls: string): Node => {
    const p = document.createElement('p');
    p.className = cls;
    p.textContent = text;
    return p;
  };

  const buildContent = async (note: CellNote): Promise<Node> => {
    if (note.markdown) return renderMarkdown(note.markdown, baseUrl, resolveUrl);
    if (note.markdownSrc) {
      const url = resolveUrl(note.markdownSrc, 'markdown', baseUrl);
      let p = mdCache.get(url);
      if (!p) {
        p = loadMarkdown(url);
        mdCache.set(url, p);
        p.catch(() => mdCache.delete(url));
      }
      // 外部ファイル内の画像は、その .md ファイルの場所を基準に解決
      return renderMarkdown(await p, url, resolveUrl);
    }
    return sanitizeToFragment(note.html ?? '', baseUrl, resolveUrl);
  };

  const setActive = (id: string | null) => {
    for (const [cid, el] of cellEls) {
      const on = cid === id;
      el.classList.toggle('dmp-active', on);
      if (on) el.setAttribute('aria-expanded', 'true');
      else el.removeAttribute('aria-expanded');
    }
  };

  const open = async (id: string) => {
    const note = notes.get(id);
    const el = cellEls.get(id);
    if (!note || !el) return;
    clearTimers();
    const my = ++token;
    activeId = id;
    setActive(id);
    el.setAttribute('aria-controls', popover.el.id);

    const pending = note.markdownSrc && !note.markdown;
    if (pending) popover.show(el, message('読み込み中…', 'dmp-loading'), note.label);
    try {
      const content = await buildContent(note);
      if (my !== token) return;
      if (pending) popover.setContent(content);
      else popover.show(el, content, note.label);
    } catch (e) {
      if (my !== token) return;
      popover.show(el, message(`内容を読み込めませんでした（${(e as Error).message}）`, 'dmp-error'), note.label);
    }
    options.onShow?.(note);
  };

  const close = () => {
    clearTimers();
    token++;
    if (!popover.isOpen && activeId === null) return;
    popover.hide();
    activeId = null;
    pinned = false;
    setActive(null);
    options.onHide?.();
  };

  const scheduleShow = (id: string) => {
    clearTimers();
    if (activeId === id) return;
    // 別のセルへ移ったときは待たずに切り替える
    const delay = popover.isOpen ? 0 : showDelay;
    showTimer = window.setTimeout(() => void open(id), delay);
  };

  const scheduleHide = () => {
    if (pinned) return;
    clearTimeout(showTimer);
    clearTimeout(hideTimer);
    hideTimer = window.setTimeout(close, hideDelay);
  };

  const cellFrom = (node: EventTarget | null): SVGGElement | null => {
    let el = node instanceof Element ? node : null;
    while (el && el !== svg) {
      if (el instanceof SVGGElement && el.dataset.dmpNote) return el;
      el = el.parentElement;
    }
    return null;
  };

  // --- イベント ---
  // マウスが乗っている一番内側のセルだけに .dmp-hover を付ける
  let hovered: SVGGElement | null = null;
  const setHovered = (cell: SVGGElement | null) => {
    if (hovered === cell) return;
    hovered?.classList.remove('dmp-hover');
    hovered = cell;
    cell?.classList.add('dmp-hover');
  };

  const onPointerOver = (e: PointerEvent) => {
    if (e.pointerType === 'touch') return;
    const cell = cellFrom(e.target);
    setHovered(cell);
    if (trigger !== 'hover' || pinned) return;
    if (cell) scheduleShow(cell.dataset.dmpNote!);
  };
  const onPointerOut = (e: PointerEvent) => {
    if (e.pointerType === 'touch') return;
    const from = cellFrom(e.target);
    if (!from) return;
    const to = cellFrom(e.relatedTarget);
    if (!to) setHovered(null);
    if (trigger !== 'hover') return;
    if (to === from || isInside(e.relatedTarget, popover.el)) return;
    if (!to) scheduleHide();
  };
  const onClick = (e: MouseEvent) => {
    const cell = cellFrom(e.target);
    if (!cell) return;
    const id = cell.dataset.dmpNote!;
    if (pinned && activeId === id) {
      close();
      return;
    }
    pinned = true;
    void open(id);
  };
  const onKeyDown = (e: KeyboardEvent) => {
    if (e.key === 'Escape' && popover.isOpen) {
      const el = activeId ? cellEls.get(activeId) : null;
      close();
      if (el && isInside(document.activeElement, popover.el)) (el as unknown as HTMLElement).focus();
      return;
    }
    const cell = cellFrom(e.target);
    if (cell && (e.key === 'Enter' || e.key === ' ')) {
      e.preventDefault();
      onClick(e as unknown as MouseEvent);
    }
  };
  const onFocusIn = (e: FocusEvent) => {
    const cell = cellFrom(e.target);
    if (cell && !(e.target as Element).matches?.(':hover')) void open(cell.dataset.dmpNote!);
  };
  const onFocusOut = (e: FocusEvent) => {
    if (isInside(e.relatedTarget, popover.el) || cellFrom(e.relatedTarget)) return;
    if (!pinned) scheduleHide();
  };
  const onPopEnter = () => clearTimeout(hideTimer);
  const onPopLeave = (e: PointerEvent) => {
    if (cellFrom(e.relatedTarget)) return;
    if (trigger === 'hover') scheduleHide();
  };
  const onDocPointerDown = (e: PointerEvent) => {
    if (!popover.isOpen) return;
    const path = e.composedPath();
    if (path.includes(popover.el)) return;
    if (path.some((n) => n instanceof SVGGElement && n.dataset?.dmpNote)) return;
    close();
  };

  svg.addEventListener('pointerover', onPointerOver);
  svg.addEventListener('pointerout', onPointerOut);
  svg.addEventListener('click', onClick);
  svg.addEventListener('keydown', onKeyDown);
  svg.addEventListener('focusin', onFocusIn);
  svg.addEventListener('focusout', onFocusOut);
  popover.el.addEventListener('pointerenter', onPopEnter);
  popover.el.addEventListener('pointerleave', onPopLeave);
  popover.el.addEventListener('keydown', onKeyDown);
  document.addEventListener('pointerdown', onDocPointerDown, true);

  return {
    svg,
    notes: Array.from(notes.values()),
    missingCellIds,
    show: async (id) => {
      pinned = true;
      await open(id);
    },
    hide: close,
    setTrigger: (t) => {
      trigger = t;
      close();
    },
    destroy: () => {
      close();
      document.removeEventListener('pointerdown', onDocPointerDown, true);
      popover.destroy();
      svg.remove();
    },
  };
}
