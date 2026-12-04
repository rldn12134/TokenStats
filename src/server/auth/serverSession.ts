import { cookies } from 'next/headers';
import { ADMIN_COOKIE, verifySessionToken } from './session';

/** Admin check for server components. */
export async function isAdminSession(): Promise<boolean> {
  const store = await cookies();
  return verifySessionToken(store.get(ADMIN_COOKIE)?.value);
}
