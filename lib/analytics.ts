/**
 * 埋点只有一层：track()。
 * 页面里不要直接碰 window.umami 或 window.plausible，否则将来换供应商要改十几处。
 *
 * 设计原则：埋点永远不能影响主流程。所有分支都吞异常，没有配置时是空操作。
 */

type Props = Record<string, string | number | boolean>;

declare global {
  interface Window {
    umami?: { track: (event: string, data?: Props) => void };
    plausible?: (event: string, options?: { props?: Props }) => void;
    __mt?: { name: string; props?: Props; ts: number }[];
  }
}

export function track(name: string, props?: Props): void {
  if (typeof window === 'undefined') return;
  try {
    // Umami 的 data 只接受扁平对象，值必须是 string / number / boolean，
    // 传嵌套对象会被静默丢掉，所以这里的 Props 类型就是全部可用的形状。
    window.umami?.track(name, props);
    window.plausible?.(name, props ? { props } : undefined);
    // 本地调试用：控制台输入 __mt 能看到最近发生的事件
    const log = (window.__mt = window.__mt ?? []);
    log.push({ name, props, ts: Date.now() });
    if (log.length > 50) log.shift();
  } catch {
    /* 埋点失败不影响页面 */
  }
}