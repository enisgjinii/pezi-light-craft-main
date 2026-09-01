import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { AdminDashboard } from "@/components/admin/AdminDashboard";
import { AdminLogin } from "@/components/admin/AdminLogin";
import { adminPinRequired, isAdminUnlocked } from "@/lib/admin-auth";

export const Route = createFileRoute("/admin")({
  head: () => ({
    meta: [{ title: "Pezi Admin" }],
  }),
  component: AdminPage,
});

function AdminPage() {
  const [ready, setReady] = useState(false);
  const [unlocked, setUnlocked] = useState(false);

  useEffect(() => {
    setUnlocked(isAdminUnlocked());
    setReady(true);
  }, []);

  if (!ready) {
    return (
      <div className="flex min-h-dvh items-center justify-center bg-[#fcf9f5] text-xs text-muted-foreground">
        …
      </div>
    );
  }

  if (adminPinRequired() && !unlocked) {
    return <AdminLogin onUnlocked={() => setUnlocked(true)} />;
  }

  return <AdminDashboard />;
}
