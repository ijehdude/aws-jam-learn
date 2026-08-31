import type { Metadata, Viewport } from 'next';
import './globals.css';

export const metadata: Metadata = {
  title: {
    default: 'CloudForge — architecture decision practice for AWS',
    template: '%s · CloudForge',
  },
  description:
    'A self-paced curriculum that teaches AWS architecture the way an architect works: by making trade-off decisions under constraints and getting told why you were right or wrong.',
  metadataBase: new URL(process.env.NEXT_PUBLIC_SITE_URL ?? 'http://localhost:3000'),
};

export const viewport: Viewport = {
  themeColor: [
    { media: '(prefers-color-scheme: light)', color: '#fbfcfd' },
    { media: '(prefers-color-scheme: dark)', color: '#0b0e14' },
  ],
};

/** Applies the stored theme before first paint so there is no flash. */
const THEME_SCRIPT = `
(function(){try{var t=localStorage.getItem('cf-theme');
if(t==='dark'||t==='light')document.documentElement.setAttribute('data-theme',t);}catch(e){}})();
`;

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: THEME_SCRIPT }} />
      </head>
      <body className="min-h-dvh">{children}</body>
    </html>
  );
}
