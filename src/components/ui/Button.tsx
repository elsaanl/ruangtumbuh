import React from 'react';
import { Loader2 } from 'lucide-react';
import { cn } from '../../lib/utils';

type ButtonVariant = 'primary' | 'secondary' | 'ghost' | 'danger' | 'outline';
type ButtonSize = 'sm' | 'md' | 'lg';

interface ButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: ButtonVariant;
  size?: ButtonSize;
  loading?: boolean;
  icon?: React.ReactNode;
}

export function Button({
  variant = 'primary',
  size = 'md',
  loading = false,
  icon,
  children,
  className,
  disabled,
  type = 'button',
  ...props
}: ButtonProps) {
  return (
    <button
      type={type}
      disabled={disabled || loading}
      className={cn(
        'inline-flex items-center justify-center gap-2 font-medium rounded-xl transition-all duration-150 cursor-pointer focus:outline-none focus:ring-2 focus:ring-[#C77D63]/35 disabled:opacity-55 disabled:cursor-not-allowed active:scale-[0.99]',
        size === 'sm' && 'px-3 py-1.5 text-xs',
        size === 'md' && 'px-4 py-2.5 text-sm',
        size === 'lg' && 'px-5 py-3 text-sm sm:text-base',
        variant === 'primary' && 'bg-[#C77D63] text-white hover:bg-[#B56B52] shadow-sm',
        variant === 'secondary' && 'bg-[#EEF1E8] text-[#4C5939] hover:bg-[#E1E7D8] border border-[#A3B18A]/30',
        variant === 'outline' && 'bg-white text-[#403831] border border-[#EAE3DA] hover:bg-[#FAF7F2] hover:border-[#D7CCC0]',
        variant === 'ghost' && 'bg-transparent text-[#897F75] hover:text-[#403831] hover:bg-[#F2ECE4]/70',
        variant === 'danger' && 'bg-[#F9EAE7] text-[#B85C4F] hover:bg-[#F3DBD6] border border-[#B85C4F]/20',
        className
      )}
      {...props}
    >
      {loading ? <Loader2 className="w-4 h-4 animate-spin shrink-0" /> : icon ? <span className="shrink-0">{icon}</span> : null}
      {children}
    </button>
  );
}
