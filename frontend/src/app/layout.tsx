import type { Metadata } from 'next';
import './globals.css';

export const metadata: Metadata = {
  title: 'FACTCHECK.COM — Fight misinformation. Verify before you share.',
  description:
    'Paste any headline, claim, or URL for instant fact-checking powered by heuristic analysis, domain intelligence, and AI-assisted reasoning.',
  keywords: ['fact check', 'misinformation', 'fake news', 'verification', 'news check'],
  openGraph: {
    title: 'FACTCHECK.COM',
    description: 'Fight misinformation. Verify before you share.',
    url: 'https://factcheck.com',
    siteName: 'FACTCHECK.COM',
    type: 'website',
  },
  twitter: {
    card: 'summary_large_image',
    title: 'FACTCHECK.COM',
    description: 'Fight misinformation. Verify before you share.',
  },
  robots: { index: true, follow: true },
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <head>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="anonymous" />
        <link
          href="https://fonts.googleapis.com/css2?family=DM+Sans:ital,opsz,wght@0,9..40,400;0,9..40,500;0,9..40,600;0,9..40,700;0,9..40,800;1,9..40,400&family=Instrument+Serif:ital@0;1&display=swap"
          rel="stylesheet"
        />
      </head>
      <body className="min-h-screen flex flex-col">{children}</body>
    </html>
  );
}
