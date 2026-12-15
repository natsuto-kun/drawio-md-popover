// 開発時は src/ を直接読み込むので、ライブラリを編集するとすぐ反映されます
import '../src/index';
import type { CellNote, DrawioMdElement } from '../src/index';

const $ = <T extends Element>(sel: string) => document.querySelector<T>(sel)!;
const diagrams = () => Array.from(document.querySelectorAll<DrawioMdElement>('drawio-md'));

// ---- 開き方（ホバー / クリック）
const hint = $<HTMLSpanElement>('#hint');
const hintText = {
  hover: 'ノードや矢印にマウスを乗せてください（タップ・Tab キーでも開きます）',
  click: 'ノードや矢印をクリックしてください',
};
for (const btn of document.querySelectorAll<HTMLButtonElement>('[data-trigger]')) {
  btn.addEventListener('click', () => {
    const t = btn.dataset.trigger as 'hover' | 'click';
    selectRadio(btn);
    for (const d of diagrams()) d.setAttribute('trigger', t);
    hint.textContent = hintText[t];
    hint.classList.remove('live');
  });
}

// ---- 配色（ポップアップのダークモード確認用）
for (const btn of document.querySelectorAll<HTMLButtonElement>('[data-scheme]')) {
  btn.addEventListener('click', () => {
    selectRadio(btn);
    document.documentElement.style.colorScheme = btn.dataset.scheme ?? '';
  });
}

// ---- 目印
$<HTMLInputElement>('#badges').addEventListener('change', (e) => {
  const on = (e.target as HTMLInputElement).checked;
  for (const d of diagrams()) d.toggleAttribute('no-badges', !on);
});

function selectRadio(btn: HTMLButtonElement) {
  for (const b of btn.parentElement!.querySelectorAll('button')) b.setAttribute('aria-checked', String(b === btn));
}

// ---- 表示中のノード名をバーに出す
$<DrawioMdElement>('#arch').addEventListener('dmp-show', (e) => {
  const note = (e as CustomEvent<{ note: CellNote }>).detail.note;
  hint.textContent = `表示中: ${note.label || note.id}`;
  hint.classList.add('live');
});

// ---- 自分の図で試す（ドロップ / ファイル選択）
const drop = $<HTMLLabelElement>('#drop');
const input = $<HTMLInputElement>('#file');
const msg = $<HTMLParagraphElement>('#drop-msg');
const custom = $<DrawioMdElement>('#custom');
const sheet = $<HTMLElement>('#custom-sheet');

const say = (text: string, err = false) => {
  msg.textContent = text;
  msg.classList.toggle('err', err);
};

async function openFiles(files: FileList | File[]) {
  const list = Array.from(files);
  const svgFile = list.find((f) => /\.svg$/i.test(f.name));
  const xmlFile = list.find((f) => /\.(drawio|xml)$/i.test(f.name));
  if (!svgFile) {
    say('SVG ファイルが必要です。draw.io の「ファイル → エクスポート → SVG」で書き出したファイルを選んでください。', true);
    return;
  }
  say('読み込み中…');
  const [svg, xml] = await Promise.all([svgFile.text(), xmlFile?.text()]);
  sheet.hidden = false;
  const mounted = await custom.load({ svg, xml });
  if (!mounted) {
    say('読み込めませんでした。図の下のメッセージを確認してください。', true);
    $('#custom-name').textContent = svgFile.name;
    $('#custom-count').textContent = '';
    return;
  }
  $('#custom-name').textContent = xmlFile ? `${svgFile.name} + ${xmlFile.name}` : svgFile.name;
  const n = mounted.notes.length;
  $('#custom-count').textContent = `ポップアップ付きのセル: ${n} 個`;
  if (n === 0 && !mounted.missingCellIds) {
    say('図は読み込めましたが、md / md-src / note プロパティを持つセルが見つかりませんでした。', true);
  } else {
    say(`${svgFile.name} を表示しました。相対パスの画像は、この画面からは読み込めない場合があります。`);
  }
  sheet.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
}

input.addEventListener('change', () => {
  if (input.files?.length) void openFiles(input.files);
  input.value = '';
});
drop.addEventListener('dragover', (e) => {
  e.preventDefault();
  drop.classList.add('over');
});
drop.addEventListener('dragleave', () => drop.classList.remove('over'));
drop.addEventListener('drop', (e) => {
  e.preventDefault();
  drop.classList.remove('over');
  if (e.dataTransfer?.files.length) void openFiles(e.dataTransfer.files);
});

// ---- コピー
for (const btn of document.querySelectorAll<HTMLButtonElement>('[data-copy]')) {
  btn.addEventListener('click', async () => {
    const text = document.getElementById(btn.dataset.copy!)?.textContent ?? '';
    try {
      await navigator.clipboard.writeText(text);
      btn.textContent = 'コピーしました';
    } catch {
      btn.textContent = 'コピーできませんでした';
    }
    setTimeout(() => (btn.textContent = 'コピー'), 1600);
  });
}

