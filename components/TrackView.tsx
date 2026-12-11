'use client';

import { useEffect } from 'react';
import { track } from '@/lib/analytics';

/**
 * 给单个页面记一条自定义事件。Plausible 自己会记浏览量，
 * 这里补的是「进了定价页」这类能串成漏斗的节点。
 */
export function TrackView({ name, props }: { name: string; props?: Record<string, string> }) {
  useEffect(() => {
    track(name, props);
    // 只在挂载时记一次，props 是常量，故意不放依赖
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [name]);

  return null;
}