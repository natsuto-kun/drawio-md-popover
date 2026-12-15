import { defineDrawioMd } from './element.js';

export { DrawioMdElement, defineDrawioMd, type ElementOptions, type LoadSource } from './element.js';
export { mount, type MountOptions, type MountedDiagram, type Trigger } from './mount.js';
export type { Placement } from './types.js';
export { parseMxfile, getEmbeddedXml, inflateDiagram, type DiagramPage } from './parser/load.js';
export { extractNotes, pickPage, type CellNote, type ExtractOptions, type PageNotes } from './parser/extract.js';
export { renderMarkdown, defaultResolveUrl, type ResolveUrl, type UrlKind } from './popover/markdown.js';

// import するだけで <drawio-md> が使えるように自動登録します
defineDrawioMd();
