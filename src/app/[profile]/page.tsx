import { redirect } from "next/navigation";

export default async function ProfileIndex({
  params,
}: PageProps<"/[profile]">) {
  const { profile } = await params;
  redirect(`/${encodeURIComponent(profile)}/watchlist`);
}
