'use client';

import { FormEvent, useState } from 'react';
import { actionErrorMessage, adminClientRequest } from '@/lib/client-api';
import { formatDate } from '@/lib/format';
import { Badge } from '@/components/ui/Badge';
import type { MemberSearchPage, MemberSummary } from '@/lib/types';

const PAGE_LIMIT = 10;

function searchPath(query: string, cursor: string | null): string {
  const params = new URLSearchParams({ q: query, limit: String(PAGE_LIMIT) });
  if (cursor) params.set('cursor', cursor);
  return `users?${params.toString()}`;
}

function displayName(member: MemberSummary): string {
  return member.name || member.email || member.id;
}

/**
 * Read-only lookup for the enforcement desk. Selecting a row only fills the
 * member ID; the suspension or unsuspension that follows is a separate,
 * step-up action and is audited.
 */
export function MemberSearch({ onSelect }: { onSelect: (member: MemberSummary) => void }) {
  const [query, setQuery] = useState('');
  const [results, setResults] = useState<MemberSummary[]>([]);
  const [nextCursor, setNextCursor] = useState<string | null>(null);
  const [searchedFor, setSearchedFor] = useState('');
  const [pending, setPending] = useState(false);
  const [error, setError] = useState('');

  const term = query.trim();
  const canSearch = term.length >= 2;
  const hasSearched = searchedFor.length > 0;

  const search = async (event?: FormEvent<HTMLFormElement>) => {
    event?.preventDefault();
    if (!canSearch || pending) return;
    const current = term;
    setPending(true);
    setError('');
    try {
      const page = await adminClientRequest<MemberSearchPage>(searchPath(current, null));
      setResults(page.data);
      setNextCursor(page.nextCursor);
      setSearchedFor(current);
    } catch (caught) {
      setError(actionErrorMessage(caught));
    } finally {
      setPending(false);
    }
  };

  const loadMore = async () => {
    if (!nextCursor || pending) return;
    setPending(true);
    setError('');
    try {
      const page = await adminClientRequest<MemberSearchPage>(
        searchPath(searchedFor, nextCursor)
      );
      setResults((current) => [...current, ...page.data]);
      setNextCursor(page.nextCursor);
    } catch (caught) {
      setError(actionErrorMessage(caught));
    } finally {
      setPending(false);
    }
  };

  return (
    <div className="mt-4 rounded-lg border border-line bg-raised/40 p-4">
      <form
        className="flex flex-col gap-3 sm:flex-row sm:items-end"
        onSubmit={(event) => void search(event)}
        aria-label="Member search"
      >
        <div className="flex-1">
          <label htmlFor="member-search" className="admin-label">
            Find a member
          </label>
          <input
            id="member-search"
            type="search"
            className="admin-input"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            autoComplete="off"
            spellCheck={false}
            maxLength={100}
            placeholder="Name, email or exact member ID"
            aria-describedby="member-search-hint"
          />
          <p id="member-search-hint" className="mt-1 text-[11px] leading-5 text-muted">
            Read-only search, at least 2 characters. Choosing a result only fills the member ID below.
          </p>
        </div>
        <button
          type="submit"
          className="admin-btn-primary w-full sm:w-auto"
          disabled={!canSearch || pending}
        >
          {pending ? 'Searching…' : 'Search'}
        </button>
      </form>

      {error ? (
        <p role="alert" className="mt-3 text-xs leading-5 text-danger">
          {error}
        </p>
      ) : null}

      {hasSearched ? (
        <div
          id="member-search-results"
          className="mt-4"
          role="region"
          aria-label="Member search results"
          aria-busy={pending}
        >
          <p role="status" aria-live="polite" className="text-xs font-semibold text-muted">
            {results.length === 0
              ? `No members found for “${searchedFor}”. Try another name, email or exact ID.`
              : `${results.length} ${results.length === 1 ? 'member' : 'members'} found.`}
          </p>

          {results.length > 0 ? (
            <ul className="mt-2 divide-y divide-line/70">
              {results.map((member) => (
                <li
                  key={member.id}
                  className="flex flex-col gap-3 py-3 sm:flex-row sm:items-center sm:justify-between"
                >
                  <div className="min-w-0">
                    <p className="truncate text-sm font-semibold text-ink">{displayName(member)}</p>
                    <p className="mt-0.5 break-all text-[11px] leading-5 text-muted">
                      {member.name ? `${member.email || 'No email'} · ` : null}
                      <span className="font-mono">{member.id}</span>
                      {member.city ? ` · ${member.city}` : null}
                    </p>
                    <div className="mt-1.5 flex flex-wrap gap-1.5">
                      {member.suspendedAt ? <Badge tone="REJECTED">Suspension on record</Badge> : null}
                      {member.deletedAt ? <Badge tone="DISMISSED">Deleted</Badge> : null}
                      {member.isDemo ? <Badge tone="PENDING">Demo</Badge> : null}
                    </div>
                    {member.suspendedAt ? (
                      <p className="mt-1 text-[11px] leading-5 text-muted">
                        Suspended
                        {member.suspendedUntil
                          ? ` until ${formatDate(member.suspendedUntil)}`
                          : ' with no end date'}
                        .
                      </p>
                    ) : null}
                  </div>
                  <button
                    type="button"
                    className="admin-btn-secondary shrink-0"
                    aria-label={`Use ${displayName(member)} as the member`}
                    onClick={() => onSelect(member)}
                  >
                    Use this member
                  </button>
                </li>
              ))}
            </ul>
          ) : null}

          {nextCursor ? (
            <button
              type="button"
              className="admin-btn-secondary mt-3"
              onClick={() => void loadMore()}
              disabled={pending}
            >
              {pending ? 'Loading…' : 'Load more results'}
            </button>
          ) : null}
        </div>
      ) : null}
    </div>
  );
}
