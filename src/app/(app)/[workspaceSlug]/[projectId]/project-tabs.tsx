"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { cn } from "@/lib/utils";

interface ProjectTabsProps {
  basePath: string;
}

export function ProjectTabs({ basePath }: ProjectTabsProps) {
  const pathname = usePathname();

  const tabs = [
    { label: "Board", href: `${basePath}/board` },
    { label: "Time", href: `${basePath}/time` },
    { label: "Reports", href: `${basePath}/reports` },
    { label: "Calendar", href: `${basePath}/calendar` },
    { label: "Settings", href: `${basePath}/settings` },
  ];

  return (
    <nav className="mb-6 flex gap-1 rounded-lg bg-muted p-1 w-fit">
      {tabs.map((tab) => (
        <Link
          key={tab.href}
          href={tab.href}
          className={cn(
            "inline-flex items-center justify-center rounded-md px-3 py-1.5 text-sm font-medium transition-colors",
            pathname.startsWith(tab.href)
              ? "bg-background text-foreground shadow-sm"
              : "text-muted-foreground hover:text-foreground"
          )}
        >
          {tab.label}
        </Link>
      ))}
    </nav>
  );
}
