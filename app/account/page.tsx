import { redirect } from 'next/navigation';

/** 旧链接 /account/ 保留，统一跳到新的仪表盘。 */
export default function AccountPage() {
  redirect('/dashboard/');
}
