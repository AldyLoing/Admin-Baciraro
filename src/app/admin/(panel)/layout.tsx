import { redirect } from "next/navigation";
import { requireAdmin } from "@/utils/admin";
import Sidebar from "@/components/admin/Sidebar";
import CommandPalette from "@/components/admin/CommandPalette";
import Topbar from "@/components/admin/Topbar";
import SpaceTabs from "@/components/admin/SpaceTabs";
import BottomNav from "@/components/admin/BottomNav";
import FeedbackHost from "@/components/ui/FeedbackHost";

export default async function AdminPanelLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const admin = await requireAdmin();

  if (!admin) {
    redirect("/admin/login");
  }

  const name = admin.name || admin.username || "Admin";
  const role = admin.role || "Member";
  const avatarUrl = admin.avatar_url ?? null;

  return (
    <div className="min-h-screen bg-canvas md:flex">
      <FeedbackHost />
      <Sidebar />
      <div className="flex min-w-0 flex-1 flex-col">
        <Topbar name={name} role={role} avatarUrl={avatarUrl} search={<CommandPalette />} />
        <SpaceTabs />
        <main className="flex-1 px-4 pt-4 pb-28 md:px-8 md:pt-6 md:pb-12">
          <div className="mx-auto w-full max-w-7xl">{children}</div>
        </main>
      </div>
      <BottomNav />
    </div>
  );
}
