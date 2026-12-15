/**
 * draw.io のファイル（.drawio / .drawio.svg）から図のモデル XML を取り出します。
 *
 * draw.io の保存形式は2通りあります。
 *   - 非圧縮: <diagram> の子に <mxGraphModel> がそのまま入っている（現在の既定）
 *   - 圧縮  : <diagram> のテキストが encodeURIComponent → deflate-raw → base64
 * どちらも扱えるように、圧縮されていればブラウザ標準の DecompressionStream で展開します。
 */

export interface DiagramPage {
  /** <diagram id="..."> */
  id: string;
  /** <diagram name="..."> （ページ名） */
  name: string;
  /** <mxGraphModel> 要素 */
  model: Element;
}

const parser = (): DOMParser => new DOMParser();

function parseXml(text: string): Document {
  const doc = parser().parseFromString(text, 'text/xml');
  const err = doc.getElementsByTagName('parsererror')[0];
  if (err) throw new Error(`draw.io の XML を解析できませんでした: ${err.textContent ?? ''}`);
  return doc;
}

function base64ToBytes(b64: string): Uint8Array {
  const bin = atob(b64.replace(/\s+/g, ''));
  const bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
  return bytes;
}

/** deflate-raw で圧縮された base64 文字列を展開します */
export async function inflateDiagram(text: string): Promise<string> {
  const bytes = base64ToBytes(text.trim());
  const stream = new Response(bytes as BodyInit).body!.pipeThrough(new DecompressionStream('deflate-raw'));
  const inflated = await new Response(stream).text();
  try {
    return decodeURIComponent(inflated);
  } catch {
    return inflated;
  }
}

async function readDiagram(diagram: Element): Promise<Element | null> {
  const direct = Array.from(diagram.children).find((c) => c.localName === 'mxGraphModel');
  if (direct) return direct;

  const text = (diagram.textContent ?? '').trim();
  if (!text) return null;

  const xml = text.startsWith('<') ? text : await inflateDiagram(text);
  const doc = parseXml(xml);
  return doc.documentElement.localName === 'mxGraphModel'
    ? doc.documentElement
    : doc.getElementsByTagName('mxGraphModel')[0] ?? null;
}

/**
 * .drawio の XML 文字列（<mxfile> または <mxGraphModel>）をページの配列にします。
 */
export async function parseMxfile(xml: string): Promise<DiagramPage[]> {
  let text = xml.trim();
  // .drawio.svg の content 属性が丸ごと圧縮されている古い形式にも対応
  if (!text.startsWith('<')) text = await inflateDiagram(text);

  const doc = parseXml(text);
  const root = doc.documentElement;

  if (root.localName === 'mxGraphModel') {
    return [{ id: 'page-1', name: 'Page-1', model: root }];
  }

  const pages: DiagramPage[] = [];
  const diagrams = Array.from(root.getElementsByTagName('diagram'));
  for (let i = 0; i < diagrams.length; i++) {
    const d = diagrams[i];
    const model = await readDiagram(d);
    if (model) {
      pages.push({
        id: d.getAttribute('id') ?? `page-${i + 1}`,
        name: d.getAttribute('name') ?? `Page-${i + 1}`,
        model,
      });
    }
  }
  return pages;
}

/**
 * draw.io が書き出した SVG（「図のコピーを含める」を有効にしたもの）から、
 * ルート要素の content 属性に埋め込まれた mxfile を取り出します。
 */
export function getEmbeddedXml(svg: SVGSVGElement): string | null {
  const content = svg.getAttribute('content');
  return content && content.trim() ? content : null;
}
