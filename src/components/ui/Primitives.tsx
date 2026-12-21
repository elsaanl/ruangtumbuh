import React from 'react';
import { X, AlertTriangle, Loader2 } from 'lucide-react';
import { cn } from '../../lib/utils';
import { Button } from './Button';

export function Badge({
  children,
  className,
  style,
}: {
  children: React.ReactNode;
  className?: string;
  style?: React.CSSProperties;
}) {
  return (
    <span
      style={style}
      className={cn(
        'inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-medium whitespace-nowrap',
        className
      )}
    >
      {children}
    </span>
  );
}

export function ProgressBar({
  value,
  color = '#C77D63',
  trackColor = '#EFE9E1',
  height = 'md',
  className,
}: {
  value: number;
  color?: string;
  trackColor?: string;
  height?: 'sm' | 'md' | 'lg';
  className?: string;
}) {
  const clamped = Math.max(0, Math.min(100, Math.round(value)));
  return (
    <div
      className={cn(
        'w-full rounded-full overflow-hidden',
        height === 'sm' && 'h-1.5',
        height === 'md' && 'h-2.5',
        height === 'lg' && 'h-3.5',
        className
      )}
      style={{ backgroundColor: trackColor }}
      role="progressbar"
      aria-valuenow={clamped}
      aria-valuemin={0}
      aria-valuemax={100}
    >
      <div
        className="h-full rounded-full transition-all duration-300 ease-out"
        style={{ width: `${clamped}%`, backgroundColor: color }}
      />
    </div>
  );
}

export function EmptyState({
  icon,
  title,
  description,
  action,
  className,
}: {
  icon: React.ReactNode;
  title: string;
  description: string;
  action?: React.ReactNode;
  className?: string;
}) {
  return (
    <div
      className={cn(
        'flex flex-col items-center justify-center text-center py-10 px-4 rounded-2xl border border-dashed border-[#DFD6CA] bg-[#FAF7F2]/60',
        className
      )}
    >
      <div className="w-12 h-12 rounded-2xl bg-white border border-[#EAE3DA] flex items-center justify-center text-[#C77D63] mb-3 shadow-xs">
        {icon}
      </div>
      <h4 className="text-sm font-semibold text-[#403831]">{title}</h4>
      <p className="text-xs text-[#897F75] max-w-sm mt-1 leading-relaxed">{description}</p>
      {action && <div className="mt-4">{action}</div>}
    </div>
  );
}

export function LoadingState({ message = 'Memuat data...' }: { message?: string }) {
  return (
    <div className="flex flex-col items-center justify-center py-16 text-[#897F75] gap-3">
      <Loader2 className="w-6 h-6 animate-spin text-[#C77D63]" />
      <p className="text-sm">{message}</p>
    </div>
  );
}

export function Modal({
  open,
  onClose,
  title,
  subtitle,
  children,
  maxWidth = 'max-w-lg',
}: {
  open: boolean;
  onClose: () => void;
  title: string;
  subtitle?: string;
  children: React.ReactNode;
  maxWidth?: string;
}) {
  if (!open) return null;
  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#403831]/35 backdrop-blur-[2px] animate-fade-in"
      role="dialog"
      aria-modal="true"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        className={cn(
          'w-full bg-white rounded-2xl border border-[#EAE3DA] shadow-xl max-h-[90vh] flex flex-col overflow-hidden',
          maxWidth
        )}
      >
        <div className="flex items-start justify-between gap-4 px-5 py-4 border-b border-[#EAE3DA]">
          <div>
            <h3 className="text-base font-semibold text-[#403831]">{title}</h3>
            {subtitle && <p className="text-xs text-[#897F75] mt-0.5">{subtitle}</p>}
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg text-[#897F75] hover:text-[#403831] hover:bg-[#FAF7F2] cursor-pointer"
            aria-label="Tutup dialog"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
        <div className="p-5 overflow-y-auto flex-1">{children}</div>
      </div>
    </div>
  );
}

export function ConfirmDialog({
  open,
  title,
  message,
  confirmLabel = 'Hapus',
  cancelLabel = 'Batal',
  loading = false,
  onConfirm,
  onCancel,
}: {
  open: boolean;
  title: string;
  message: string;
  confirmLabel?: string;
  cancelLabel?: string;
  loading?: boolean;
  onConfirm: () => void;
  onCancel: () => void;
}) {
  return (
    <Modal open={open} onClose={onCancel} title={title} maxWidth="max-w-md">
      <div className="flex items-start gap-3">
        <div className="w-10 h-10 rounded-xl bg-[#F9EAE7] text-[#B85C4F] flex items-center justify-center shrink-0">
          <AlertTriangle className="w-5 h-5" />
        </div>
        <p className="text-sm text-[#403831] leading-relaxed">{message}</p>
      </div>
      <div className="flex items-center justify-end gap-2 mt-6">
        <Button variant="outline" onClick={onCancel} disabled={loading}>
          {cancelLabel}
        </Button>
        <Button variant="danger" onClick={onConfirm} loading={loading}>
          {confirmLabel}
        </Button>
      </div>
    </Modal>
  );
}
