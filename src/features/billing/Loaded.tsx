import type { ReactNode } from 'react';
import { View } from 'react-native';

import { ErrorState } from '@/components/ErrorState/ErrorState';
import { Skeleton } from '@/components/Skeleton/Skeleton';
import { styles } from '@/features/me/styles';

type QueryLike<T> = {
  data: T | undefined;
  error: unknown;
  isFetching: boolean;
  refetch: () => unknown;
};

/** A query's data, its error with Try again, or a skeleton card while it loads. */
export function Loaded<T>({
  query,
  children,
}: {
  query: QueryLike<T>;
  children: (data: T) => ReactNode;
}) {
  if (query.data !== undefined) return <>{children(query.data)}</>;
  if (query.error)
    return (
      <ErrorState error={query.error} onRetry={() => query.refetch()} retrying={query.isFetching} />
    );
  return (
    <View style={styles.card} accessibilityLabel="Loading">
      <Skeleton width="50%" height={20} />
      <Skeleton width="80%" />
    </View>
  );
}
