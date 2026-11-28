import { cn } from "@/lib/utils";
import BrandMark from "@/components/BrandMark";

// Mark plus company name, used in the sidebar, the mobile header and the sign-in screen.
export default function BrandLockup({ inverted = false, size = "md", className, showTagline = true }) {
  const large = size === "lg";
  return (
    <div className={cn("flex min-w-0 items-center gap-3", className)}>
      <BrandMark inverted={inverted} className={large ? "h-12 w-12" : "h-10 w-10"} />
      <div className="min-w-0 leading-tight">
        <p
          className={cn(
            "truncate font-heading font-bold tracking-[-0.02em]",
            large ? "text-[17px] sm:text-[18px]" : "text-[13.5px]",
            inverted ? "text-white" : "text-slate-900",
          )}
        >
          Construction Control Hub
        </p>
        {showTagline ? (
          <p
            className={cn(
              "mt-1 font-semibold uppercase",
              large ? "text-[9.5px] tracking-[0.24em]" : "text-[9px] tracking-[0.2em]",
              inverted ? "text-white/45" : "text-slate-400",
            )}
          >
            Internal operations platform
          </p>
        ) : null}
      </div>
    </div>
  );
}