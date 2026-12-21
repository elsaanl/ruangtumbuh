import React from 'react';
import { cn } from '../../lib/utils';

interface InputProps extends React.InputHTMLAttributes<HTMLInputElement> {
  label?: string;
  hint?: string;
  error?: string;
}

export const Input = React.forwardRef<HTMLInputElement, InputProps>(
  ({ label, hint, error, className, id, ...props }, ref) => {
    const inputId = id || props.name;
    return (
      <div className="space-y-1.5">
        {label && (
          <label htmlFor={inputId} className="block text-xs font-medium text-[#403831]">
            {label}
          </label>
        )}
        <input
          ref={ref}
          id={inputId}
          className={cn(
            'w-full px-3.5 py-2.5 rounded-xl border border-[#EAE3DA] bg-[#FAF7F2]/60 text-sm text-[#403831] placeholder:text-[#A99F95] transition-colors focus:outline-none focus:bg-white focus:border-[#C77D63] focus:ring-2 focus:ring-[#C77D63]/15 disabled:opacity-60',
            error && 'border-[#B85C4F] focus:border-[#B85C4F] focus:ring-[#B85C4F]/15',
            className
          )}
          {...props}
        />
        {error ? (
          <p className="text-xs text-[#B85C4F]">{error}</p>
        ) : hint ? (
          <p className="text-xs text-[#897F75]">{hint}</p>
        ) : null}
      </div>
    );
  }
);
Input.displayName = 'Input';

interface TextareaProps extends React.TextareaHTMLAttributes<HTMLTextAreaElement> {
  label?: string;
  hint?: string;
  error?: string;
}

export const Textarea = React.forwardRef<HTMLTextAreaElement, TextareaProps>(
  ({ label, hint, error, className, id, rows = 2, ...props }, ref) => {
    const inputId = id || props.name;
    return (
      <div className="space-y-1.5">
        {label && (
          <label htmlFor={inputId} className="block text-xs font-medium text-[#403831]">
            {label}
          </label>
        )}
        <textarea
          ref={ref}
          id={inputId}
          rows={rows}
          className={cn(
            'w-full px-3.5 py-2.5 rounded-xl border border-[#EAE3DA] bg-[#FAF7F2]/60 text-sm text-[#403831] placeholder:text-[#A99F95] transition-colors resize-y focus:outline-none focus:bg-white focus:border-[#C77D63] focus:ring-2 focus:ring-[#C77D63]/15 disabled:opacity-60',
            error && 'border-[#B85C4F] focus:border-[#B85C4F] focus:ring-[#B85C4F]/15',
            className
          )}
          {...props}
        />
        {error ? (
          <p className="text-xs text-[#B85C4F]">{error}</p>
        ) : hint ? (
          <p className="text-xs text-[#897F75]">{hint}</p>
        ) : null}
      </div>
    );
  }
);
Textarea.displayName = 'Textarea';

interface SelectProps extends React.SelectHTMLAttributes<HTMLSelectElement> {
  label?: string;
  error?: string;
}

export const Select = React.forwardRef<HTMLSelectElement, SelectProps>(
  ({ label, error, className, id, children, ...props }, ref) => {
    const inputId = id || props.name;
    return (
      <div className="space-y-1.5">
        {label && (
          <label htmlFor={inputId} className="block text-xs font-medium text-[#403831]">
            {label}
          </label>
        )}
        <select
          ref={ref}
          id={inputId}
          className={cn(
            'w-full px-3.5 py-2.5 rounded-xl border border-[#EAE3DA] bg-[#FAF7F2]/60 text-sm text-[#403831] transition-colors focus:outline-none focus:bg-white focus:border-[#C77D63] focus:ring-2 focus:ring-[#C77D63]/15 disabled:opacity-60',
            error && 'border-[#B85C4F]',
            className
          )}
          {...props}
        >
          {children}
        </select>
        {error && <p className="text-xs text-[#B85C4F]">{error}</p>}
      </div>
    );
  }
);
Select.displayName = 'Select';
