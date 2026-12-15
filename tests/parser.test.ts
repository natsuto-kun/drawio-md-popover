import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import { getEmbeddedXml, parseMxfile } from '../src/parser/load';
import { extractNotes, pickPage } from '../src/parser/extract';
import { collectCells, parseSvg } from '../src/render/svg';
import { renderMarkdown } from '../src/popover/markdown';

const fixture = (name: string) => readFileSync(resolve(__dirname, '../demo/public/diagrams', name), 'utf8');

const plainXml = `<mxfile><diagram id="p1" name="Page-1"><mxGraphModel><root>
  <mxCell id="0"/><mxCell id="1" parent="0"/>
  <object id="a" label="&lt;b&gt;API&lt;/b&gt; Gateway" md="# Hello"><mxCell vertex="1" parent="1"/></object>
  <object id="b" label="Doc" md-src="docs/b.md"><mxCell vertex="1" parent="1"/></object>
  <object id="c" label="Note" note="&lt;i&gt;html&lt;/i&gt;"><mxCell vertex="1" parent="1"/></object>
  <object id="d" label="Plain" other="x"><mxCell vertex="1" parent="1"/></object>
  <object id="e" label="" md="edge note"><mxCell edge="1" parent="1" source="a" target="b"/></object>
  <mxCell id="f" value="no props" vertex="1" parent="1"/>
</root></mxGraphModel></diagram></mxfile>`;

describe('parseMxfile', () => {
  it('非圧縮の mxfile を読み込める', async () => {
    const pages = await parseMxfile(plainXml);
    expect(pages).toHaveLength(1);
    expect(pages[0].id).toBe('p1');
    expect(pages[0].model.localName).toBe('mxGraphModel');
  });

  it('圧縮された diagram を展開できる', async () => {
    const svg = parseSvg(fixture('pipeline.drawio.svg'));
    const xml = getEmbeddedXml(svg)!;
    expect(xml).not.toContain('<mxGraphModel'); // 圧縮されていることを確認
    const pages = await parseMxfile(xml);
    const { notes } = extractNotes(pages[0]);
    expect([...notes.keys()]).toEqual(['push', 'build', 'test', 'stg', 'prod']);
    expect(notes.get('build')!.markdown).toContain('npm ci');
  });

  it('mxGraphModel 単体も受け付ける', async () => {
    const pages = await parseMxfile('<mxGraphModel><root><mxCell id="0"/></root></mxGraphModel>');
    expect(pages).toHaveLength(1);
  });

  it('壊れた XML はエラーにする', async () => {
    await expect(parseMxfile('<mxfile><diagram>')).rejects.toThrow();
  });
});

describe('extractNotes', () => {
  it('md / md-src / note を持つセルだけを集める', async () => {
    const [page] = await parseMxfile(plainXml);
    const { notes, cellIds } = extractNotes(page);
    expect([...notes.keys()]).toEqual(['a', 'b', 'c', 'e']);
    expect(notes.get('a')).toMatchObject({ label: 'API Gateway', markdown: '# Hello', edge: false });
    expect(notes.get('b')!.markdownSrc).toBe('docs/b.md');
    expect(notes.get('c')!.html).toBe('<i>html</i>');
    expect(notes.get('e')!.edge).toBe(true);
    expect(cellIds.has('f')).toBe(true);
  });

  it('プロパティ名を変更できる', async () => {
    const [page] = await parseMxfile(plainXml);
    const { notes } = extractNotes(page, { attr: 'other', noteAttr: null, srcAttr: 'none' });
    expect([...notes.keys()]).toEqual(['d']);
  });

  it('SVG のセル ID と一致するページを選ぶ', async () => {
    const xml = `<mxfile>
      <diagram id="p1"><mxGraphModel><root><mxCell id="x1"/></root></mxGraphModel></diagram>
      <diagram id="p2"><mxGraphModel><root><mxCell id="y1"/><mxCell id="y2"/></root></mxGraphModel></diagram>
    </mxfile>`;
    const pages = (await parseMxfile(xml)).map((p) => extractNotes(p));
    expect(pickPage(pages, ['y1', 'y2'])!.page.id).toBe('p2');
    expect(pickPage(pages, [])!.page.id).toBe('p1');
  });
});

describe('SVG', () => {
  it('draw.io の SVG からセル要素を集め、script を除去する', () => {
    const svg = parseSvg(fixture('architecture.drawio.svg').replace('<defs/>', '<defs/><script>alert(1)</script>'));
    expect(svg.querySelector('script')).toBeNull();
    const cells = collectCells(svg);
    expect(cells.has('gateway')).toBe(true);
    expect(cells.has('order')).toBe(true);
    // 子セルは親（コンテナ）の <g> の中に入れ子になっている
    expect(cells.get('backend')!.contains(cells.get('order')!)).toBe(true);
  });

  it('SVG でないものはエラーにする', () => {
    expect(() => parseSvg('<html></html>')).toThrow();
  });
});

describe('renderMarkdown', () => {
  const html = (md: string, base = 'https://example.com/diagrams/a.svg') => {
    const div = document.createElement('div');
    div.append(renderMarkdown(md, base));
    return div;
  };

  it('相対パスの画像を基準 URL で解決する', () => {
    const div = html('![x](images/a.png) ![y](../docs/b.svg) ![z](data:image/png;base64,AAAA)');
    const srcs = [...div.querySelectorAll('img')].map((i) => i.getAttribute('src'));
    expect(srcs).toEqual([
      'https://example.com/diagrams/images/a.png',
      'https://example.com/docs/b.svg',
      'data:image/png;base64,AAAA',
    ]);
  });

  it('危険な HTML を取り除く', () => {
    const div = html('<img src=x onerror="alert(1)"><script>alert(1)</script>[a](javascript:alert(1))');
    expect(div.innerHTML).not.toContain('onerror');
    expect(div.querySelector('script')).toBeNull();
    expect(div.querySelector('a')?.getAttribute('href') ?? '').not.toContain('javascript');
  });

  it('外部リンクは新しいタブで開く', () => {
    const a = html('[docs](https://example.org)').querySelector('a')!;
    expect(a.target).toBe('_blank');
    expect(a.rel).toContain('noopener');
  });

  it('GFM の表を描画する', () => {
    expect(html('| a | b |\n|---|---|\n| 1 | 2 |').querySelector('table')).not.toBeNull();
  });
});
