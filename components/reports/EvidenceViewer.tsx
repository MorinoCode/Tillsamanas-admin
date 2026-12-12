'use client';

import { useState } from 'react';
import { Eye, Loader2 } from 'lucide-react';
import { adminClientRequest, actionErrorMessage } from '@/lib/client-api';

interface EvidenceResponse {
  data?: {
    reportId: string;
    evidence: unknown;
    snapshotAt: string | null;
  };
}

export function EvidenceViewer({ reportId }: { reportId: string }) {
  const [open, setOpen] = useState(false);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState('');
  const [evidence, setEvidence] = useState<unknown>(null);
  const [snapshotAt, setSnapshotAt] = useState<string | null>(null);

  const load = async () => {
    if (pending) return;
    setPending(true);
    setError('');
    try {
      const result = await adminClientRequest<EvidenceResponse>(`reports/${reportId}/evidence`);
      setEvidence(result.data?.evidence ?? null);
      setSnapshotAt(result.data?.snapshotAt ?? null);
      setOpen(true);
    } catch (caught) {
      setError(actionErrorMessage(caught));
    } finally {
      setPending(false);
    }
  };

  return (
    <div>
      <div className="flex flex-wrap items-center gap-3">
        <button type="button" className="admin-btn-secondary" onClick={() => void load()} disabled={pending}>
          {pending ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" /> : <Eye className="h-4 w-4" aria-hidden="true" />}
          {pending ? 'Loading…' : 'View evidence'}
        </button>
        <p className="text-xs text-muted">Each view writes an EVIDENCE_VIEWED audit row.</p>
      </div>
      {error ? (
        <p role="alert" className="mt-2 text-sm text-danger">
          {error}
        </p>
      ) : null}
      {open ? (
        <div className="mt-4">
          {snapshotAt ? <p className="mb-2 text-xs text-muted">Snapshot: {snapshotAt}</p> : null}
          <pre className="admin-scroll max-h-80 overflow-auto rounded-lg border border-line bg-ink p-4 text-xs leading-6 text-paper/85">
            {JSON.stringify(evidence, null, 2)}
          </pre>
          <button type="button" className="admin-link mt-2 text-xs" onClick={() => setOpen(false)}>
            Hide evidence
          </button>
        </div>
      ) : null}
    </div>
  );
}
