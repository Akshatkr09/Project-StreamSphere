'use client';
export default function ErrorPage({reset}:{error:Error&{digest?:string};reset:()=>void}) {
  return <main className="error-page">
    <div className="error-card">
      <span className="page-eyebrow">A small interruption</span>
      <h1 className="page-title">That didn’t go as planned.</h1>
      <p className="page-copy">Something went wrong while loading this page. Your account and saved details have not been changed.</p>
      <button onClick={reset} className="button-primary">Try again</button>
    </div>
  </main>;
}
