// components/wizard/useWizard.ts
import { useCallback, useMemo, useState, type JSX } from 'react';

export type StepRenderProps<T> = {
  value: T;
  setField: (key: keyof T, value: any) => void;
};

export type StepConfig<T> = {
  id: string;
  title?: string;
  /** Render a step. You already use: render({ value, setField }) */
  render: (props: StepRenderProps<T>) => JSX.Element;

  /**
   * Per-step validator.
   * Return [] when valid, or an array of error messages when invalid.
   * May be sync or async.
   */
  validate?: (value: T) => string[] | Promise<string[]>;
  /**
   * Optional hook: called right before moving to the next step
   * (only when current step is valid). Good for persisting sub-forms.
   */
  beforeNext?: (value: T) => void | Promise<void>;
};

export type WizardNextResult = { ok: true } | { ok: false; errors: string[] };

export type WizardReturn<T> = {
  data: T;
  setField: (key: keyof T, value: any) => void;

  steps: StepConfig<T>[];
  step: StepConfig<T>;
  index: number;

  next: () => Promise<WizardNextResult>;
  back: () => void;
  goTo: (idx: number) => void;

  loading: boolean;
};

export function useWizard<T>(
  steps: StepConfig<T>[],
  initialData: T,
  onSubmit: (finalData: T) => Promise<void> | void,
): WizardReturn<T> {
  const [index, setIndex] = useState(0);
  const [data, setData] = useState<T>(initialData);
  const [loading, setLoading] = useState(false);

  const step = steps[index];

  const setField = useCallback(
    (key: keyof T, value: any) => {
      setData(prev => {
        // If setting a nested object, we expect caller to pass the full nested value.
        // This keeps the hook generic and predictable.
        return { ...(prev as any), [key]: value } as T;
      });
    },
    [setData],
  );

  const runValidate = useCallback(async (): Promise<string[]> => {
    if (!step?.validate) return [];
    const res = step.validate(data);
    return Array.isArray(res) ? res : await res;
  }, [step, data]);

  const next = useCallback(async (): Promise<WizardNextResult> => {
    setLoading(true);
    try {
      const errors = await runValidate();
      if (errors.length) {
        return { ok: false, errors };
      }

      if (step?.beforeNext) {
        await step.beforeNext(data);
      }

      const isLast = index >= steps.length - 1;
      if (isLast) {
        await onSubmit(data);
        return { ok: true };
      }

      setIndex(prev => Math.min(prev + 1, steps.length - 1));
      return { ok: true };
    } finally {
      setLoading(false);
    }
  }, [runValidate, step, data, index, steps.length, onSubmit]);

  const back = useCallback(() => {
    setIndex(prev => Math.max(prev - 1, 0));
  }, []);

  const goTo = useCallback(
    (idx: number) => {
      const clamped = Math.max(0, Math.min(idx, steps.length - 1));
      setIndex(clamped);
    },
    [steps.length],
  );

  const api = useMemo<WizardReturn<T>>(
    () => ({
      data,
      setField,
      steps,
      step: step!,
      index,
      next,
      back,
      goTo,
      loading,
    }),
    [data, setField, steps, step, index, next, back, goTo, loading],
  );

  return api;
}
