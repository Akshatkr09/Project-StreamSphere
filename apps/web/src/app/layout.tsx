import type { Metadata, Viewport } from 'next';
import './globals.css';

export const metadata: Metadata = {
  title: { default: 'StreamSphere — Find your next story', template: '%s | StreamSphere' },
  description: 'Discover independent films and open movies. Watch, explore, and continue where you left off.',
  applicationName: 'StreamSphere',
  openGraph: {
    title: 'StreamSphere — Find your next story',
    description: 'A curated collection of independent films and open movies.',
    type: 'website',
    siteName: 'StreamSphere',
  },
  robots: { index: true, follow: true },
};
export const viewport: Viewport = { width: 'device-width', initialScale: 1, themeColor: '#0b0d12' };
export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return <html lang="en"><body>{children}</body></html>;
}
