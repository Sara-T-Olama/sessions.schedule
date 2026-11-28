import type { ReactNode } from "react";
import { Link } from "@tanstack/react-router";
import { Atom } from "lucide-react";
import { ThemeToggle } from "./ThemeToggle";

export function SiteHeader({ right }: { right?: ReactNode }) {
  return (
    <header className="sticky top-0 z-30 border-b border-border/60 bg-background/80 backdrop-blur">
      <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-3 px-4 py-3">
        <Link to="/" className="flex min-w-0 items-center gap-2">
          <span className="grid h-9 w-9 shrink-0 place-items-center rounded-xl bg-metallic-copper">
            <Atom className="h-5 w-5" />
          </span>
          <span className="leading-tight">
            <span className="block font-display text-xl font-semibold">Eng. Sara T Olama</span>
            <span className="block text-xs text-muted-foreground">Mathematics & Physics</span>
          </span>
        </Link>
        <nav className="flex items-center gap-1 text-sm">
          <Link
            to="/"
            className="rounded-lg px-3 py-2 hover:text-foreground"
            inactiveProps={{ className: "text-muted-foreground" }}
            activeProps={{ className: "rounded-lg px-3 py-2 bg-metallic-gold text-accent-foreground" }}
            activeOptions={{ exact: true }}
          >
            Public
          </Link>
          <Link
            to="/teacher"
            className="rounded-lg px-3 py-2 hover:text-foreground"
            inactiveProps={{ className: "text-muted-foreground" }}
            activeProps={{ className: "rounded-lg px-3 py-2 bg-metallic-gold text-accent-foreground" }}
          >
            Teacher
          </Link>
          {right}
          <ThemeToggle />
        </nav>
      </div>
    </header>
  );
}
