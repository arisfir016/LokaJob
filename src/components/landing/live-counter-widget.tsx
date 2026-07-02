"use client"

import { useEffect, useState } from "react"
import { motion } from "framer-motion"
import { GlassCard } from "@/components/shared/glass-card"
import { Users } from "lucide-react"

function Counter({ target, duration = 2000 }: { target: number; duration?: number }) {
  const [count, setCount] = useState(0)

  useEffect(() => {
    const startTime = performance.now()

    function animate(now: number) {
      const elapsed = now - startTime
      const progress = Math.min(elapsed / duration, 1)
      const eased = 1 - Math.pow(1 - progress, 3)
      setCount(Math.floor(eased * target))

      if (progress < 1) {
        requestAnimationFrame(animate)
      }
    }

    requestAnimationFrame(animate)
  }, [target, duration])

  return <span>{count.toLocaleString()}</span>
}

export function LiveCounterWidget() {
  return (
    <motion.div
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.6, delay: 0.8 }}
      className="w-full sm:w-auto"
    >
      <GlassCard className="flex items-center gap-3 px-4 py-3">
        <div className="flex h-9 w-9 items-center justify-center rounded-full bg-accent-emerald/10">
          <Users size={16} className="text-accent-emerald" />
        </div>
        <div>
          <p className="text-xs text-text-muted">Live users</p>
          <p className="text-sm font-semibold text-accent-emerald tabular-nums">
            <Counter target={1247} /> online now
          </p>
        </div>
      </GlassCard>
    </motion.div>
  )
}
