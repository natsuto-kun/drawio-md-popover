import { autoUpdate, computePosition, flip, offset, shift, size } from '@floating-ui/dom';
import type { Placement } from '../types.js';

let uid = 0;

/**
 * ポップアップ本体。位置合わせは Floating UI に任せます。
 * strategy: 'fixed' なので、図が overflow: hidden の箱の中にあっても切れません。
 */
export class Popover {
  readonly el: HTMLDivElement;
  private readonly body: HTMLDivElement;
  private cleanup: (() => void) | null = null;
  private anchor: Element | null = null;

  constructor(
    host: ShadowRoot | HTMLElement,
    private placement: Placement = 'right-start',
  ) {
    this.el = document.createElement('div');
    this.el.className = 'dmp-popover';
    this.el.id = `dmp-popover-${++uid}`;
    this.el.setAttribute('role', 'dialog');
    this.el.setAttribute('part', 'popover');
    this.el.hidden = true;

    this.body = document.createElement('div');
    this.body.className = 'dmp-body';
    this.body.setAttribute('part', 'popover-body');
    this.el.appendChild(this.body);
    host.appendChild(this.el);
  }

  get isOpen(): boolean {
    return !this.el.hidden;
  }

  get currentAnchor(): Element | null {
    return this.anchor;
  }

  setPlacement(p: Placement): void {
    this.placement = p;
  }

  show(anchor: Element, content: Node, label: string): void {
    this.setContent(content);
    this.el.setAttribute('aria-label', label || '詳細');
    if (this.anchor !== anchor) {
      this.cleanup?.();
      this.anchor = anchor;
      this.el.hidden = false;
      this.cleanup = autoUpdate(anchor, this.el, () => void this.update());
    }
    this.el.hidden = false;
    // 再表示アニメーション用
    this.el.classList.remove('dmp-in');
    void this.el.offsetWidth;
    this.el.classList.add('dmp-in');
  }

  setContent(content: Node): void {
    this.body.replaceChildren(content);
    this.body.scrollTop = 0;
  }

  hide(): void {
    this.cleanup?.();
    this.cleanup = null;
    this.anchor = null;
    this.el.hidden = true;
    this.el.classList.remove('dmp-in');
  }

  destroy(): void {
    this.hide();
    this.el.remove();
  }

  private async update(): Promise<void> {
    const anchor = this.anchor;
    if (!anchor) return;
    const { x, y, placement } = await computePosition(anchor, this.el, {
      strategy: 'fixed',
      placement: this.placement,
      middleware: [
        offset(10),
        flip({ fallbackAxisSideDirection: 'start', padding: 8 }),
        shift({ padding: 8 }),
        size({
          padding: 8,
          apply: ({ availableHeight, availableWidth, elements }) => {
            elements.floating.style.maxHeight = `${Math.max(120, Math.min(availableHeight, window.innerHeight * 0.7))}px`;
            elements.floating.style.maxWidth = `min(var(--dmp-max-width, 380px), ${Math.max(200, availableWidth)}px)`;
          },
        }),
      ],
    });
    if (this.anchor !== anchor) return;
    Object.assign(this.el.style, { left: `${x}px`, top: `${y}px` });
    this.el.dataset.placement = placement;
  }
}
