import React from 'react'

export function PageHeader({
  title,
  description,
  kicker,
  action,
}: {
  title: string
  description?: string
  kicker?: string
  action?: React.ReactNode
}) {
  return (
    <div className="mb-5 flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
      <div>
        {kicker && (
          <p className="mb-1 font-mono text-[11px] uppercase tracking-widest text-emerald-700">
            {kicker}
          </p>
        )}
        <h1 className="font-editorial text-3xl font-normal tracking-tight text-[#0c0d0d]">
          {title}
        </h1>
        {description && <p className="mt-1 text-sm text-slate-600">{description}</p>}
      </div>
      {action && <div className="flex items-center gap-2">{action}</div>}
    </div>
  )
}
