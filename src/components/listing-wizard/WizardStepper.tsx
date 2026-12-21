import React from 'react'
import { Link } from 'react-router-dom'

interface WizardStepperProps {
  currentStep: 1 | 2 | 3 | 4
}

export const WizardStepper: React.FC<WizardStepperProps> = ({ currentStep }) => {
  const steps = [
    { num: 1, label: 'Pickup Location', path: '/listings/new/step-1' },
    { num: 2, label: 'Details & Photos', path: '/listings/new/step-2' },
    { num: 3, label: 'Pricing & Deposit', path: '/listings/new/step-3' },
    { num: 4, label: 'Review & Publish', path: '/listings/new/step-4' },
  ]

  return (
    <div className="w-full bg-white rounded-2xl p-5 sm:p-6 shadow-subtle border border-brand-border flex flex-col gap-4 mb-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
        <div>
          <span className="font-heading text-[11px] font-bold uppercase tracking-wider text-brand-teal">
            Step {currentStep} of 4
          </span>
          <h2 className="font-heading text-lg font-bold text-brand-dark tracking-tight">
            {steps[currentStep - 1].label}
          </h2>
        </div>
        <div className="flex items-center gap-1.5 px-3 py-1 rounded-full bg-brand-teal-soft text-brand-teal text-xs font-heading font-semibold w-fit">
          <span className="material-symbols-outlined text-[16px]">check_circle</span>
          <span>Kalkaji Community Feed Ready</span>
        </div>
      </div>

      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 pt-1">
        {steps.map((s) => {
          const isCurrent = s.num === currentStep
          const isDone = s.num < currentStep

          return (
            <Link
              key={s.num}
              to={s.path}
              className={`flex items-center gap-2.5 p-2 rounded-xl border transition-all ${
                isCurrent
                  ? 'bg-brand-teal-soft border-brand-teal/30 shadow-xs'
                  : 'bg-white hover:bg-brand-canvas border-brand-border'
              }`}
            >
              <div
                className={`w-7 h-7 rounded-full flex items-center justify-center font-heading font-bold text-xs shrink-0 ${
                  isCurrent
                    ? 'bg-brand-teal text-white'
                    : isDone
                    ? 'bg-brand-teal-soft text-brand-teal'
                    : 'bg-[#F0EDED] text-brand-muted'
                }`}
              >
                {isDone ? (
                  <span className="material-symbols-outlined text-[14px] font-bold">check</span>
                ) : (
                  s.num
                )}
              </div>
              <div className="min-w-0">
                <span className="text-[10px] uppercase font-heading font-bold tracking-wider text-brand-muted block truncate">
                  Step {s.num}
                </span>
                <span className="font-heading text-xs font-semibold text-brand-dark block truncate">
                  {s.label}
                </span>
              </div>
            </Link>
          )
        })}
      </div>
    </div>
  )
}
