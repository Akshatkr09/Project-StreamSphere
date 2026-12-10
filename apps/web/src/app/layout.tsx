import type { Metadata } from 'next';
import './globals.css';
export const metadata: Metadata = { title: 'StreamSphere — Find your next story', description: 'A world of films, series and documentaries. Discover something worth watching.' };
export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) { return <html lang="en"><body>{children}</body></html>; }
