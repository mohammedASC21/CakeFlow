import { redirect } from "next/navigation";
import { Sidebar } from "@/components/layout/sidebar";
import { createClient } from "@/lib/supabase/server";
import { getStaffAccess } from "@/lib/auth/authorization";

export default async function WorkspaceLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  const access = await getStaffAccess(await createClient());
  if (access.status === "unauthenticated") redirect("/login");
  if (access.status === "forbidden") redirect("/login?reason=staff");
  if (access.status !== "authorized") throw new Error("Unable to verify staff access. Please try again later.");
  return <div className="min-h-screen md:flex"><Sidebar displayName={access.displayName} /><div className="min-w-0 flex-1">{children}</div></div>;
}
