import { redirect } from "next/navigation";
import { createClient } from "@/lib/auth/server";
import { getUserNotifications } from "@/lib/actions/notification";
import { NotificationsClient } from "./notifications-client";

export default async function NotificationsPage() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect("/login");

  const notificationsList = await getUserNotifications(user.id);

  return (
    <div className="max-w-2xl">
      <NotificationsClient notifications={notificationsList} />
    </div>
  );
}
