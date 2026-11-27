import { useState, type FormEvent } from 'react';
import { Flag, X } from 'lucide-react';

interface ReportModalProps {
  studentName: string;
  onClose: () => void;
  onSubmit: (reason: string, alsoBlock: boolean) => Promise<void>;
}

const REPORT_REASONS = [
  'Fake or impersonated profile',
  'Harassment or unwanted messages',
  'Spam or promotional links',
  'Inappropriate profile content',
];

export function ReportModal({ studentName, onClose, onSubmit }: ReportModalProps) {
  const [selectedReason, setSelectedReason] = useState(REPORT_REASONS[0]);
  const [details, setDetails] = useState('');
  const [alsoBlock, setAlsoBlock] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    const combined = details.trim()
      ? `${selectedReason}: ${details.trim()}`
      : selectedReason;

    if (combined.length < 3) {
      setErrorMsg('Please select or enter a reason.');
      return;
    }

    setSubmitting(true);
    setErrorMsg('');
    try {
      await onSubmit(combined.slice(0, 500), alsoBlock);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Failed to submit report.');
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div
      className="fixed inset-0 z-50 bg-ink/40 backdrop-blur-xs flex items-end sm:items-center justify-center p-0 sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="report-modal-title"
    >
      <div className="w-full sm:max-w-md bg-surface border border-border-warm rounded-t-3xl sm:rounded-3xl p-6 space-y-5">
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-accent-soft text-accent flex items-center justify-center shrink-0">
              <Flag className="w-4 h-4" aria-hidden="true" />
            </div>
            <div>
              <h2 id="report-modal-title" className="text-lg font-bold text-ink">
                Report {studentName}
              </h2>
              <p className="text-xs text-ink-muted">
                Sent privately to the campus administrator
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close report dialog"
            className="min-w-[40px] min-h-[40px] rounded-xl text-ink-muted hover:text-ink hover:bg-surface-muted flex items-center justify-center"
          >
            <X className="w-4 h-4" aria-hidden="true" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="space-y-2">
            <p className="text-xs font-medium text-ink-muted">Select a reason</p>
            {REPORT_REASONS.map((reason) => (
              <label
                key={reason}
                className={`flex items-center gap-3 p-3 rounded-xl border cursor-pointer transition-colors ${
                  selectedReason === reason
                    ? 'border-teal bg-teal-soft/50'
                    : 'border-border-warm bg-canvas hover:border-teal/40'
                }`}
              >
                <input
                  type="radio"
                  name="report-reason"
                  value={reason}
                  checked={selectedReason === reason}
                  onChange={() => setSelectedReason(reason)}
                  className="accent-teal w-4 h-4"
                />
                <span className="text-sm text-ink">{reason}</span>
              </label>
            ))}
          </div>

          <div>
            <label htmlFor="report-details" className="block text-xs font-medium text-ink-muted mb-1.5">
              Optional details
            </label>
            <textarea
              id="report-details"
              rows={2}
              maxLength={350}
              value={details}
              onChange={(e) => setDetails(e.target.value)}
              placeholder="Share any context that helps our campus admin review this..."
              className="w-full px-3.5 py-2.5 rounded-xl bg-canvas border border-border-warm text-sm text-ink placeholder:text-ink-muted/60 focus:border-teal focus:outline-none"
            />
          </div>

          <label className="flex items-center gap-3 cursor-pointer">
            <input
              type="checkbox"
              checked={alsoBlock}
              onChange={(e) => setAlsoBlock(e.target.checked)}
              className="w-4 h-4 rounded accent-teal"
            />
            <span className="text-sm text-ink">
              Also block {studentName} so they can’t see or contact me
            </span>
          </label>

          {errorMsg && (
            <p className="text-sm text-accent bg-accent-soft rounded-xl px-3.5 py-2.5">
              {errorMsg}
            </p>
          )}

          <div className="flex items-center justify-end gap-2.5 pt-2">
            <button
              type="button"
              onClick={onClose}
              className="min-h-[44px] px-4 rounded-xl text-sm font-medium text-ink-muted hover:text-ink hover:bg-surface-muted transition-colors"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="min-h-[44px] px-5 rounded-xl bg-accent text-white text-sm font-medium hover:opacity-90 transition-opacity disabled:opacity-60"
            >
              {submitting ? 'Submitting...' : 'Submit report'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
