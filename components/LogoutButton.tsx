'use client';

import { useState } from 'react';

export function LogoutButton() {
  const [pending, setPending] = useState(false);

  async function logout() {
    setPending(true);
    try {
      await fetch('/api/auth/logout', { method: 'POST' });
    } catch {
      /* 继续跳转，本地 cookie 清不掉也不挡住退出动作 */
    }
    window.location.href = '/';
  }

  return (
    <button className="btn btn--ghost btn--sm" type="button" onClick={logout} disabled={pending}>
      {pending ? 'Signing out…' : 'Sign out'}
    </button>
  );
}
