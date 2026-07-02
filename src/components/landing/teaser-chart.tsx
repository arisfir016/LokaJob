"use client"

import { AreaChart, Area, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer } from "recharts"

const data = [
  { role: "Frontend", avgSalary: 85000 },
  { role: "Backend", avgSalary: 95000 },
  { role: "Full-Stack", avgSalary: 102000 },
  { role: "DevOps", avgSalary: 110000 },
  { role: "ML Eng", avgSalary: 135000 },
]

export function TeaserChart() {
  return (
    <div className="h-[220px] w-full sm:h-[280px] lg:h-[380px]">
      <ResponsiveContainer width="100%" height="100%">
        <AreaChart data={data} margin={{ top: 10, right: 10, left: 0, bottom: 0 }}>
          <defs>
            <linearGradient id="salaryGradient" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#A78BFA" stopOpacity={0.4} />
              <stop offset="100%" stopColor="#6EE7B7" stopOpacity={0.05} />
            </linearGradient>
          </defs>
          <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.06)" vertical={false} />
          <XAxis
            dataKey="role"
            axisLine={false}
            tickLine={false}
            tick={{ fill: "#94A3B8", fontSize: 12 }}
          />
          <YAxis
            axisLine={false}
            tickLine={false}
            tick={{ fill: "#94A3B8", fontSize: 12 }}
            tickFormatter={(v: number) => `$${(v / 1000).toFixed(0)}k`}
          />
          <Tooltip
            contentStyle={{
              background: "rgba(15,20,32,0.95)",
              border: "1px solid rgba(255,255,255,0.1)",
              borderRadius: "8px",
              color: "#F1F5F9",
              fontSize: "13px",
            }}
            formatter={(value) => [`$${Number(value).toLocaleString()}`, "Avg Salary"]}
          />
          <Area
            type="monotone"
            dataKey="avgSalary"
            stroke="#A78BFA"
            strokeWidth={2}
            fill="url(#salaryGradient)"
          />
        </AreaChart>
      </ResponsiveContainer>
    </div>
  )
}
