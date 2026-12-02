import { vi } from 'vitest';

export class IntersectionObserverMock {
  static instances: IntersectionObserverMock[] = [];

  observed: Element[] = [];
  observe = vi.fn((el: Element) => {
    this.observed.push(el);
  });
  disconnect = vi.fn(() => {
    this.observed = [];
  });

  constructor(private callback: IntersectionObserverCallback) {
    IntersectionObserverMock.instances.push(this);
  }

  /** Reports the given elements (all observed ones by default) as intersecting, in one batch. */
  intersect(elements: Element[] = this.observed) {
    this.callback(
      elements.map(
        (target) =>
          ({ isIntersecting: true, target } as IntersectionObserverEntry)
      ),
      this as unknown as IntersectionObserver
    );
  }
}

window.IntersectionObserver =
  IntersectionObserverMock as unknown as typeof IntersectionObserver;
