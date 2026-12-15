/**
 * draw.io が書き出した SVG をページに埋め込み、セル ID と SVG 要素を紐付けます。
 *
 * draw.io の SVG エクスポートは、セルごとに <g data-cell-id="..."> を出力します。
 * （エクスポート時に「最適化 (Optimize)」を有効にすると、
 *   「セルのメタデータを埋め込む」をオンにしない限り data-cell-id が削除されます）
 */

const SVG_NS = 'http://www.w3.org/2000/svg';

/** SVG 文字列を解析し、危険な要素・属性を取り除いた SVGSVGElement を返します */
export function parseSvg(svgText: string): SVGSVGElement {
  const doc = new DOMParser().parseFromString(svgText, 'image/svg+xml');
  const root = doc.documentElement;
  if (root.localName !== 'svg' || doc.getElementsByTagName('parsererror').length > 0) {
    throw new Error('SVG を解析できませんでした。draw.io から SVG 形式で書き出したファイルを指定してください。');
  }
  sanitizeSvg(root);
  return document.importNode(root, true) as unknown as SVGSVGElement;
}

/** script 要素・イベントハンドラ属性・javascript: リンクを除去します */
export function sanitizeSvg(root: Element): void {
  for (const s of Array.from(root.querySelectorAll('script'))) s.remove();
  const all = [root, ...Array.from(root.querySelectorAll('*'))];
  for (const el of all) {
    for (const a of Array.from(el.attributes)) {
      const name = a.name.toLowerCase();
      if (name.startsWith('on')) el.removeAttribute(a.name);
      else if ((name === 'href' || name === 'xlink:href') && /^\s*javascript:/i.test(a.value)) {
        el.removeAttribute(a.name);
      }
    }
  }
}

/** 埋め込み表示用に、固定サイズを外して横幅に追従させます */
export function makeResponsive(svg: SVGSVGElement): void {
  const w = parseFloat(svg.getAttribute('width') ?? '');
  const h = parseFloat(svg.getAttribute('height') ?? '');
  if (!svg.getAttribute('viewBox') && w > 0 && h > 0) {
    svg.setAttribute('viewBox', `0 0 ${w} ${h}`);
  }
  if (w > 0) svg.style.maxWidth = `${w}px`;
  svg.removeAttribute('width');
  svg.removeAttribute('height');
  svg.style.width = '100%';
  svg.style.height = 'auto';
  // 巨大になりがちな埋め込み XML は読み取り後に不要なので外します
  svg.removeAttribute('content');
}

/** SVG 内のセル ID → 要素 の対応（入れ子の場合は内側を優先） */
export function collectCells(svg: SVGSVGElement): Map<string, SVGGElement> {
  const map = new Map<string, SVGGElement>();
  for (const el of Array.from(svg.querySelectorAll<SVGGElement>('[data-cell-id]'))) {
    const id = el.getAttribute('data-cell-id');
    if (id) map.set(id, el);
  }
  return map;
}

/**
 * ノートを持つセルの右上に小さな目印を付けます。
 * セルの最初の子 <g>（図形本体）の範囲を基準にするので、ラベルや子セルの影響を受けません。
 */
export function addBadge(cell: SVGGElement, edge: boolean): void {
  if (cell.querySelector(':scope > .dmp-badge')) return;
  const shape = (cell.firstElementChild as SVGGraphicsElement | null) ?? cell;
  let box: DOMRect | SVGRect;
  try {
    box = shape.getBBox();
  } catch {
    return; // 描画前・テスト環境など
  }
  if (!box || (box.width === 0 && box.height === 0)) return;

  // 図形は右上。矢印は中央のラベルと重ならないよう、終点寄りの線のすぐ外側
  let cx = box.x + box.width - 2;
  let cy = box.y + 2;
  if (edge) {
    const horizontal = box.width >= box.height;
    cx = horizontal ? box.x + box.width * 0.78 : box.x + box.width + 9;
    cy = horizontal ? box.y - 9 : box.y + box.height * 0.78;
  }

  const g = document.createElementNS(SVG_NS, 'g');
  g.setAttribute('class', 'dmp-badge');
  g.setAttribute('aria-hidden', 'true');
  const c = document.createElementNS(SVG_NS, 'circle');
  c.setAttribute('cx', String(cx));
  c.setAttribute('cy', String(cy));
  c.setAttribute('r', '7');
  const t = document.createElementNS(SVG_NS, 'path');
  // 3本線（文書アイコン）
  t.setAttribute('d', `M${cx - 3.2} ${cy - 2.4}h6.4M${cx - 3.2} ${cy}h6.4M${cx - 3.2} ${cy + 2.4}h4`);
  g.append(c, t);
  cell.appendChild(g);
}
