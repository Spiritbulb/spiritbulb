import type { Metadata } from "next";
import Link from "next/link";

// Where /go/mcloud and /go/bookshare send a signed-in user whose handoff failed. Sending them to
// /login instead would loop: /login sees the valid session and redirects straight back to
// /go/mcloud, which fails again.
export const metadata: Metadata = {
  title: "Couldn't open the app",
  robots: { index: false, follow: false },
};

export default async function HandoffFailedPage({
  searchParams,
}: {
  searchParams: Promise<{ env?: string; app?: string }>;
}) {
  const { env, app } = await searchParams;
  const bookshare = app === "bookshare";
  const name = bookshare ? "Bookshare" : "MCloud";
  // A failed staging handoff retries against staging, not production.
  const retry = bookshare ? "/go/bookshare" : env === "staging" ? "/go/mcloud?env=staging" : "/go/mcloud";
  return (
    <main className="mx-auto flex min-h-[60vh] max-w-md flex-col items-center justify-center gap-4 px-6 text-center">
      <h1 className="text-2xl font-semibold">We couldn&apos;t open {name}</h1>
      <p className="text-sm opacity-70">
        You&apos;re signed in to Spiritbulb, but the handoff to {name} didn&apos;t go through.
        Try again in a moment.
      </p>
      <div className="flex gap-3">
        <Link href={retry} className="rounded-md bg-black px-4 py-2 text-sm text-white">
          Try again
        </Link>
        <Link href="/home" className="rounded-md border px-4 py-2 text-sm">
          Back to home
        </Link>
      </div>
    </main>
  );
}
