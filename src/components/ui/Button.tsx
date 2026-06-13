import { ReactNode } from 'react';
import { motion, type HTMLMotionProps } from 'framer-motion';

type ButtonProps = Omit<HTMLMotionProps<'button'>, 'ref'> & {
  children: ReactNode;
  variant?: 'primary' | 'secondary' | 'ghost' | 'danger';
  size?: 'sm' | 'md' | 'lg';
  loading?: boolean;
  variant3d?: boolean;
};

export default function Button({
  children,
  variant = 'primary',
  size = 'md',
  loading = false,
  className = '',
  disabled,
  variant3d = true,
  ...props
}: ButtonProps) {
  const baseStyles =
    'relative inline-flex items-center justify-center font-semibold rounded-xl transition-all duration-200 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-offset-background disabled:opacity-50 disabled:cursor-not-allowed select-none overflow-hidden';

  const variants = {
    primary: variant3d
      ? `
          bg-gradient-to-br from-blue-500 via-blue-600 to-blue-700
          text-white
          shadow-[0_1px_0_rgba(255,255,255,0.25)_inset,0_-2px_0_rgba(0,0,0,0.35)_inset,0_6px_20px_rgba(59,130,246,0.5),0_2px_4px_rgba(0,0,0,0.4)]
          hover:shadow-[0_1px_0_rgba(255,255,255,0.3)_inset,0_-2px_0_rgba(0,0,0,0.35)_inset,0_10px_28px_rgba(59,130,246,0.65),0_4px_8px_rgba(0,0,0,0.4)]
          hover:from-blue-400 hover:via-blue-500 hover:to-blue-600
          active:shadow-[0_1px_0_rgba(255,255,255,0.15)_inset,0_-1px_0_rgba(0,0,0,0.2)_inset,0_3px_10px_rgba(59,130,246,0.4)]
          focus:ring-blue-500/60
        `
      : 'gradient-primary text-white hover:opacity-90 focus:ring-primary/50 shadow-glow',

    secondary: variant3d
      ? `
          bg-gradient-to-br from-slate-700 via-slate-800 to-slate-900
          text-foreground
          border border-white/10
          shadow-[0_1px_0_rgba(255,255,255,0.12)_inset,0_-2px_0_rgba(0,0,0,0.4)_inset,0_4px_14px_rgba(0,0,0,0.35),0_1px_3px_rgba(0,0,0,0.5)]
          hover:shadow-[0_1px_0_rgba(255,255,255,0.15)_inset,0_-2px_0_rgba(0,0,0,0.4)_inset,0_8px_20px_rgba(59,130,246,0.2),0_2px_6px_rgba(0,0,0,0.4)]
          hover:from-slate-600 hover:via-slate-700 hover:to-slate-800
          active:shadow-[0_1px_0_rgba(255,255,255,0.08)_inset,0_-1px_0_rgba(0,0,0,0.3)_inset,0_2px_6px_rgba(0,0,0,0.3)]
          focus:ring-slate-500/50
        `
      : 'bg-muted text-foreground hover:bg-muted/80 border border-border focus:ring-muted',

    ghost: 'text-muted-foreground hover:text-foreground hover:bg-muted/50 focus:ring-muted/50 rounded-lg',

    danger: variant3d
      ? `
          bg-gradient-to-br from-red-500 via-red-600 to-red-700
          text-white
          shadow-[0_1px_0_rgba(255,255,255,0.2)_inset,0_-2px_0_rgba(0,0,0,0.35)_inset,0_6px_20px_rgba(239,68,68,0.45),0_2px_4px_rgba(0,0,0,0.4)]
          hover:shadow-[0_1px_0_rgba(255,255,255,0.25)_inset,0_-2px_0_rgba(0,0,0,0.35)_inset,0_10px_28px_rgba(239,68,68,0.6),0_4px_8px_rgba(0,0,0,0.4)]
          hover:from-red-400 hover:via-red-500 hover:to-red-600
          active:shadow-[0_1px_0_rgba(255,255,255,0.1)_inset,0_-1px_0_rgba(0,0,0,0.2)_inset,0_2px_8px_rgba(239,68,68,0.3)]
          focus:ring-red-500/60
        `
      : 'bg-error/10 text-error hover:bg-error/20 focus:ring-error/50',
  };

  const sizes = {
    sm: 'px-3.5 py-2 text-xs gap-1.5',
    md: 'px-5 py-2.5 text-sm gap-2',
    lg: 'px-7 py-3.5 text-base gap-2.5',
  };

  return (
    <motion.button
      whileHover={variant3d && !disabled ? { scale: 1.04, y: -3 } : disabled ? {} : { scale: 1.02 }}
      whileTap={variant3d && !disabled ? { scale: 0.97, y: 1 } : disabled ? {} : { scale: 0.98 }}
      transition={{ type: 'spring', stiffness: 400, damping: 22 }}
      className={`${baseStyles} ${variants[variant]} ${sizes[size]} ${className}`}
      disabled={disabled || loading}
      {...props}
    >
      {/* Top-edge highlight shimmer for gloss effect */}
      {variant3d && variant !== 'ghost' && (
        <span
          className="pointer-events-none absolute inset-x-0 top-0 h-px rounded-t-xl"
          style={{
            background: 'linear-gradient(90deg, transparent, rgba(255,255,255,0.4), transparent)',
          }}
        />
      )}

      {loading && (
        <svg
          className="animate-spin w-4 h-4 mr-1.5 flex-shrink-0"
          fill="none"
          viewBox="0 0 24 24"
        >
          <circle
            className="opacity-25"
            cx="12"
            cy="12"
            r="10"
            stroke="currentColor"
            strokeWidth="4"
          />
          <path
            className="opacity-75"
            fill="currentColor"
            d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"
          />
        </svg>
      )}
      {children}
    </motion.button>
  );
}
