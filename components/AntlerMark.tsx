import Image from 'next/image';

/**
 * 品牌标记：盾牌里的驼鹿侧脸。
 *
 * 图形不再手写 SVG，而是和 favicon 同一份源图导出的透明底橙色版
 * （`scripts/build-icons.mjs` 里的 buildMark 从 1024 源图抠出色度通道生成）。
 * 换标志时只要替换源图重跑脚本，导航、页脚、标签页三处会一起更新。
 */
export function AntlerMark({ className = 'brand__mark' }: { className?: string }) {
  return (
    <Image
      className={className}
      src="/icons/mark-128.png"
      alt=""
      width={26}
      height={26}
      aria-hidden="true"
      priority
    />
  );
}
