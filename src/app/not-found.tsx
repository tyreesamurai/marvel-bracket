import Link from "next/link";

export default function NotFound() {
  return (
    <div className="space-y-3">
      <h1 className="text-2xl font-semibold">Not found</h1>
      <p className="text-zinc-500">That profile or page doesn&apos;t exist.</p>
      <Link href="/" className="text-red-600 underline">
        Back to profiles
      </Link>
    </div>
  );
}
