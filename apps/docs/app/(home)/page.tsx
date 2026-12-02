import Link from 'next/link';

export default function HomePage() {
  return (
    <main className="flex flex-1 flex-col items-center justify-center gap-4 p-8 text-center">
      <h1 className="text-2xl font-bold">STOWAWAY docs</h1>
      <p className="text-fd-muted-foreground">The app lives at the site root; the docs live under /docs.</p>
      <Link href="/docs" className="font-medium underline">Open the docs</Link>
    </main>
  );
}
