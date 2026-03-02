import { useCallback, useEffect, useRef, useState } from 'react';

type UseDebouncedSearchOptions = {
  initialValue?: string;
  delayMs?: number;
  minLength?: number;
  onDebouncedChange: (value: string) => void;
};

export function useDebouncedSearch({
  initialValue = '',
  delayMs = 700,
  minLength = 2,
  onDebouncedChange,
}: UseDebouncedSearchOptions) {
  const [searchInput, setSearchInput] = useState(initialValue);
  const timeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const committedRef = useRef(initialValue.trim());
  const onDebouncedChangeRef = useRef(onDebouncedChange);

  useEffect(() => {
    onDebouncedChangeRef.current = onDebouncedChange;
  }, [onDebouncedChange]);

  const clearPending = useCallback(() => {
    if (timeoutRef.current) {
      clearTimeout(timeoutRef.current);
      timeoutRef.current = null;
    }
  }, []);

  const commitValue = useCallback(
    (value: string) => {
      const trimmedValue = value.trim();
      if (committedRef.current === trimmedValue) return;
      committedRef.current = trimmedValue;
      onDebouncedChangeRef.current(trimmedValue);
    },
    [],
  );

  const queueCommit = useCallback(
    (value: string) => {
      clearPending();
      timeoutRef.current = setTimeout(() => {
        commitValue(value);
        timeoutRef.current = null;
      }, delayMs);
    },
    [clearPending, commitValue, delayMs],
  );

  const handleSearchInput = useCallback(
    (value: string) => {
      setSearchInput(value);

      const trimmedValue = value.trim();
      if (!trimmedValue) {
        clearPending();
        commitValue('');
        return;
      }

      if (trimmedValue.length < minLength) {
        if (committedRef.current) {
          queueCommit('');
        } else {
          clearPending();
        }
        return;
      }

      queueCommit(trimmedValue);
    },
    [clearPending, commitValue, minLength, queueCommit],
  );

  const resetSearch = useCallback(
    (value = '') => {
      clearPending();
      setSearchInput(value);
      commitValue(value.trim());
    },
    [clearPending, commitValue],
  );

  useEffect(() => clearPending, [clearPending]);

  return {
    handleSearchInput,
    resetSearch,
    searchInput,
    setSearchInput,
  };
}
