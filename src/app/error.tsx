"use client";

export default function ErrorPage() {
  return <main className="center">
    <h1>Draftspace couldn’t load</h1>
    <button className="primary" onClick={() => location.reload()}>Try again</button>
  </main>;
}
