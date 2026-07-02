"use client"

import { useState, useRef } from "react"
import { motion } from "framer-motion"
import { Search } from "lucide-react"
import { GlassCard } from "@/components/shared/glass-card"
import { TeaserChart } from "@/components/landing/teaser-chart"
import { LiveCounterWidget } from "@/components/landing/live-counter-widget"
import { LoginGateModal } from "@/components/landing/login-gate-modal"

const containerVariants = {
  hidden: { opacity: 0 },
  visible: {
    opacity: 1,
    transition: {
      staggerChildren: 0.12,
    },
  },
}

const childVariants = {
  hidden: { opacity: 0, y: 24 },
  visible: {
    opacity: 1,
    y: 0,
    transition: { duration: 0.6, ease: [0.25, 0.1, 0.25, 1] as const },
  },
}

export function Hero() {
  const [modalOpen, setModalOpen] = useState(false)
  const inputRef = useRef<HTMLInputElement>(null)

  function openGate() {
    setModalOpen(true)
  }

  return (
    <>
      <motion.section
        variants={containerVariants}
        initial="hidden"
        animate="visible"
        className="relative flex flex-col items-center px-4 pb-16 pt-28 text-center sm:pt-36 sm:text-left lg:flex-row lg:items-center lg:gap-12 lg:py-36 lg:px-10"
      >
        <div className="flex-1">
          <motion.div variants={childVariants}>
            <span className="inline-flex items-center gap-1.5 rounded-full border border-accent-violet/20 bg-accent-violet/5 px-3 py-1 text-xs font-medium text-accent-violet">
              2,000+ tech salaries indexed
            </span>
          </motion.div>

          <motion.h1
            variants={childVariants}
            className="mt-6 text-4xl font-bold leading-tight tracking-tight text-text-primary sm:text-5xl lg:text-6xl"
          >
            Know your worth.
            <br />
            <span className="bg-gradient-to-r from-accent-violet to-accent-emerald bg-clip-text text-transparent">
              Anywhere in the world.
            </span>
          </motion.h1>

          <motion.p
            variants={childVariants}
            className="mx-auto mt-4 max-w-lg text-base leading-relaxed text-text-muted sm:mx-0 sm:text-lg"
          >
            Real salary data from international tech jobs — filter by role, country,
            experience, and see where you stand in the global market.
          </motion.p>

          <motion.div variants={childVariants} className="mt-8">
            <div
              className="mx-auto flex w-full max-w-2xl items-center gap-2 sm:mx-0"
            >
              <div className="relative flex-1">
                <Search
                  size={18}
                  className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-text-muted"
                />
                <input
                  ref={inputRef}
                  onFocus={openGate}
                  onClick={openGate}
                  placeholder="Search job titles, tech stacks, countries..."
                  className="w-full rounded-xl border border-white/10 bg-white/5 py-3 pl-11 pr-4 text-sm text-text-primary placeholder:text-text-muted outline-none transition-colors focus:border-accent-violet/50 focus:bg-white/[0.07]"
                  aria-label="Search salaries"
                />
              </div>
              <button
                onClick={openGate}
                className="hidden whitespace-nowrap rounded-xl bg-accent-violet px-6 py-3 text-sm font-medium text-white transition-colors hover:bg-accent-violet/90 sm:inline-flex"
              >
                Explore salaries
              </button>
            </div>
            <p className="mt-3 text-xs text-text-muted">
              Tap to unlock the full dashboard — it&apos;s free.
            </p>
          </motion.div>

          <motion.div variants={childVariants} className="mt-6">
            <LiveCounterWidget />
          </motion.div>
        </div>

        <motion.div
          variants={childVariants}
          className="mt-12 w-full lg:mt-0 lg:max-w-xl"
        >
          <GlassCard className="p-4 sm:p-6">
            <div className="mb-4 flex items-center justify-between">
              <h3 className="text-sm font-medium text-text-primary">
                Avg Salary by Role
              </h3>
              <span className="text-xs text-text-muted">Global · 2025</span>
            </div>
            <TeaserChart />
            <p className="mt-3 text-xs text-text-muted text-center">
              Top 5 roles by average annual salary (USD)
            </p>
          </GlassCard>
        </motion.div>
      </motion.section>

      <LoginGateModal open={modalOpen} onClose={() => setModalOpen(false)} />
    </>
  )
}
