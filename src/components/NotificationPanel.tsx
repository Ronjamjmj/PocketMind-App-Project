import React, { useEffect } from 'react';
import { AlertTriangle, Bell, Check, ShieldAlert, X } from 'lucide-react';
import type { BudgetNotificationItem } from '../types/finance';

interface NotificationPanelProps {
  isOpen: boolean;
  notifications: BudgetNotificationItem[];
  onClose: () => void;
  onMarkRead: (notif: BudgetNotificationItem) => void;
  onMarkAllRead: () => void;
  onOpenBudgets: () => void;
}

export const NotificationPanel: React.FC<NotificationPanelProps> = ({
  isOpen,
  notifications,
  onClose,
  onMarkRead,
  onMarkAllRead,
  onOpenBudgets,
}) => {
  useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const unreadCount = notifications.filter((n) => !n.isRead).length;

  return (
    <div
      className="fixed inset-0 z-50 flex justify-end bg-slate-950/45 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-labelledby="notif-panel-title"
    >
      <div className="w-full max-w-md bg-[#FFF8E7] dark:bg-[#141926] h-full shadow-2xl border-l-2 border-[#141824] dark:border-slate-700 flex flex-col">
        <div className="px-6 py-4 bg-white dark:bg-[#141926] border-b-2 border-[#141824] dark:border-slate-800 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-2xl bg-[#00C853] text-[#141824] border-2 border-[#141824] neo-shadow-sm flex items-center justify-center shrink-0">
              <Bell size={17} strokeWidth={2.5} />
            </div>
            <h2
              id="notif-panel-title"
              className="text-base font-extrabold text-[#141824] dark:text-white"
            >
              Budget Notifications ({unreadCount})
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close notifications panel"
            className="bento-press min-h-[44px] min-w-[44px] flex items-center justify-center rounded-2xl border-2 border-[#141824] bg-white dark:bg-slate-800 text-[#141824] dark:text-slate-100 hover:bg-[#FEF08A] transition-colors neo-shadow-sm"
          >
            <X size={18} />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto px-6 py-4 space-y-3">
          {notifications.length === 0 ? (
            <div className="py-12 text-center">
              <p className="text-sm font-extrabold text-[#141824] dark:text-slate-200">
                No threshold alerts triggered yet
              </p>
              <p className="mt-1 text-xs text-slate-600 dark:text-slate-400">
                You will be notified automatically whenever any category reaches 80% or 100% of its monthly budget.
              </p>
            </div>
          ) : (
            notifications.map((n) => {
              const isCritical = n.severity === 'critical';
              return (
                <div
                  key={n.id}
                  className={`rounded-2xl p-4 border-2 border-[#141824] transition-all ${
                    n.isRead
                      ? 'bg-white/75 dark:bg-slate-900/40 opacity-75'
                      : isCritical
                        ? 'bg-[#FECDD3] dark:bg-rose-950/60 neo-shadow-sm'
                        : 'bg-[#FEF08A] dark:bg-amber-950/60 neo-shadow-sm'
                  }`}
                >
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex items-start gap-2.5">
                      <div
                        className={`mt-0.5 shrink-0 ${
                          isCritical
                            ? 'text-[#E11D48] dark:text-rose-400'
                            : 'text-[#B45309] dark:text-amber-400'
                        }`}
                      >
                        {isCritical ? <ShieldAlert size={18} /> : <AlertTriangle size={18} />}
                      </div>
                      <div>
                        <p className="text-xs font-extrabold text-[#141824] dark:text-white">
                          {n.title}
                        </p>
                        <p className="mt-1 text-xs font-medium text-[#141824]/85 dark:text-slate-300 leading-relaxed">
                          {n.message}
                        </p>
                        <div className="mt-2 flex items-center gap-1.5 flex-wrap">
                          <span
                            className={`sticker-badge px-2 py-0.5 rounded-full text-[10px] font-mono-num font-extrabold ${
                              isCritical
                                ? 'bg-[#FF3B5C] text-white'
                                : 'bg-[#FF6B00] text-white'
                            }`}
                          >
                            {n.thresholdPct}% threshold
                          </span>
                          <span className="sticker-badge px-2 py-0.5 rounded-full bg-white dark:bg-slate-800 text-[10px] font-mono-num font-extrabold text-[#141824] dark:text-slate-200">
                            {n.monthKey}
                          </span>
                        </div>
                      </div>
                    </div>

                    {!n.isRead && (
                      <button
                        type="button"
                        onClick={() => onMarkRead(n)}
                        aria-label={`Mark ${n.title} as read`}
                        className="bento-press min-h-[36px] min-w-[36px] flex items-center justify-center rounded-xl bg-white dark:bg-slate-800 border-2 border-[#141824] text-[#141824] dark:text-slate-200 hover:bg-[#A7F3D0] transition-colors shrink-0 neo-shadow-sm"
                      >
                        <Check size={15} />
                      </button>
                    )}
                  </div>
                </div>
              );
            })
          )}
        </div>

        <div className="px-6 py-4 bg-white dark:bg-[#141926] border-t-2 border-[#141824] dark:border-slate-800 flex items-center gap-3">
          {unreadCount > 0 && (
            <button
              type="button"
              onClick={onMarkAllRead}
              className="bento-press flex-1 min-h-[44px] px-4 rounded-2xl border-2 border-[#141824] bg-white dark:bg-slate-800 text-xs font-extrabold text-[#141824] dark:text-slate-200 hover:bg-[#FFF8E7] transition-colors neo-shadow-sm"
            >
              Mark All Read
            </button>
          )}
          <button
            type="button"
            onClick={() => {
              onClose();
              onOpenBudgets();
            }}
            className="bento-press flex-1 min-h-[44px] px-4 rounded-2xl bg-[#FDE047] hover:bg-[#FACC15] border-2 border-[#141824] text-[#141824] text-xs font-extrabold neo-shadow-sm transition-all"
          >
            Manage Budgets
          </button>
        </div>
      </div>
    </div>
  );
};
