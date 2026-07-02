"use client"

import { motion } from "framer-motion"
import { Menu, X } from "lucide-react"
import { useState } from "react"
import { cn } from "@/lib/utils"

export function Navbar() {
  const [mobileOpen, setMobileOpen] = useState(false)

  return (
    <nav className="fixed inset-x-0 top-0 z-50 border-b border-white/10 bg-base/80 backdrop-blur-xl">
      <div className="mx-auto flex h-16 max-w-7xl items-center justify-between px-4 sm:px-6 lg:px-10">
        <a
          href="/"
          className="flex items-center gap-2 text-lg font-semibold tracking-tight text-text-primary"
        >
          <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-accent-violet/20 text-sm font-bold text-accent-violet">
            L
          </span>
          LokaJob
        </a>

        <div className="hidden items-center gap-8 lg:flex">
          <a
            href="#"
            className="text-sm text-text-muted transition-colors hover:text-text-primary"
          >
            Insights
          </a>
          <a
            href="#"
            className="text-sm text-text-muted transition-colors hover:text-text-primary"
          >
            Salaries
          </a>
          <a
            href="#"
            className="text-sm text-text-muted transition-colors hover:text-text-primary"
          >
            About
          </a>
          <button className="rounded-full bg-accent-violet px-5 py-2 text-sm font-medium text-white transition-colors hover:bg-accent-violet/90">
            Sign In
          </button>
        </div>

        <button
          onClick={() => setMobileOpen(!mobileOpen)}
          className="flex items-center justify-center rounded-lg p-2 text-text-muted transition-colors hover:text-text-primary lg:hidden"
          aria-label="Toggle menu"
        >
          {mobileOpen ? <X size={22} /> : <Menu size={22} />}
        </button>
      </div>

      {mobileOpen && (
        <motion.div
          initial={{ opacity: 0, y: -8 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: -8 }}
          className="border-t border-white/10 bg-surface px-4 py-4 lg:hidden"
        >
          <div className="flex flex-col gap-3">
            <a
              href="#"
              className="rounded-lg px-3 py-2 text-sm text-text-muted transition-colors hover:bg-white/5 hover:text-text-primary"
            >
              Insights
            </a>
            <a
              href="#"
              className="rounded-lg px-3 py-2 text-sm text-text-muted transition-colors hover:bg-white/5 hover:text-text-primary"
            >
              Salaries
            </a>
            <a
              href="#"
              className="rounded-lg px-3 py-2 text-sm text-text-muted transition-colors hover:bg-white/5 hover:text-text-primary"
            >
              About
            </a>
            <button className="rounded-full bg-accent-violet px-5 py-2 text-sm font-medium text-white transition-colors hover:bg-accent-violet/90">
              Sign In
            </button>
          </div>
        </motion.div>
      )}
    </nav>
  )
}
