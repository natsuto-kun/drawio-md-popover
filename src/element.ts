import type { Placement } from './types.js';
import { mount, type MountedDiagram, type MountOptions, type Trigger } from './mount.js';
import styles from './styles.css?inline';

/** <drawio-md> に JS から渡せる追加オプション */
export type ElementOptions = Pick<MountOptions, 'resolveUrl' | 'loadMarkdown' | 'onShow' | 'onHide' | 'showDelay' | 'hideDelay'>;

export interface LoadSource {
  svg: string;
  xml?: string;
  baseUrl?: string;
}

const ATTRS = ['src', 'xml-src', 'base', 'trigger', 'attr', 'src-attr', 'placement', 'no-badges'] as const;

/**
 * <drawio-md src="diagram.drawio.svg"></drawio-md>
 *
 * 属性:
 *   src        … draw.io で書き出した SVG（図のコピーを含めたもの）
 *   xml-src    … .drawio ファイル（SVG に図のデータが無い場合）
 *   base       … Markdown 内の相対パスの基準。既定は src の場所
 *   trigger    … hover（既定）| click
 *   attr       … Markdown を書いたプロパティ名。既定 md
 *   src-attr   … 外部 .md ファイルを指すプロパティ名。既定 md-src
 *   placement  … top | right-start など。既定 right-start
 *   no-badges  … 目印を表示しない
 *
 * イベント:
 *   dmp-ready（detail: { notes }）/ dmp-show（detail: { note }）/ dmp-hide / dmp-error（detail: { error }）
 */
export class DrawioMdElement extends HTMLElement {
  static get observedAttributes(): readonly string[] {
    return ATTRS;
  }

  /** resolveUrl / loadMarkdown などを差し替えます（load の前に設定してください） */
  options: ElementOptions = {};

  private readonly canvas: HTMLDivElement;
  private readonly status: HTMLDivElement;
  private mounted: MountedDiagram | null = null;
  private source: LoadSource | null = null;
  private loadSeq = 0;
  private reloadQueued = false;
  private refetchQueued = false;

  constructor() {
    super();
    const root = this.attachShadow({ mode: 'open' });
    const style = document.createElement('style');
    style.textContent = styles;
    this.canvas = document.createElement('div');
    this.canvas.className = 'dmp-canvas';
    this.canvas.setAttribute('part', 'canvas');
    this.status = document.createElement('div');
    this.status.className = 'dmp-status';
    this.status.setAttribute('role', 'status');
    this.status.hidden = true;
    root.append(style, this.canvas, this.status);
  }

  /** 現在表示している図（読み込み前は null） */
  get diagram(): MountedDiagram | null {
    return this.mounted;
  }

  connectedCallback(): void {
    if (!this.mounted && !this.source && this.getAttribute('src')) void this.loadFromAttributes();
  }

  disconnectedCallback(): void {
    this.mounted?.destroy();
    this.mounted = null;
  }

  attributeChangedCallback(name: string, oldValue: string | null, value: string | null): void {
    if (oldValue === value || !this.isConnected) return;
    if (name === 'trigger' && this.mounted) {
      this.mounted.setTrigger(this.trigger);
      return;
    }
    // まとめて変更されたときに1回だけ読み直す（src / xml-src が含まれていればファイルから）
    if (name === 'src' || name === 'xml-src') this.refetchQueued = true;
    if (this.reloadQueued) return;
    this.reloadQueued = true;
    queueMicrotask(() => {
      const refetch = this.refetchQueued;
      this.reloadQueued = false;
      this.refetchQueued = false;
      if (refetch && this.getAttribute('src')) void this.loadFromAttributes();
      else if (this.source) void this.render(this.source);
    });
  }

  get trigger(): Trigger {
    return this.getAttribute('trigger') === 'click' ? 'click' : 'hover';
  }

  /** trigger 属性を設定します（React 19 などがプロパティとして値を渡す場合に必要） */
  set trigger(value: Trigger) {
    this.setAttribute('trigger', value);
  }

