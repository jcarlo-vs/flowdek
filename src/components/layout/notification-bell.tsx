"use client";

import { useState, useEffect } from "react";
import Link from "next/link";
import { Bell } from "lucide-react";
import { buttonVariants } from "@/components/ui/button";
import { getUnreadCount } from "@/lib/actions/notification";

interface NotificationBellProps {
  userId: string;
}

export function NotificationBell({ userId }: NotificationBellProps) {
  const [unread, setUnread] = useState(0);

  useEffect(() => {
    let mounted = true;

    async function fetch() {
      const count = await getUnreadCount(userId);
      if (mounted) setUnread(count);
    }

    fetch();
    const interval = setInterval(fetch, 30000);
    return () => {
      mounted = false;
      clearInterval(interval);
    };
  }, [userId]);

  return (
    <Link
      href="/notifications"
      className={`${buttonVariants({ variant: "ghost", size: "icon" })} relative`}
    >
      <Bell className="h-5 w-5" />
      {unread > 0 && (
        <span className="absolute -top-0.5 -right-0.5 flex h-4 min-w-4 items-center justify-center rounded-full bg-red-500 px-1 text-[10px] font-medium text-white">
          {unread > 9 ? "9+" : unread}
        </span>
      )}
      <span className="sr-only">
        Notifications{unread > 0 ? ` (${unread} unread)` : ""}
      </span>
    </Link>
  );
}
