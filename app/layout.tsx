import type { Metadata } from 'next';
import { Analytics } from '@vercel/analytics/next';
import './globals.css';

const SITE_URL = process.env.NEXT_PUBLIC_SITE_URL ?? 'https://shamewall.xyz';

export const metadata: Metadata = {
  title: 'ShameWall — your most shameful commits, ranked',
  description:
    'An embeddable card that runs a deterministic algorithm over your real GitHub commit messages and ranks the most shameful ones into a Hall of Shame.',
  metadataBase: new URL(SITE_URL),
  openGraph: {
    title: 'ShameWall — your most shameful commits, ranked',
    description:
      'Runs an algorithm over your commit history and surfaces your 5 most shameful commits. No AI, just receipts.',
    url: SITE_URL,
    siteName: 'ShameWall',
  },
  twitter: {
    card: 'summary_large_image',
    title: 'ShameWall — your most shameful commits, ranked',
    description:
      'Runs an algorithm over your commit history and surfaces your 5 most shameful commits.',
  },
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en">
      <body>
        {children}
        <Analytics />
      </body>
    </html>
  );
}
