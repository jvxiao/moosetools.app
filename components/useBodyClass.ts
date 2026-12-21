'use client';

import { useEffect } from 'react';

/**
 * 挂载期间给 <body> 加一个类，卸载时摘掉。
 * dashboard / admin 用它把全站营销导航（body.dashboard-mode > .nav）藏掉，
 * 换成站内的精简栏。放在 effect 里而不是写死在 layout：路由切换回来时
 * 必须自动还原，不能靠每个页面记得清。
 */
export function useBodyClass(className: string) {
  useEffect(() => {
    document.body.classList.add(className);
    return () => document.body.classList.remove(className);
  }, [className]);
}