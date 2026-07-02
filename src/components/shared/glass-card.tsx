import { cn } from "@/lib/utils"

interface GlassCardProps {
  children: React.ReactNode
  className?: string
}

export function GlassCard({ children, className }: GlassCardProps) {
  return (
    <div
      className={cn(
        "rounded-2xl border border-white/10 bg-white/5 backdrop-blur-md",
        "shadow-xl shadow-black/20",
        "p-5 sm:p-6 lg:p-8",
        "transition-all duration-300",
        "hover:border-white/20 hover:shadow-violet-500/10",
        className,
      )}
    >
      {children}
    </div>
  )
}
