import { useEffect, useState } from 'react';
import { report, type ReportTarget } from '@/services/social';
import { Button, Modal, Select, Textarea } from '@/components/ui';
import { NavIcon } from '@/components/illustrations';

export type ReportTargetWithLabel = ReportTarget & { label: string };

/** Report anything. The server derives who is being reported from the content itself. */
export function ReportDialog({ target, onClose, onBlock }: { target: ReportTargetWithLabel | null; onClose: () => void; onBlock?: () => void }) {
  const [reason, setReason] = useState('harassment');
  const [details, setDetails] = useState('');
  const [state, setState] = useState<'idle' | 'busy' | 'sent' | 'error'>('idle');
  const [msg, setMsg] = useState('');
  useEffect(() => {
    if (target) {
      setState('idle');
      setDetails('');
      setReason('harassment');
    }
  }, [target]);
  return (
    <Modal open={!!target} onClose={onClose} title={`Report ${target?.label ?? ''}`}>
      {state === 'sent' ? (
        <div className="flex flex-col items-center gap-3 rounded-[1.4rem] bg-mint/60 p-5 text-center">
          <NavIcon name="companion" size={48} />
          <p className="font-bold">Thank you. A moderator will take a look.</p>
          {onBlock && (
            <Button
              variant="secondary"
              size="sm"
              onClick={() => {
                onBlock();
                onClose();
              }}
            >
              Also block them
            </Button>
          )}
        </div>
      ) : (
        <form
          className="flex flex-col gap-3"
          onSubmit={async (e) => {
            e.preventDefault();
            if (!target) return;
            setState('busy');
            try {
              await report(target, reason, details);
              setState('sent');
            } catch (er) {
              setMsg((er as Error).message);
              setState('error');
            }
          }}
        >
          <label className="flex flex-col gap-1.5 text-sm font-bold">
            Reason
            <Select value={reason} onChange={(e) => setReason(e.target.value)}>
              <option value="harassment">Bullying or harassment</option>
              <option value="inappropriate">Inappropriate content</option>
              <option value="personal_info">Sharing personal information</option>
              <option value="spam">Spam</option>
              <option value="underage_safety">Safety concern involving a minor</option>
              <option value="other">Something else</option>
            </Select>
          </label>
          <label className="flex flex-col gap-1.5 text-sm font-bold">
            Details (optional)
            <Textarea value={details} onChange={(e) => setDetails(e.target.value)} maxLength={1000} />
          </label>
          {state === 'error' && <p className="rounded-xl bg-danger/10 px-3 py-2 text-sm font-bold text-danger">{msg}</p>}
          <Button type="submit" disabled={state === 'busy'}>
            Send report
          </Button>
        </form>
      )}
    </Modal>
  );
}
