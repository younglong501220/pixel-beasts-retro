// 手機版面：把遊戲主區塊（掌機外殼、遊戲盤面＋按鈕等）縮放到剛好一屏，不用上下捲動就能玩。
// 只在觸控裝置上作用；電腦版不變。
//
// 用法（在 HTML 上標記）：
//   data-fit="block"   要縮放到一屏內的主區塊（只能有一個）
//   data-fit="keep"    要一起留在畫面上的元素（例如頂部狀態列），計算可用高度時會扣掉它
// 縮放用 CSS zoom（不會影響彈出視窗的定位，按鈕點擊位置也正確）。
// 頁面一打開會自動捲到主區塊（含 keep 元素）的位置。

const MIN_ZOOM = 0.5;
const MQ = '(pointer: coarse)';

function px(n: number) {
  return Math.round(n * 1000) / 1000;
}

function apply() {
  const block = document.querySelector<HTMLElement>('[data-fit="block"]');
  if (!block) return;
  // 手機橫放時若已有「橫放縮成一屏」(landscapeFit) 接手，這裡就不縮放
  const coarse = window.matchMedia?.(MQ).matches && !document.documentElement.classList.contains('lf-on');
  if (!coarse) {
    if (block.style.zoom) { block.style.zoom = ''; block.style.width = ''; }
    return;
  }
  // 量原始大小（先拿掉縮放與固定寬度；關掉這個區塊的轉場動畫，免得量到動畫中途的大小）
  block.style.transition = 'none';
  const prev = block.style.zoom;
  block.style.zoom = '';
  block.style.width = '';
  const r = block.getBoundingClientRect();
  // 要一起留在畫面上的部分：從最上面的 keep 元素到主區塊頂端（含中間的間距）
  const keeps = Array.from(document.querySelectorAll<HTMLElement>('[data-fit="keep"]')).filter((el) => el.getBoundingClientRect().height > 0);
  const firstTop = Math.min(r.top, ...keeps.map((el) => el.getBoundingClientRect().top));
  const vh = window.visualViewport?.height ?? window.innerHeight;
  const vw = window.visualViewport?.width ?? window.innerWidth;
  // 橫放時高度太少，只留主區塊（標題列可往上捲回來）
  const landscape = vw > vh;
  const keepH = keeps.length && !landscape ? Math.max(0, r.top - firstTop) : stickyHeight();
  const availH = vh - keepH - 12;
  const availW = vw - 20;
  // data-fit-max 可允許放大（例如裝置畫面原本太小），預設最多 1（只縮不放）
  const maxZ = parseFloat(block.dataset.fitMax || '1') || 1;
  let z = Math.min(maxZ, availH / Math.max(1, r.height), availW / Math.max(1, r.width));
  z = Math.max(MIN_ZOOM, z);
  const next = Math.abs(z - 1) < 0.015 ? '' : String(px(z));
  // 縮放時把寬度固定成原本的寬度，內容排版才會跟著等比例縮小（不然會被撐寬變高）
  if (next) {
    block.style.width = `${px(r.width)}px`;
    block.style.marginLeft = 'auto';
    block.style.marginRight = 'auto';
  }
  block.style.zoom = next;
  if (next !== prev) window.dispatchEvent(new Event('fitzoom'));
}

/** 黏在頂端的標題列（sticky／fixed）一定會佔住畫面，橫放時也要扣掉 */
function stickyHeight() {
  let h = 0;
  document.querySelectorAll<HTMLElement>('[data-fit="keep"]').forEach((el) => {
    const pos = getComputedStyle(el).position;
    if (pos === 'sticky' || pos === 'fixed') h += el.getBoundingClientRect().height;
  });
  return h;
}

let scrolled = false;
function scrollToGame() {
  if (scrolled || !window.matchMedia?.(MQ).matches || document.documentElement.classList.contains('lf-on')) return;
  const landscape = window.innerWidth > window.innerHeight;
  const first =
    (!landscape && document.querySelector<HTMLElement>('[data-fit="keep"]')) ||
    document.querySelector<HTMLElement>('[data-fit="block"]');
  if (!first) return;
  scrolled = true;
  const top = first.getBoundingClientRect().top + window.scrollY - 4 - (landscape ? stickyHeight() : 0);
  if (top > 8) window.scrollTo({ top, behavior: 'auto' });
}

let raf = 0;
function schedule() {
  cancelAnimationFrame(raf);
  raf = requestAnimationFrame(apply);
}

if (typeof window !== 'undefined') {
  window.addEventListener('resize', schedule);
  window.addEventListener('orientationchange', () => setTimeout(() => { apply(); scrolled = false; scrollToGame(); }, 300));
  window.visualViewport?.addEventListener('resize', schedule);
  // 遊戲畫面切換（例如從標題進入遊戲）時內容高度會變，定期重新計算
  window.setInterval(apply, 1000);
  const start = () => {
    apply();
    setTimeout(() => { apply(); scrollToGame(); }, 400);
  };
  if (document.readyState === 'complete') start();
  else window.addEventListener('load', start);
}

export {};