  /** 文字列から直接読み込みます（ファイルのドロップなど） */
  async load(source: LoadSource): Promise<MountedDiagram | null> {
    this.source = source;
    return this.render(source);
  }

  /** src / xml-src 属性から読み込み直します */
  async loadFromAttributes(): Promise<MountedDiagram | null> {
    const src = this.getAttribute('src');
    if (!src) return null;
    const seq = ++this.loadSeq;
    this.setStatus('図を読み込み中…');
    try {
      const srcUrl = new URL(src, document.baseURI).href;
      const xmlSrc = this.getAttribute('xml-src');
      const [svg, xml] = await Promise.all([
        fetchText(srcUrl),
        xmlSrc ? fetchText(new URL(xmlSrc, document.baseURI).href) : Promise.resolve(undefined),
      ]);
      if (seq !== this.loadSeq) return null;
      this.source = { svg, xml, baseUrl: srcUrl };
      return await this.render(this.source, seq);
    } catch (error) {
      if (seq === this.loadSeq) this.fail(error);
      return null;
    }
  }

  private async render(source: LoadSource, seq = ++this.loadSeq): Promise<MountedDiagram | null> {
    this.mounted?.destroy();
    this.mounted = null;
    this.canvas.replaceChildren();
    const base = this.getAttribute('base');
    try {
      const mounted = await mount(this.canvas, {
        ...this.options,
        svg: source.svg,
        xml: source.xml,
        baseUrl: base ? new URL(base, document.baseURI).href : source.baseUrl,
        trigger: this.trigger,
        placement: (this.getAttribute('placement') as Placement | null) ?? undefined,
        attr: this.getAttribute('attr') ?? undefined,
        srcAttr: this.getAttribute('src-attr') ?? undefined,
        badges: !this.hasAttribute('no-badges'),
        popoverHost: this.shadowRoot!,
        onShow: (note) => {
          this.options.onShow?.(note);
          this.dispatchEvent(new CustomEvent('dmp-show', { detail: { note }, bubbles: true, composed: true }));
        },
        onHide: () => {
          this.options.onHide?.();
          this.dispatchEvent(new CustomEvent('dmp-hide', { bubbles: true, composed: true }));
        },
      });
      if (seq !== this.loadSeq) {
        mounted.destroy();
        return null;
      }
      this.mounted = mounted;
      if (mounted.missingCellIds) {
        this.setStatus('この SVG にはセル ID（data-cell-id）が含まれていないため、ポップアップを紐付けられません。draw.io の書き出しで「最適化」をオフにしてください。', true);
      } else {
        this.setStatus(null);
      }
      this.dispatchEvent(new CustomEvent('dmp-ready', { detail: { notes: mounted.notes }, bubbles: true, composed: true }));
      return mounted;
    } catch (error) {
      if (seq === this.loadSeq) this.fail(error);
      return null;
    }
  }

  private fail(error: unknown): void {
    this.setStatus((error as Error)?.message ?? String(error), true);
    this.dispatchEvent(new CustomEvent('dmp-error', { detail: { error }, bubbles: true, composed: true }));
  }

  private setStatus(text: string | null, isError = false): void {
    this.status.hidden = text == null;
    this.status.textContent = text ?? '';
    this.status.classList.toggle('dmp-error', isError);
  }
}

async function fetchText(url: string): Promise<string> {
  const res = await fetch(url);
  if (!res.ok) throw new Error(`${url} を読み込めませんでした（${res.status}）`);
  return res.text();
}

/** カスタム要素を登録します（既定のタグ名は drawio-md） */
export function defineDrawioMd(tagName = 'drawio-md'): void {
  if (typeof customElements === 'undefined' || customElements.get(tagName)) return;
  customElements.define(tagName, tagName === 'drawio-md' ? DrawioMdElement : class extends DrawioMdElement {});
}
