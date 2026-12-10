import Link from 'next/link';

export default function HomePage() {
  return (
    <main className="home-page">
      <header className="site-header">
        <Link href="/" className="brand">stream<span>sphere</span></Link>
        <nav className="main-nav" aria-label="Main navigation">
          <Link href="/browse">Explore</Link>
          <Link href="/account">Plans</Link>
          <Link href="/login" className="nav-cta">Sign in</Link>
        </nav>
      </header>
      <section className="home-hero">
        <p className="home-eyebrow">A world of stories</p>
        <h1 className="home-title">Find your next <span>favourite.</span></h1>
        <p className="home-copy">Discover films, series and documentaries for every mood. Find something worth watching, then pick up right where you left off.</p>
        <div className="home-actions">
          <Link className="button-primary" href="/browse">Explore the catalogue</Link>
          <Link className="button-secondary" href="/register">Create account</Link>
        </div>
      </section>
    </main>
  );
}
