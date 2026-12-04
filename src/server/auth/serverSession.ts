import { cookies } from 'next/headers';
import { ADMIN_COOKIE, verifySessionToken } from './session';

/** 서버 컴포넌트용 관리자 확인. */
export async function isAdminSession(): Promise<boolean> {
  const store = await cookies();
  return verifySessionToken(store.get(ADMIN_COOKIE)?.value);
}
