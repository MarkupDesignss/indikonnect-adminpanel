
import { useEffect, useState } from 'react';
import {
  getKycList,
  reviewError,
  type Queue,
} from '../../services/kycService';

import { KycMasterList } from './components/KycMasterList';
import { KycDetailPane } from './components/KycDetailPane';
import { RegisteredApprovalPane } from './components/RegisteredApprovalPane';
import { Button } from '@/shared/ui/Button';

export default function KycVerification() {
  const [queue, setQueue] = useState<Queue | null>(null);
  const [page, setPage] = useState(1);

  const [view, setView] = useState<
    'review' | 'reconciliation'
  >('review');

  const [selectedId, setSelectedId] = useState<number | null>(null);
  const [error, setError] = useState('');
  const [attempt, setAttempt] = useState(0);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    const controller = new AbortController();

    setQueue(null);
    setSelectedId(null);
    setError('');

    getKycList(page, controller.signal, view)
      .then((q) => {
        if (!controller.signal.aborted) {
          setQueue(q);
        }
      })
      .catch((e) => {
        if (!controller.signal.aborted) {
          setError(reviewError(e));
        }
      });

    return () => controller.abort();
  }, [page, attempt, view]);

  const selectedApplicant = queue?.data.find(
    (item) => item.user_id === selectedId
  );

  const refreshQueue = () => {
    setQueue(null);
    setSelectedId(null);
    setError('');
    setAttempt((n) => n + 1);
  };

  const closeReview = () => {
    if (busy) return;
    setSelectedId(null);
    setError('');
  };

  const changeView = (
    tab: 'review' | 'reconciliation'
  ) => {
    if (busy || view === tab) return;

    setQueue(null);
    setSelectedId(null);
    setPage(1);
    setError('');
    setView(tab);
  };

  return (
    <main className="min-h-screen bg-slate-50 p-4 md:p-6 text-slate-900 space-y-5">

      {/* Header */}

      <header className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">
            Distributor management / KYC
          </p>

          <h1 className="mt-1 text-2xl md:text-3xl font-bold tracking-tight">
            Manual KYC Verification
          </h1>

          <p className="mt-2 text-sm text-slate-600">
            Review submitted documents and monitor registration eligibility.
          </p>
        </div>

        <Button
          variant="secondary"
          disabled={busy}
          onClick={refreshQueue}
        >
          Refresh queue
        </Button>
      </header>

      {/* Summary cards */}

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
        {[
          {
            label:
              view === 'review'
                ? 'Submitted queue'
                : 'Reconciliation queue',
            value: queue?.total ?? '—',
            detail: 'Applications returned by the server',
          },
          {
            label: 'Required documents',
            value: 3,
            detail: 'Aadhaar, PAN and bank proof',
          },
          {
            label: 'Review policy',
            value: 'Manual',
            detail: 'Authorized reviewer decisions',
          },
        ].map((card) => (
          <div
            key={card.label}
            className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm"
          >
            <p className="text-xs font-medium text-slate-600">
              {card.label}
            </p>

            <p className="mt-2 text-2xl font-bold text-slate-900">
              {card.value}
            </p>

            <p className="mt-1 text-xs text-slate-500">
              {card.detail}
            </p>
          </div>
        ))}
      </div>

      {/* Navigation tabs */}

      <nav
        aria-label="KYC queues"
        className="flex flex-wrap gap-2"
      >
        {(['review', 'reconciliation'] as const).map((tab) => (
          <button
            key={tab}
            type="button"
            disabled={busy}
            aria-pressed={view === tab}
            onClick={() => changeView(tab)}
            className={`rounded-xl px-5 py-3 text-sm font-semibold border transition-colors disabled:opacity-50 ${view === tab
                ? 'bg-teal-600 text-white border-teal-600'
                : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-100'
              }`}
          >
            {tab === 'review'
              ? 'Submitted review'
              : 'Registered · KYC pending'}
          </button>
        ))}
      </nav>

      {/* Error state */}

      {error && (
        <p
          role="alert"
          className="bg-red-50 border border-red-200 rounded-xl p-4 text-red-800"
        >
          {error}
        </p>
      )}

      {/* Loading state */}

      {!queue && !error && (
        <p
          role="status"
          className="bg-white border rounded-xl p-6"
        >
          Loading applications…
        </p>
      )}

      {/* Registered users list */}

      {queue &&
        view === 'reconciliation' &&
        selectedId === null && (
          <section className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">

            <h2 className="text-lg font-semibold">
              Registered applications ({queue.total})
            </h2>

            <p className="mt-1 text-sm text-slate-500">
              Select an applicant to inspect document review
              availability and approval status.
            </p>

            <div className="mt-4 overflow-x-auto">
              <table className="w-full text-left text-sm">

                <thead className="bg-slate-50">
                  <tr className="border-b border-slate-200">
                    <th className="p-3">Applicant</th>
                    <th className="p-3">User ID</th>
                    <th className="p-3">KYC</th>
                    <th className="p-3">Application</th>
                    <th className="p-3">Submitted</th>
                    <th className="p-3">Action</th>
                  </tr>
                </thead>

                <tbody>
                  {queue.data.map((item) => (
                    <tr
                      key={item.user_id}
                      className="border-b border-slate-100 hover:bg-slate-50"
                    >
                      <td className="p-3 font-medium">
                        {item.full_name || 'Name unavailable'}
                      </td>

                      <td className="p-3">
                        {item.user_id}
                      </td>

                      <td className="p-3">
                        <span className="inline-flex rounded-full bg-amber-50 text-amber-800 px-3 py-1 text-xs font-semibold">
                          {item.kyc_status || 'Profile missing'}
                        </span>
                      </td>

                      <td className="p-3">
                        {item.application_status || 'Unknown'}
                      </td>

                      <td className="p-3 whitespace-nowrap">
                        {item.submitted_at || 'Not submitted'}
                      </td>

                      <td className="p-3">
                        <button
                          type="button"
                          disabled={busy}
                          onClick={() => {
                            setSelectedId(item.user_id);
                          }}
                          className="rounded-lg bg-teal-600 hover:bg-teal-700 px-4 py-2.5 text-sm font-semibold text-white whitespace-nowrap disabled:opacity-50"
                        >
                          Review Documents
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>

              </table>
            </div>

            {!queue.data.length && (
              <div className="p-10 text-center text-slate-500">
                No matching applications.
              </div>
            )}

            {/* Pagination */}

            <footer className="mt-4 flex items-center justify-between">
              <Button
                variant="secondary"
                disabled={busy || page <= 1}
                onClick={() => setPage((p) => p - 1)}
              >
                Previous
              </Button>

              <span className="text-sm text-slate-500">
                {queue.current_page} / {queue.last_page}
              </span>

              <Button
                variant="secondary"
                disabled={busy || page >= queue.last_page}
                onClick={() => setPage((p) => p + 1)}
              >
                Next
              </Button>
            </footer>

          </section>
        )}

      {/* Registered applicant review */}

      {queue &&
        view === 'reconciliation' &&
        selectedApplicant && (
          <section className="space-y-4">

            <Button
              variant="secondary"
              disabled={busy}
              onClick={closeReview}
            >
              ← Back to applications
            </Button>

            <div className="rounded-2xl border border-slate-200 bg-white p-5">
              <div className="flex flex-wrap items-center justify-between gap-4">

                <div>
                  <p className="text-xs uppercase font-semibold text-slate-500">
                    Applicant details
                  </p>

                  <h2 className="mt-1 text-xl font-bold">
                    {selectedApplicant.full_name ||
                      'Name unavailable'}
                  </h2>

                  <p className="mt-1 text-sm text-slate-600">
                    User ID: {selectedApplicant.user_id}
                  </p>
                </div>

                <span className="rounded-full bg-amber-50 text-amber-800 px-4 py-2 text-sm font-medium">
                  {selectedApplicant.kyc_status ||
                    'Unknown status'}
                </span>

              </div>
            </div>

            <RegisteredApprovalPane
              key={selectedApplicant.user_id}
              id={selectedApplicant.user_id}
              applicant={selectedApplicant}
              busyChange={setBusy}
              onClose={closeReview}
            />

          </section>
        )}

      {/* Normal submitted applications */}

      {queue && view === 'review' && (
        <div className="flex flex-col lg:flex-row items-start gap-4">

          <KycMasterList
            queue={queue}
            selectedId={selectedId}
            select={setSelectedId}
            changePage={setPage}
            busy={busy}
          />

          {selectedApplicant ? (
            <KycDetailPane
              key={selectedApplicant.user_id}
              selected={selectedApplicant}
              busyChange={setBusy}
            />
          ) : (
            <section className="flex-1 w-full min-h-64 bg-white border border-slate-200 rounded-2xl p-8 text-center flex flex-col items-center justify-center">

              <span className="rounded-full bg-blue-50 px-4 py-3 font-semibold text-blue-700">
                KYC
              </span>

              <h2 className="mt-4 font-semibold text-lg">
                Select an application
              </h2>

              <p className="mt-2 text-sm text-slate-600 max-w-sm">
                Choose an applicant to view documents,
                record decisions and check verification status.
              </p>

            </section>
          )}

        </div>
      )}

    </main>
  );
}
