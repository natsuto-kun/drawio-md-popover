# レシピ集

- [React で使う](#react-で使う)
- [Vue で使う](#vue-で使う)
- [画像を含めて1つの HTML にする](#画像を含めて1つの-html-にする)
- [一覧からノードのポップアップを開く](#一覧からノードのポップアップを開く)
- [表示されたノードを記録する](#表示されたノードを記録する)
- [Markdown を別の場所から読み込む](#markdown-を別の場所から読み込む)
- [プロパティ名を変える](#プロパティ名を変える)
- [ファイルのドロップで表示する](#ファイルのドロップで表示する)
- [図に書いた Markdown を一覧にする](#図に書いた-markdown-を一覧にする)

---

## React で使う

React 19 以降はカスタム要素をそのまま書けます。イベントは `ref` で受け取ります。

```tsx
import { useEffect, useRef } from 'react';
import 'drawio-md-popover';
import type { CellNote, DrawioMdElement } from 'drawio-md-popover';

export function Diagram({ src, onShow }: { src: string; onShow?: (note: CellNote) => void }) {
  const ref = useRef<DrawioMdElement>(null);

  useEffect(() => {
    const el = ref.current;
    if (!el || !onShow) return;
    const handler = (e: Event) => onShow((e as CustomEvent<{ note: CellNote }>).detail.note);
    el.addEventListener('dmp-show', handler);
    return () => el.removeEventListener('dmp-show', handler);
  }, [onShow]);

  return <drawio-md ref={ref} src={src} trigger="hover" />;
}
```

TypeScript で `<drawio-md>` を認識させるには、型定義を追加します。

```ts
// src/drawio-md.d.ts
import type { DetailedHTMLProps, HTMLAttributes } from 'react';
import type { DrawioMdElement } from 'drawio-md-popover';

declare module 'react' {
  namespace JSX {
    interface IntrinsicElements {
      'drawio-md': DetailedHTMLProps<HTMLAttributes<DrawioMdElement>, DrawioMdElement> & {
        src?: string;
        'xml-src'?: string;
        base?: string;
        trigger?: 'hover' | 'click';
        attr?: string;
        'src-attr'?: string;
        placement?: string;
        'no-badges'?: boolean;
      };
    }
  }
}
```

> Next.js などのサーバーレンダリングでは、カスタム要素の登録はブラウザでしか行えません。このコンポーネントを `'use client'` のファイルに置いてください。

## Vue で使う

`vite.config.ts` で `drawio-md` をカスタム要素として扱うように設定します。

```ts
// vite.config.ts
import vue from '@vitejs/plugin-vue';

export default {
  plugins: [
    vue({
      template: {
        compilerOptions: { isCustomElement: (tag) => tag === 'drawio-md' },
      },
    }),
  ],
};
```

```vue
<script setup lang="ts">
import 'drawio-md-popover';
import type { CellNote } from 'drawio-md-popover';

const onShow = (e: CustomEvent<{ note: CellNote }>) => console.log(e.detail.note.label);
</script>

<template>
  <drawio-md src="/diagrams/architecture.drawio.svg" @dmp-show="onShow" />
</template>
```

## 画像を含めて1つの HTML にする

社内に配る資料など、HTML ファイル1つで完結させたい場合は、図・Markdown・画像をビルド時に取り込み、`resolveUrl` で data URL に差し替えます（Vite の例）。

```ts
import 'drawio-md-popover';
import type { DrawioMdElement } from 'drawio-md-popover';
import svg from './diagrams/architecture.drawio.svg?raw';

// 画像を data URL として、Markdown を文字列として取り込む
const images = import.meta.glob('./diagrams/images/*', { eager: true, query: '?inline', import: 'default' }) as Record<string, string>;
const docs = import.meta.glob('./diagrams/docs/*.md', { eager: true, query: '?raw', import: 'default' }) as Record<string, string>;

// 'https://local/diagrams/images/a.png' → './diagrams/images/a.png'
const BASE = 'https://local/diagrams/';
const toKey = (url: string) => './diagrams/' + url.slice(BASE.length);

const el = document.querySelector<DrawioMdElement>('drawio-md')!;
el.options = {
  resolveUrl: (url, kind, baseUrl) => {
    const abs = new URL(url, baseUrl).href;
    return kind === 'image' ? images[toKey(abs)] ?? abs : abs;
  },
  loadMarkdown: async (url) => docs[toKey(url)] ?? '',
};
await el.load({ svg, baseUrl: BASE });
```

`https://local/` は実際にはアクセスしない、パスを組み立てるためだけの仮の URL です。

## 一覧からノードのポップアップを開く

```html
<ul id="toc"></ul>
<drawio-md id="arch" src="architecture.drawio.svg"></drawio-md>

<script type="module">
  import 'drawio-md-popover';

  const el = document.getElementById('arch');
  el.addEventListener('dmp-ready', (e) => {
    const toc = document.getElementById('toc');
    for (const note of e.detail.notes) {
      const li = document.createElement('li');
      const btn = document.createElement('button');
      btn.textContent = note.label || note.id;
      btn.addEventListener('click', () => el.diagram.show(note.id));
      li.append(btn);
      toc.append(li);
    }
  });
</script>
```

URL のハッシュ（`#gateway` など）で開きたい場合も同じです。

```js
el.addEventListener('dmp-ready', () => {
  const id = location.hash.slice(1);
  if (id) el.diagram.show(id);
});
```

## 表示されたノードを記録する

どのノードがよく見られているかを集計する例です。

```js
document.addEventListener('dmp-show', (e) => {
  analytics.track('diagram_note_open', { id: e.detail.note.id, label: e.detail.note.label });
});
```

イベントは `composed: true` なので、`document` でまとめて受け取れます。

## Markdown を別の場所から読み込む

`md-src` を CMS や API から取得する例です。

```js
el.options = {
  loadMarkdown: async (url) => {
    const name = new URL(url).pathname.split('/').pop();
    const res = await fetch(`/api/docs/${name}`, { headers: { Authorization: `Bearer ${token}` } });
    if (!res.ok) throw new Error(res.statusText);
    return (await res.json()).markdown;
  },
};
await el.loadFromAttributes();
```

投げたエラーのメッセージは、ポップアップ内に表示されます。

## プロパティ名を変える

既に draw.io 側で `description` という名前のプロパティを使っている場合などです。

```html
<drawio-md src="..." attr="description" src-attr="description-file"></drawio-md>
```

## ファイルのドロップで表示する

```js
const el = document.querySelector('drawio-md');

dropZone.addEventListener('dragover', (e) => e.preventDefault());
dropZone.addEventListener('drop', async (e) => {
  e.preventDefault();
  const files = [...e.dataTransfer.files];
  const svg = files.find((f) => f.name.endsWith('.svg'));
  const xml = files.find((f) => /\.(drawio|xml)$/.test(f.name));
  if (!svg) return;
  await el.load({ svg: await svg.text(), xml: await xml?.text() });
});
```

デモページの「自分の図で試す」はこの方法で作られています（`demo/main.ts`）。

## 図に書いた Markdown を一覧にする

ドキュメントサイトの生成などで、図の内容だけを取り出す例です。

```ts
import { extractNotes, getEmbeddedXml, parseMxfile } from 'drawio-md-popover';

const svgText = await fetch('architecture.drawio.svg').then((r) => r.text());
const svg = new DOMParser().parseFromString(svgText, 'image/svg+xml').documentElement as unknown as SVGSVGElement;

for (const page of await parseMxfile(getEmbeddedXml(svg)!)) {
  for (const note of extractNotes(page).notes.values()) {
    console.log(`## ${note.label}\n\n${note.markdown ?? ''}`);
  }
}
```

> この関数は `DOMParser` を使うので、Node.js で動かす場合は jsdom などを用意してください。
