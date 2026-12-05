import React, { useRef, useState } from 'react';
import {
  Archive,
  CheckCircle2,
  Download,
  Globe,
  Lock,
  Moon,
  RotateCcw,
  ShieldCheck,
  Smartphone,
  Sun,
  Trash2,
  Upload,
} from 'lucide-react';
import { CURRENCY_LIST, DEFAULT_FX_RATES } from '../data/categories';
import { usePWAInstall } from '../hooks/usePWAInstall';
import type { AppDataState, CurrencyCode, LocalBackupSnapshot } from '../types/finance';
import { decryptBackupData, encryptBackupData } from '../utils/cryptoBackup';
import { transactionsToCsv } from '../utils/finance';

interface BackupSettingsPageProps {
  state: AppDataState;
  snapshots: LocalBackupSnapshot[];
  onChangePrimaryCurrency: (currency: CurrencyCode) => void;
  onUpdateFxRate: (currency: CurrencyCode, rateToEur: number) => void;
  onResetFxRates: () => void;
  onToggleTheme: (theme: 'light' | 'dark') => void;
  onRestoreState: (restored: AppDataState) => void;
  onCreateSnapshot: (label: string) => void;
  onDeleteSnapshot: (id: string) => void;
  onResetSampleData: () => void;
}

export const BackupSettingsPage: React.FC<BackupSettingsPageProps> = ({
  state,
  snapshots,
  onChangePrimaryCurrency,
  onUpdateFxRate,
  onResetFxRates,
  onToggleTheme,
  onRestoreState,
  onCreateSnapshot,
  onDeleteSnapshot,
  onResetSampleData,
}) => {
  const [exportPassword, setExportPassword] = useState('');
  const [importPassword, setImportPassword] = useState('');
  const [snapshotLabel, setSnapshotLabel] = useState('');
  const [statusMessage, setStatusMessage] = useState<{
    type: 'success' | 'error';
    text: string;
  } | null>(null);
  const [showIOSGuide, setShowIOSGuide] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();

  const triggerDownload = (content: string, filename: string, mime: string) => {
    const blob = new Blob([content], { type: mime });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleEncryptedExport = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const encrypted = await encryptBackupData(state, exportPassword);
      const stamp = new Date().toISOString().slice(0, 10);
      triggerDownload(encrypted, `pocketmint-backup-${stamp}.pmbackup`, 'application/json');
      setStatusMessage({
        type: 'success',
        text: 'Encrypted AES-256-GCM backup downloaded.',
      });
      setExportPassword('');
    } catch (err) {
      setStatusMessage({
        type: 'error',
        text: err instanceof Error ? err.message : 'Encryption failed.',
      });
    }
  };

  const handlePlainJsonExport = () => {
    const stamp = new Date().toISOString().slice(0, 10);
    triggerDownload(JSON.stringify(state, null, 2), `pocketmint-${stamp}.json`, 'application/json');
    setStatusMessage({ type: 'success', text: 'JSON snapshot downloaded.' });
  };

  const handleCsvExport = () => {
    const csv = transactionsToCsv(state.transactions, state.primaryCurrency, state.fxRatesToEur);
    const stamp = new Date().toISOString().slice(0, 10);
    triggerDownload(csv, `pocketmint-ledger-${stamp}.csv`, 'text/csv;charset=utf-8;');
    setStatusMessage({ type: 'success', text: 'CSV ledger downloaded.' });
  };

  const handleImportFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const text = await file.text();
      const restored = await decryptBackupData(text, importPassword);
      onRestoreState(restored);
      setStatusMessage({
        type: 'success',
        text: `Restored ${restored.transactions.length} transactions from backup.`,
      });
      setImportPassword('');
    } catch (err) {
      setStatusMessage({
        type: 'error',
        text: err instanceof Error ? err.message : 'Could not restore backup file.',
      });
    } finally {
      if (fileInputRef.current) fileInputRef.current.value = '';
    }
  };

  const handleSaveSnapshot = (e: React.FormEvent) => {
    e.preventDefault();
    const label = snapshotLabel.trim() || `Manual Backup · ${new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}`;
    onCreateSnapshot(label);
    setSnapshotLabel('');
    setStatusMessage({ type: 'success', text: `Saved local snapshot "${label}".` });
  };

  return (
    <div className="space-y-6">
      {statusMessage && (
        <div
          role="status"
          className={`rounded-2xl px-4 py-3 text-sm font-medium flex items-center gap-2 ${
            statusMessage.type === 'success'
              ? 'bg-emerald-50 dark:bg-emerald-950/60 text-emerald-800 dark:text-emerald-300'
              : 'bg-rose-50 dark:bg-rose-950/60 text-rose-700 dark:text-rose-300'
          }`}
        >
          <CheckCircle2 size={17} />
          <span>{statusMessage.text}</span>
        </div>
      )}

      {/* Multi-Currency & Theme / iOS Install */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <section
          aria-label="Multi-Currency Settings"
          className="lg:col-span-7 bento-shadow rounded-3xl bg-white dark:bg-[#141926] border-2 border-[#141824] dark:border-slate-300/30 p-6 space-y-5"
        >
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <Globe size={18} className="text-teal-600 dark:text-teal-400" />
              <h2 className="text-base font-bold text-slate-900 dark:text-white">
                Multi-Currency Wallet
              </h2>
            </div>
            <button
              type="button"
              onClick={onResetFxRates}
              className="text-xs font-semibold text-slate-500 hover:text-slate-800 dark:text-slate-400 dark:hover:text-slate-200 inline-flex items-center gap-1"
            >
              <RotateCcw size={13} />
              Reset FX Rates
            </button>
          </div>

          <div>
            <span className="block text-xs font-medium text-slate-500 dark:text-slate-400 mb-2">
              Primary Display Currency
            </span>
            <div className="grid grid-cols-3 sm:grid-cols-6 gap-2">
              {CURRENCY_LIST.map((cur) => {
                const active = state.primaryCurrency === cur.code;
                return (
                  <button
                    key={cur.code}
                    type="button"
                    onClick={() => onChangePrimaryCurrency(cur.code)}
                    aria-pressed={active}
                    className={`min-h-[46px] rounded-xl border text-xs font-semibold flex flex-col items-center justify-center transition-colors ${
                      active
                        ? 'bg-teal-600 border-teal-600 text-white shadow-sm'
                        : 'border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800'
                    }`}
                  >
                    <span className="font-mono-num">{cur.code}</span>
                    <span className="text-[10px] opacity-80">{cur.symbol}</span>
                  </button>
                );
              })}
            </div>
          </div>

          <div className="pt-2 border-t border-slate-100 dark:border-slate-800">
            <p className="text-xs font-medium text-slate-500 dark:text-slate-400 mb-3">
              Exchange Rates (1 EUR =)
            </p>
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
              {CURRENCY_LIST.filter((c) => c.code !== 'EUR').map((cur) => (
                <div key={cur.code} className="flex items-center justify-between gap-2">
                  <label
                    htmlFor={`fx-${cur.code}`}
                    className="text-xs font-semibold text-slate-700 dark:text-slate-300 font-mono-num"
                  >
                    {cur.code}
                  </label>
                  <input
                    id={`fx-${cur.code}`}
                    type="number"
                    step="0.01"
                    min="0.01"
                    value={state.fxRatesToEur[cur.code] ?? DEFAULT_FX_RATES[cur.code]}
                    onChange={(e) => {
                      const val = Number(e.target.value);
                      if (val > 0) onUpdateFxRate(cur.code, val);
                    }}
                    className="w-24 min-h-[38px] px-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-right text-xs font-mono-num text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-teal-500"
                  />
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* Appearance & iPhone / PWA App Install */}
        <section
          aria-label="Appearance and iOS App Install"
          className="lg:col-span-5 bento-shadow rounded-3xl bg-white dark:bg-[#141926] border-2 border-[#141824] dark:border-slate-300/30 p-6 flex flex-col justify-between space-y-5"
        >
          <div className="space-y-4">
            <h2 className="text-base font-bold text-slate-900 dark:text-white">
              App Appearance &amp; iPhone Install
            </h2>

            <div className="grid grid-cols-2 gap-2 p-1 rounded-2xl bg-slate-100 dark:bg-slate-800/80">
              <button
                type="button"
                onClick={() => onToggleTheme('light')}
                className={`min-h-[44px] rounded-xl text-xs font-semibold inline-flex items-center justify-center gap-1.5 transition-colors ${
                  state.theme === 'light'
                    ? 'bg-white text-slate-900 shadow-sm'
                    : 'text-slate-500 hover:text-slate-800 dark:text-slate-400'
                }`}
              >
                <Sun size={15} />
                Light Mode
              </button>
              <button
                type="button"
                onClick={() => onToggleTheme('dark')}
                className={`min-h-[44px] rounded-xl text-xs font-semibold inline-flex items-center justify-center gap-1.5 transition-colors ${
                  state.theme === 'dark'
                    ? 'bg-slate-900 text-white shadow-sm'
                    : 'text-slate-500 hover:text-slate-900 dark:text-slate-400'
                }`}
              >
                <Moon size={15} />
                Dark Mode
              </button>
            </div>

            <div className="rounded-2xl bg-slate-50 dark:bg-slate-800/60 p-4 space-y-2.5">
              <div className="flex items-center gap-2">
                <Smartphone size={17} className="text-teal-600 dark:text-teal-400" />
                <p className="text-xs font-bold text-slate-900 dark:text-white">
                  Install as iOS / Mobile App
                </p>
              </div>
              <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
                Add PocketMint to your iPhone Home Screen for full-screen standalone mode and offline access.
              </p>

              {!isInstalled && isInstallable && (
                <button
                  type="button"
                  onClick={install}
                  className="w-full min-h-[42px] rounded-xl bg-teal-600 hover:bg-teal-700 text-white text-xs font-semibold transition-colors"
                >
                  Install PocketMint App
                </button>
              )}

              {!isInstalled && !isInstallable && (
                <button
                  type="button"
                  onClick={() => setShowIOSGuide((v) => !v)}
                  className="w-full min-h-[42px] rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-semibold text-slate-800 dark:text-slate-100 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
                >
                  {isIOS ? 'Install on iPhone (Safari Guide)' : 'View iOS Home Screen Steps'}
                </button>
              )}

              {showIOSGuide && (
                <ol className="text-xs text-slate-600 dark:text-slate-300 space-y-1 pt-1 list-decimal list-inside">
                  <li>Open PocketMint in Safari on your iPhone or iPad.</li>
                  <li>Tap the <strong>Share</strong> icon in Safari’s bottom bar.</li>
                  <li>Tap <strong>Add to Home Screen</strong> to launch like a native iOS app.</li>
                </ol>
              )}
            </div>
          </div>

          <button
            type="button"
            onClick={onResetSampleData}
            className="min-h-[42px] px-4 rounded-xl border border-rose-200 dark:border-rose-900/70 text-rose-700 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/40 text-xs font-semibold transition-colors"
          >
            Reset to Sample Demo Data
          </button>
        </section>
      </div>

      {/* Secure Encrypted Backups & Restore */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <section
          aria-label="Encrypted Backup Export and Restore"
          className="lg:col-span-6 bento-shadow rounded-3xl bg-white dark:bg-[#141926] border-2 border-[#141824] dark:border-slate-300/30 p-6 space-y-5"
        >
          <div className="flex items-center gap-2">
            <ShieldCheck size={18} className="text-teal-600 dark:text-teal-400" />
            <h2 className="text-base font-bold text-slate-900 dark:text-white">
              Encrypted Cloud-Ready Backups
            </h2>
          </div>

          <form onSubmit={handleEncryptedExport} className="space-y-3">
            <label
              htmlFor="backup-export-passphrase"
              className="block text-xs font-semibold text-slate-700 dark:text-slate-200"
            >
              Export password-encrypted backup (AES-256-GCM)
            </label>
            <div className="flex flex-col sm:flex-row gap-2">
              <input
                id="backup-export-passphrase"
                type="password"
                placeholder="Passphrase (min 4 chars)"
                value={exportPassword}
                onChange={(e) => setExportPassword(e.target.value)}
                className="flex-1 min-h-[44px] px-3.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-sm text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-teal-500"
              />
              <button
                type="submit"
                className="min-h-[44px] px-4 rounded-xl bg-teal-600 hover:bg-teal-700 text-white text-xs font-semibold inline-flex items-center justify-center gap-1.5 whitespace-nowrap transition-colors"
              >
                <Lock size={14} />
                Export Encrypted
              </button>
            </div>
          </form>

          <div className="pt-3 border-t border-slate-100 dark:border-slate-800 space-y-3">
            <p className="text-xs font-semibold text-slate-700 dark:text-slate-200">
              Restore from backup file (.pmbackup or .json)
            </p>
            <div className="flex flex-col sm:flex-row gap-2">
              <input
                type="password"
                aria-label="Passphrase to decrypt backup"
                placeholder="Decryption passphrase (if encrypted)"
                value={importPassword}
                onChange={(e) => setImportPassword(e.target.value)}
                className="flex-1 min-h-[44px] px-3.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-sm text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-teal-500"
              />
              <input
                ref={fileInputRef}
                type="file"
                accept=".pmbackup,.json,application/json"
                onChange={handleImportFile}
                className="hidden"
                id="restore-backup-input"
              />
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="min-h-[44px] px-4 rounded-xl border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800 text-xs font-semibold text-slate-800 dark:text-slate-100 inline-flex items-center justify-center gap-1.5 whitespace-nowrap transition-colors"
              >
                <Upload size={14} />
                Choose File &amp; Restore
              </button>
            </div>
          </div>

          <div className="pt-3 border-t border-slate-100 dark:border-slate-800 flex flex-wrap gap-2">
            <button
              type="button"
              onClick={handlePlainJsonExport}
              className="min-h-[40px] px-3.5 rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-xs font-semibold text-slate-700 dark:text-slate-200 inline-flex items-center gap-1.5 transition-colors"
            >
              <Download size={14} />
              Download JSON
            </button>
            <button
              type="button"
              onClick={handleCsvExport}
              className="min-h-[40px] px-3.5 rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-xs font-semibold text-slate-700 dark:text-slate-200 inline-flex items-center gap-1.5 transition-colors"
            >
              <Download size={14} />
              Download CSV
            </button>
          </div>
        </section>

        {/* Local Vault Snapshots */}
        <section
          aria-label="Local Backup Snapshots"
          className="lg:col-span-6 bento-shadow rounded-3xl bg-white dark:bg-[#141926] border-2 border-[#141824] dark:border-slate-300/30 p-6 space-y-4"
        >
          <div className="flex items-center gap-2">
            <Archive size={18} className="text-teal-600 dark:text-teal-400" />
            <h2 className="text-base font-bold text-slate-900 dark:text-white">
              On-Device Snapshots
            </h2>
          </div>

          <form onSubmit={handleSaveSnapshot} className="flex gap-2">
            <input
              type="text"
              aria-label="Snapshot label"
              placeholder="Label (e.g. Before December edits)"
              value={snapshotLabel}
              onChange={(e) => setSnapshotLabel(e.target.value)}
              className="flex-1 min-h-[44px] px-3.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-sm text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-teal-500"
            />
            <button
              type="submit"
              className="min-h-[44px] px-4 rounded-xl bg-slate-900 dark:bg-teal-600 hover:bg-slate-800 dark:hover:bg-teal-700 text-white text-xs font-semibold whitespace-nowrap transition-colors"
            >
              Save Snapshot
            </button>
          </form>

          {snapshots.length === 0 ? (
            <p className="py-6 text-xs text-slate-500 dark:text-slate-400 text-center">
              No local snapshots saved yet. Create one before major edits.
            </p>
          ) : (
            <ul className="divide-y divide-slate-100 dark:divide-slate-800">
              {snapshots.map((snap) => (
                <li
                  key={snap.id}
                  className="py-3 flex items-center justify-between gap-3"
                >
                  <div className="min-w-0">
                    <p className="text-sm font-semibold text-slate-900 dark:text-white truncate">
                      {snap.label}
                    </p>
                    <p className="text-xs text-slate-500 dark:text-slate-400">
                      {new Date(snap.createdAt).toLocaleString()} · {snap.transactionCount} entries
                    </p>
                  </div>
                  <div className="flex items-center gap-1.5 shrink-0">
                    <button
                      type="button"
                      onClick={() => {
                        onRestoreState(snap.payload);
                        setStatusMessage({
                          type: 'success',
                          text: `Restored snapshot "${snap.label}".`,
                        });
                      }}
                      className="min-h-[38px] px-3 rounded-xl bg-teal-50 dark:bg-teal-950/60 text-teal-700 dark:text-teal-300 text-xs font-semibold hover:bg-teal-100 dark:hover:bg-teal-900/60 transition-colors"
                    >
                      Restore
                    </button>
                    <button
                      type="button"
                      onClick={() => onDeleteSnapshot(snap.id)}
                      aria-label={`Delete snapshot ${snap.label}`}
                      className="min-h-[38px] min-w-[38px] flex items-center justify-center rounded-xl text-slate-400 hover:text-rose-600 transition-colors"
                    >
                      <Trash2 size={15} />
                    </button>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>
    </div>
  );
};
