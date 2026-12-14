import { nextTick, shallowRef, type ComponentPublicInstance } from 'vue';

export function useResultFocus() {
  const resultSection = shallowRef<HTMLElement | ComponentPublicInstance | null>(null);

  function focusResult() {
    void nextTick(() => {
      const target = resultSection.value;
      const element: unknown = target instanceof HTMLElement ? target : target?.$el;
      if (!(element instanceof HTMLElement)) return;

      element.focus({ preventScroll: true });
      element.scrollIntoView({
        behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches
          ? 'instant'
          : 'smooth',
        block: 'center',
      });
    });
  }

  return { resultSection, focusResult };
}
