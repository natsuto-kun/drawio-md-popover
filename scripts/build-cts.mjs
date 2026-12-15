// CommonJS（require）から使う TypeScript 向けに、型定義の .d.cts 版を作ります。
// dist/**/*.d.ts を同じ場所に .d.cts としてコピーし、相対 import の拡張子を .cjs に書き換えます。
import { readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

const walk = (dir) =>
  readdirSync(dir, { withFileTypes: true }).flatMap((e) =>
    e.isDirectory() ? walk(join(dir, e.name)) : e.name.endsWith('.d.ts') ? [join(dir, e.name)] : [],
  );

let count = 0;
for (const file of walk('dist')) {
  const src = readFileSync(file, 'utf8').replace(/(from\s+['"]\.{1,2}\/[^'"]+)\.js(['"])/g, '$1.cjs$2');
  writeFileSync(file.replace(/\.d\.ts$/, '.d.cts'), src);
  count++;
}
console.log(`.d.cts を ${count} 件作成しました`);
