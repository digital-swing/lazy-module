/**
 * Stand-in for the browser IntersectionObserver, which jsdom does not provide.
 * Tests decide when elements become visible by calling `intersect`.
 */
export class IntersectionObserverFake {
  static instances: IntersectionObserverFake[] = [];

  private observed = new Set<Element>();

  constructor(
    private readonly callback: IntersectionObserverCallback,
    readonly options?: IntersectionObserverInit
  ) {
    IntersectionObserverFake.instances.push(this);
  }

  observe(element: Element) {
    this.observed.add(element);
  }

  unobserve(element: Element) {
    this.observed.delete(element);
  }

  disconnect() {
    this.observed.clear();
  }

  /**
   * Delivers one batch in which the given elements enter the viewport.
   * Like the real observer, it reports nothing for elements it no longer observes.
   */
  intersect(...elements: Element[]) {
    const entries = elements
      .filter((element) => this.observed.has(element))
      .map(
        (target) =>
          ({ isIntersecting: true, target }) as IntersectionObserverEntry
      );
    if (entries.length > 0) {
      this.callback(entries, this as unknown as IntersectionObserver);
    }
  }
}

window.IntersectionObserver =
  IntersectionObserverFake as unknown as typeof IntersectionObserver;
