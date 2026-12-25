import React from 'react';
import type { UseQueryResult } from '@tanstack/react-query';
import { ErrorView, LoadingView } from '@/components/ui/state-views';

/** A block that waits for a server answer: its rows, or the server's error with a retry, or a spinner. */
export function Loaded<T>({ query, children }: { query: UseQueryResult<T>; children: (data: T) => React.ReactNode }) {
  if (query.data !== undefined) return <>{children(query.data)}</>;
  if (query.error) return <ErrorView message={query.error.message} onRetry={() => void query.refetch()} />;
  return <LoadingView />;
}
