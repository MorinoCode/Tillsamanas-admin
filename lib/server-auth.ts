import { redirect } from 'next/navigation';
import { readSession } from './session';

export async function requireSession() {
  const session = await readSession();
  if (!session) redirect('/login');
  return session;
}
