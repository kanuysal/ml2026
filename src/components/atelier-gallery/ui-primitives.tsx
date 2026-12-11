import { cloneElement, isValidElement, type ReactElement, type Ref, useSyncExternalStore } from 'react';

export function PlusIcon({ className }: { className?: string }) {
  return (
    <svg
      width={12.5}
      height={12.5}
      viewBox="0 0 48 48"
      stroke="currentColor"
      strokeWidth="4"
      aria-hidden="true"
      className={`max-sm:opacity-0 ${className ?? ''}`}
    >
      <path d="M0 23.793H47.5898" />
      <path d="M23.8008 0L23.8008 47.5898" />
    </svg>
  );
}

const subscribeTime = (listener: () => void) => {
  const id = setInterval(listener, 1000);
  return () => clearInterval(id);
};

const getTime = () => {
  const date = new Date();
  const hours = String(date.getHours() % 12 || 12).padStart(2, '0');
  const minutes = String(date.getMinutes()).padStart(2, '0');
  return `${hours}:${minutes}${date.getHours() < 12 ? 'am' : 'pm'}`;
};

export function useLocalTime() {
  return useSyncExternalStore(subscribeTime, getTime, () => '');
}

type AnyProps = Record<string, unknown>;
export type RenderProp<S = void> = ReactElement | ((props: AnyProps, state: S) => ReactElement);

function chainFunctions(...fns: Array<(...args: unknown[]) => void>) {
  return (...args: unknown[]) => {
    for (const fn of fns) fn(...args);
  };
}

function composeRefs<T>(...refs: Array<Ref<T> | undefined>) {
  return (node: T) => {
    for (const ref of refs) {
      if (typeof ref === 'function') ref(node);
      else if (ref != null) (ref as { current: T | null }).current = node;
    }
  };
}

export function useRender<S = void>(options: {
  render: RenderProp<S> | undefined;
  props: AnyProps;
  state?: S;
  defaultElement: ReactElement;
}): ReactElement<AnyProps> {
  const { render, props, state, defaultElement } = options;
  const target = render ?? defaultElement;

  if (typeof target === 'function') {
    return target(props, state as S) as ReactElement<AnyProps>;
  }

  const targetProps = (isValidElement(target) ? target.props : {}) as AnyProps;
  const merged: AnyProps = { ...props };

  for (const key in targetProps) {
    const internalValue = props[key];
    const externalValue = targetProps[key];
    if (key === 'className' && typeof externalValue === 'string') {
      merged[key] = [internalValue, externalValue].filter(Boolean).join(' ');
    } else if (key === 'style' && externalValue && typeof externalValue === 'object') {
      merged[key] = { ...(internalValue as object), ...(externalValue as object) };
    } else if (key === 'ref') {
      merged[key] = composeRefs(internalValue as Ref<unknown>, externalValue as Ref<unknown>);
    } else if (
      key.startsWith('on') &&
      typeof internalValue === 'function' &&
      typeof externalValue === 'function'
    ) {
      merged[key] = chainFunctions(
        externalValue as (...args: unknown[]) => void,
        internalValue as (...args: unknown[]) => void
      );
    } else {
      merged[key] = externalValue;
    }
  }

  return cloneElement(target, merged) as ReactElement<AnyProps>;
}
