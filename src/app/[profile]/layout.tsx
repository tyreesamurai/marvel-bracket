import { io } from "next/cache";
import { notFound } from "next/navigation";
import { getProfile } from "@/lib/queries";
import { Tabs } from "./tabs";

export default async function ProfileLayout({
  children,
  params,
}: LayoutProps<"/[profile]">) {
  const { profile: slug } = await params;
  await io();
  const profile = getProfile(slug);
  if (!profile) notFound();

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <h1 className="text-2xl font-semibold">{profile.name}</h1>
        <Tabs slug={profile.slug} />
      </div>
      {children}
    </div>
  );
}
