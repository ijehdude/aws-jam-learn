import { AppNav } from '@/components/layout/app-nav';
import { Footer } from '@/components/layout/footer';
import { getSearchIndex } from '@/lib/content/loader';
import { getCurrentUser } from '@/lib/supabase/server';

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const user = await getCurrentUser();
  // Built from /content at render time and passed down, so the palette needs
  // no API route and works with the AI layer and Supabase both switched off.
  const searchIndex = getSearchIndex();
  return (
    <div className="flex min-h-dvh flex-col">
      <AppNav user={user?.email ? { email: user.email } : null} searchIndex={searchIndex} />
      <main className="flex-1">{children}</main>
      <Footer />
    </div>
  );
}