// ---- 記入例：選んだノードに draw.io で書いた内容を表示
const arch = $<DrawioMdElement>('#arch');
const chips = $<HTMLDivElement>('#ex-chips');
const archSvgUrl = () => new URL(arch.getAttribute('src') ?? '', document.baseURI);
const fileCache = new Map<string, Promise<string>>();
let exNotes: CellNote[] = [];
let exSelected = '';

const chipLabel = (n: CellNote) => (n.edge ? `矢印「${n.label || n.id}」` : n.label || n.id);

function renderChips() {
  chips.replaceChildren(
    ...exNotes.map((n) => {
      const b = document.createElement('button');
      b.type = 'button';
      b.setAttribute('role', 'tab');
      b.dataset.id = n.id;
      b.textContent = chipLabel(n);
      b.setAttribute('aria-selected', String(n.id === exSelected));
      b.addEventListener('click', () => showExample(n.id));
      return b;
    }),
  );
}

async function showExample(id: string) {
  const note = exNotes.find((n) => n.id === id);
  if (!note) return;
  exSelected = id;
  for (const b of chips.querySelectorAll<HTMLButtonElement>('button')) {
    b.setAttribute('aria-selected', String(b.dataset.id === id));
  }
  $('#ex-id').textContent = note.id;
  $('#ex-label').textContent = note.label || '（なし）';

  const fileBox = $<HTMLDivElement>('#ex-file');
  fileBox.hidden = true;
  let prop = 'md';
  let kind = 'インライン Markdown';
  let value = note.markdown ?? '';
  let tip = '1回の改行がそのまま改行になります。画像のパスは SVG ファイルの場所が基準です。';
  if (!note.markdown && note.markdownSrc) {
    prop = 'md-src';
    kind = '外部 Markdown ファイルのパス';
    value = note.markdownSrc;
    tip = '長い説明は別ファイルに分けられます。ファイル内の画像は、その .md ファイルの場所が基準です。';
  } else if (!note.markdown && note.html) {
    prop = 'note';
    kind = 'draw.io 標準のノート（HTML）';
    value = note.html;
    tip = 'draw.io の「ノートを編集」（Alt+Shift+N）で入力した内容も、そのまま表示できます。';
  }
  if (note.edge) tip = `矢印を選んで「データを編集」を開き、同じように書きます。${tip}`;
  $('#ex-prop').textContent = prop;
  $('#ex-kind').textContent = kind;
  $('#ex-value').textContent = value;
  $('#ex-note').textContent = tip;

  if (prop === 'md-src') {
    const url = new URL(value, archSvgUrl()).href;
    let p = fileCache.get(url);
    if (!p) {
      p = fetch(url).then((r) => (r.ok ? r.text() : Promise.reject(new Error(String(r.status)))));
      fileCache.set(url, p);
    }
    $('#ex-file-name').textContent = value;
    $('#ex-file-value').textContent = '読み込み中…';
    fileBox.hidden = false;
    try {
      const text = await p;
      if (exSelected === id) $('#ex-file-value').textContent = text;
    } catch {
      if (exSelected === id) $('#ex-file-value').textContent = '（ファイルを読み込めませんでした）';
    }
  }
}

arch.addEventListener('dmp-ready', (e) => {
  exNotes = (e as CustomEvent<{ notes: CellNote[] }>).detail.notes;
  if (!exNotes.some((n) => n.id === exSelected)) exSelected = exNotes.find((n) => n.id === 'gateway')?.id ?? exNotes[0]?.id ?? '';
  renderChips();
  if (exSelected) void showExample(exSelected);
});
arch.addEventListener('dmp-show', (e) => {
  void showExample((e as CustomEvent<{ note: CellNote }>).detail.note.id);
});

// ---- 記入例：組み込み方のタブ
const tabs = Array.from(document.querySelectorAll<HTMLButtonElement>('.tabs [role=tab]'));
function selectTab(tab: HTMLButtonElement) {
  for (const t of tabs) {
    const on = t === tab;
    t.setAttribute('aria-selected', String(on));
    t.tabIndex = on ? 0 : -1;
    document.getElementById(t.getAttribute('aria-controls')!)!.hidden = !on;
  }
}
tabs.forEach((t, i) => {
  t.tabIndex = i === 0 ? 0 : -1;
  t.addEventListener('click', () => selectTab(t));
  t.addEventListener('keydown', (e) => {
    const d = e.key === 'ArrowRight' ? 1 : e.key === 'ArrowLeft' ? -1 : 0;
    if (!d) return;
    const next = tabs[(i + d + tabs.length) % tabs.length];
    selectTab(next);
    next.focus();
  });
});
