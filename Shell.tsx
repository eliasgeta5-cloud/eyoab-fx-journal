import { Link, useLocation } from "wouter";
import { cn } from "@/lib/utils";

const NAV = [
  { href: "/", label: "Dashboard", am: "ዳሽቦርድ" },
  { href: "/trades", label: "Trade Log", am: "መዝገብ" },
  { href: "/calendar", label: "Calendar", am: "ቀን መቁጠሪያ" },
  { href: "/analytics", label: "Analytics", am: "ትንተና" },
  { href: "/strategies", label: "Strategies", am: "ስትራቴጂ" },
  { href: "/data", label: "Data", am: "ዳታ" },
  { href: "/settings", label: "Settings", am: "ቅንብር" },
];

export function Shell({ children }: { children: React.ReactNode }) {
  const [location] = useLocation();

  return (
    <div className="min-h-screen bg-background">
      <header className="sticky top-0 z-40 border-b border-border/70 bg-[#0B2B22]/95 backdrop-blur">
        <div className="mx-auto flex max-w-[1400px] flex-wrap items-center gap-x-8 gap-y-3 px-5 py-3 lg:px-8">
          <Link href="/" className="group flex items-center gap-3">
            <span className="flex h-9 w-9 items-center justify-center rounded-sm border border-[#C9A227]/50 bg-[#C9A227]/10">
              <span className="num text-[15px] font-semibold text-[#C9A227]">ኢ</span>
            </span>
            <span className="leading-none">
              <span className="block font-display text-[17px] font-semibold tracking-tight text-cream">
                EYOAB <span className="text-[#C9A227]">FX</span>
              </span>
              <span className="mt-1 block text-[10px] uppercase tracking-[0.22em] text-muted-foreground">
                Journal · መዝገብ
              </span>
            </span>
          </Link>

          <nav className="order-3 flex w-full flex-wrap items-center gap-1 lg:order-2 lg:w-auto">
            {NAV.map((item) => {
              const active =
                item.href === "/" ? location === "/" : location.startsWith(item.href);
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  className={cn(
                    "rounded-sm px-3 py-1.5 text-[13px] font-medium transition-colors",
                    active
                      ? "bg-[#C9A227]/15 text-[#E4C55A]"
                      : "text-muted-foreground hover:bg-white/5 hover:text-cream",
                  )}
                >
                  {item.label}
                </Link>
              );
            })}
          </nav>

          <div className="order-2 ml-auto flex items-center gap-2 lg:order-3">
            <Link
              href="/trades?new=1"
              className="rounded-sm bg-[#C9A227] px-3.5 py-1.5 text-[13px] font-semibold text-[#0B2B22] transition-colors hover:bg-[#d8b23a]"
            >
              + Log trade
            </Link>
          </div>
        </div>
        <div className="tibeb-thin" />
      </header>

      <main className="mx-auto max-w-[1400px] px-5 py-7 lg:px-8 lg:py-9">{children}</main>

      <footer className="mt-10 border-t border-border/60">
        <div className="tibeb-thin" />
        <div className="mx-auto flex max-w-[1400px] flex-wrap items-center justify-between gap-3 px-5 py-6 text-[12px] text-muted-foreground lg:px-8">
          <p>
            EYOAB FX Journal — one journal, no excuses.{" "}
            <span className="text-muted-foreground/70">ራስን መግዛት የንግድ መሠረት ነው።</span>
          </p>
          <p className="text-muted-foreground/60">
            Fills come in by CSV import — no broker sync. Payment for paid tiers is arranged outside the app.
          </p>
        </div>
      </footer>
    </div>
  );
}

export function PageHeader({
  title,
  amharic,
  subtitle,
  action,
}: {
  title: string;
  amharic?: string;
  subtitle?: string;
  action?: React.ReactNode;
}) {
  return (
    <div className="mb-6 flex flex-wrap items-end justify-between gap-4">
      <div>
        {amharic && <p className="amharic mb-1.5">{amharic}</p>}
        <h1 className="font-display text-[30px] leading-tight text-cream lg:text-[36px]">{title}</h1>
        {subtitle && <p className="mt-1.5 max-w-2xl text-[13.5px] text-muted-foreground">{subtitle}</p>}
      </div>
      {action}
    </div>
  );
}

export function Panel({
  children,
  className,
  title,
  amharic,
  hint,
  action,
}: {
  children: React.ReactNode;
  className?: string;
  title?: string;
  amharic?: string;
  hint?: string;
  action?: React.ReactNode;
}) {
  return (
    <section className={cn("panel p-5", className)}>
      {(title || action) && (
        <div className="mb-4 flex items-start justify-between gap-3">
          <div>
            {amharic && <p className="amharic mb-1">{amharic}</p>}
            {title && <h2 className="font-display text-[17px] text-cream">{title}</h2>}
            {hint && <p className="mt-1 text-[12px] text-muted-foreground">{hint}</p>}
          </div>
          {action}
        </div>
      )}
      {children}
    </section>
  );
}

export function EmptyState({
  title,
  body,
  action,
}: {
  title: string;
  body: string;
  action?: React.ReactNode;
}) {
  return (
    <div className="flex flex-col items-center justify-center rounded-md border border-dashed border-border/80 bg-[#0E3327]/40 px-6 py-10 text-center">
      <div className="mb-3 flex h-10 w-10 items-center justify-center rounded-sm border border-[#C9A227]/40 bg-[#C9A227]/10">
        <span className="num text-[15px] text-[#C9A227]">፣</span>
      </div>
      <p className="font-display text-[15px] text-cream">{title}</p>
      <p className="mt-1.5 max-w-md text-[12.5px] leading-relaxed text-muted-foreground">{body}</p>
      {action && <div className="mt-4">{action}</div>}
    </div>
  );
}

export function Stat({
  label,
  amharic,
  value,
  sub,
  tone,
}: {
  label: string;
  amharic?: string;
  value: string;
  sub?: string;
  tone?: "win" | "loss" | "gold" | "neutral";
}) {
  const toneClass =
    tone === "win"
      ? "text-[#3E8E6E]"
      : tone === "loss"
        ? "text-[#B4552D]"
        : tone === "gold"
          ? "text-[#C9A227]"
          : "text-cream";
  return (
    <div className="panel px-4 py-3.5">
      <p className="text-[10.5px] uppercase tracking-[0.16em] text-muted-foreground">{label}</p>
      {amharic && <p className="amharic mt-0.5 text-[9.5px]">{amharic}</p>}
      <p className={cn("num mt-1.5 text-[24px] leading-none", toneClass)}>{value}</p>
      {sub && <p className="mt-1.5 text-[11.5px] text-muted-foreground">{sub}</p>}
    </div>
  );
}
