import { expect, test, type Page } from '@playwright/test';

// <drawio-md> の Shadow DOM 内の要素を取得するヘルパー
const arch = (page: Page) => page.locator('#arch');
const cell = (page: Page, id: string) => arch(page).locator(`[data-cell-id="${id}"]`).first();
const popover = (page: Page) => arch(page).locator('.dmp-popover');

test.beforeEach(async ({ page }) => {
  await page.goto('/');
  await expect(cell(page, 'gateway')).toHaveClass(/dmp-cell/);
});

test('ホバーで Markdown のポップアップが開き、離れると閉じる', async ({ page }) => {
  await cell(page, 'gateway').hover();
  await expect(popover(page)).toBeVisible();
  await expect(popover(page).locator('h2')).toHaveText('API Gateway');
  await expect(popover(page).locator('table')).toBeVisible();

  await page.mouse.move(5, 5);
  await expect(popover(page)).toBeHidden();
});

test('画像入りの Markdown を表示できる', async ({ page }) => {
  await cell(page, 'redis').hover();
  const img = popover(page).locator('img');
  await expect(img).toBeVisible();
  await expect.poll(() => img.evaluate((el: HTMLImageElement) => el.naturalWidth)).toBeGreaterThan(0);
});

test('md-src の外部ファイルを読み込み、ファイル基準で画像を解決する', async ({ page }) => {
  await cell(page, 'order').hover();
  await expect(popover(page).locator('h2')).toHaveText('注文サービス');
  const img = popover(page).locator('img');
  await expect(img).toHaveAttribute('src', /\/images\/order-states\.svg$/);
  await expect.poll(() => img.evaluate((el: HTMLImageElement) => el.naturalWidth)).toBeGreaterThan(0);
});

test('ポップアップへマウスを移しても閉じない', async ({ page }) => {
  await cell(page, 'auth').hover();
  await expect(popover(page)).toBeVisible();
  await popover(page).hover();
  await page.waitForTimeout(400);
  await expect(popover(page)).toBeVisible();
});

test('クリックで固定し、外側クリックで閉じる', async ({ page }) => {
  await cell(page, 'stock').click();
  await expect(popover(page)).toBeVisible();
  await page.mouse.move(5, 5);
  await page.waitForTimeout(400);
  await expect(popover(page)).toBeVisible();
  await page.mouse.click(5, 5);
  await expect(popover(page)).toBeHidden();
});

test('キーボード（Tab / Escape）で操作できる', async ({ page }) => {
  await cell(page, 'user').focus();
  await expect(popover(page)).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(popover(page)).toBeHidden();
});

test('圧縮 XML と、SVG + .drawio 分離の図も紐付けられる', async ({ page }) => {
  const diagrams = page.locator('drawio-md');
  await expect(diagrams.nth(1).locator('.dmp-cell')).toHaveCount(5);
  await expect(diagrams.nth(2).locator('.dmp-cell')).toHaveCount(5);
});

test('src と他の属性を同時に変えると、新しい src を読み込む', async ({ page }) => {
  await page.evaluate(() => {
    const el = document.querySelector('#arch')!;
    el.setAttribute('no-badges', '');
    el.setAttribute('src', 'diagrams/pipeline.drawio.svg');
  });
  await expect(arch(page).locator('.dmp-cell')).toHaveCount(5);
  await expect(arch(page).locator('[data-cell-id="build"]')).toHaveClass(/dmp-cell/);
});

test('trigger プロパティに代入できる', async ({ page }) => {
  await page.evaluate(() => {
    (document.querySelector('#arch') as HTMLElement & { trigger: string }).trigger = 'click';
  });
  await expect(arch(page)).toHaveAttribute('trigger', 'click');
  await cell(page, 'gateway').hover();
  await page.waitForTimeout(400);
  await expect(popover(page)).toBeHidden();
  await cell(page, 'gateway').click();
  await expect(popover(page)).toBeVisible();
});

test('記入例に、選んだノードの draw.io の記入内容が表示される', async ({ page }) => {
  await expect(page.locator('#ex-id')).toHaveText('gateway');
  await expect(page.locator('#ex-prop')).toHaveText('md');
  await expect(page.locator('#ex-value')).toContainText('## API Gateway');

  // 図でポップアップを開くと、記入例も切り替わる
  await cell(page, 'order').hover();
  await expect(page.locator('#ex-prop')).toHaveText('md-src');
  await expect(page.locator('#ex-file-value')).toContainText('## 注文サービス');

  // ボタンからも選べる
  await page.locator('#ex-chips button', { hasText: 'CDN' }).click();
  await expect(page.locator('#ex-prop')).toHaveText('note');
  await expect(page.locator('#ex-file')).toBeHidden();
});
