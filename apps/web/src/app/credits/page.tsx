import Link from 'next/link';

const films=[
  {title:'Big Buck Bunny',year:2008,credit:'© 2008 Blender Foundation / www.bigbuckbunny.org',license:'CC BY 3.0',licenseUrl:'https://creativecommons.org/licenses/by/3.0/',source:'https://peach.blender.org/about/'},
  {title:'Elephants Dream',year:2006,credit:'© 2006 Blender Foundation / Netherlands Media Art Institute / www.elephantsdream.org',license:'CC BY 2.5',licenseUrl:'https://creativecommons.org/licenses/by/2.5/',source:'https://orange.blender.org/page/2/'},
  {title:'Sintel',year:2010,credit:'© Blender Foundation / durian.blender.org',license:'CC BY 3.0',licenseUrl:'https://creativecommons.org/licenses/by/3.0/',source:'https://durian.blender.org/sharing/'},
  {title:'Tears of Steel',year:2012,credit:'(CC) Blender Foundation / mango.blender.org',license:'CC BY 3.0',licenseUrl:'https://creativecommons.org/licenses/by/3.0/',source:'https://mango.blender.org/about/'}
];

export default function CreditsPage(){
  return <main className="page-shell"><div className="page-container">
    <Link href="/browse" className="back-link">← Back to catalogue</Link>
    <p className="page-eyebrow">Transparency matters</p>
    <h1 className="page-title">Film credits & licences</h1>
    <p className="page-copy">StreamSphere is a portfolio demonstration featuring open movies from the Blender Foundation. The films are not owned by StreamSphere. They remain the work of their original creators and are shared with attribution under their Creative Commons licences.</p>
    <div className="credits-grid">{films.map(f=><article key={f.title} className="credits-card">
      <span className="media-meta">{f.year} · Blender Foundation</span>
      <h2>{f.title}</h2>
      <p>{f.credit}</p>
      <div className="credits-links"><a href={f.licenseUrl} target="_blank" rel="noreferrer">{f.license}</a><a href={f.source} target="_blank" rel="noreferrer">Official licence/source ↗</a></div>
    </article>)}</div>
    <div className="watch-credit"><strong>Usage note</strong><p>Creative Commons Attribution requires appropriate credit and a link to the licence. The original films' end-credit rolls are retained in the streamed versions. StreamSphere is independent and is not affiliated with or endorsed by the Blender Foundation.</p></div>
    <p className="catalog-footnote">The demo streams public sample MP4 copies. Availability of third-party hosting can change; replace media only with content whose streaming and reuse rights have been verified.</p>
    <Link href="/browse" className="media-link">Explore the films</Link>
  </div></main>;
}
