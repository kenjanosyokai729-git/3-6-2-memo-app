// 画面を4通り（幅2つ × 明暗）で開き、操作して、画面写真を撮る。
// 使い方: node check.cjs <画面写真を置くフォルダ> <ポート>
const { chromium } = require('playwright');
const [dir, port] = process.argv.slice(2);

const START = '/'; // 最初に開く場所
const READY = '.memo-form';

// 今回変えた操作に書き換える。画面の表示だけでなく、保存された結果まで確かめる。
// 名前を入れるときは `確認 ${name} ${Date.now()}` のように、何度実行しても重ならないものにする。
async function operate(page, name) {
  // 例（追加して、保存と読み直しまで確かめる）:
  // const title = `確認 ${name} ${Date.now()}`;
  // await page.fill('[aria-label="メモ"]', title);
  // await page.click('.memo-form [type="submit"]');
  // await page.locator('.memo-item', { hasText: title }).waitFor();
  // const saved = await page.evaluate(() => JSON.parse(localStorage.getItem('memos')));
  // if (!saved.some((m) => m.text === title)) throw new Error('保存されていない');
  // await page.reload();
  // await page.locator('.memo-item', { hasText: title }).waitFor();
  // await page.screenshot({ path: `${dir}/${name}-done.png` });
  throw new Error('operate がまだ書かれていない');
}

(async () => {
  if (!dir || !port) throw new Error('フォルダとポートを指定する');
  if (READY.startsWith('【記入')) throw new Error('READY がまだ書かれていない');
  const browser = await chromium.launch();
  for (const [name, width, height, colorScheme] of [
    ['390', 390, 844, 'light'], ['1280', 1280, 900, 'light'],
    ['390-dark', 390, 844, 'dark'], ['1280-dark', 1280, 900, 'dark'],
  ]) {
    const page = await browser.newPage({
      baseURL: `http://127.0.0.1:${port}`, viewport: { width, height }, colorScheme, deviceScaleFactor: 2,
    });
    page.setDefaultTimeout(10000);
    const errors = [];
    page.on('pageerror', (e) => errors.push(e.message));
    page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
    try {
      await page.goto(START);
      await page.locator(READY).first().waitFor();
      await page.screenshot({ path: `${dir}/${name}.png`, fullPage: true });
      await operate(page, name);
      const over = await page.evaluate(() => document.documentElement.scrollWidth - innerWidth);
      if (over > 0) errors.push(`横に ${over}px はみ出している`);
    } catch (e) { errors.push(e.message); }
    console.log(name, errors.length ? `NG ${errors.join(' / ')}` : 'OK');
    if (errors.length) process.exitCode = 1;
    await page.close();
  }
  await browser.close();
})().catch((e) => { console.error(e.message); process.exit(1); });
