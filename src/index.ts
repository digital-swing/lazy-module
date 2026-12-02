type LoaderFn<T = unknown> = () => Promise<T>;
type LoaderType = LoaderFn<any> | readonly LoaderFn<any>[];

// Utilitaire pour extraire le type de chaque LoaderFn dans un tuple
type LoaderResults<T extends readonly LoaderFn<any>[]> = {
  [K in keyof T]: T[K] extends LoaderFn<infer R> ? R : never;
};

type LoaderResult<T extends LoaderType> = T extends LoaderFn<infer R>
  ? R
  : T extends readonly LoaderFn<any>[]
  ? LoaderResults<T>
  : never;

export type LazyModuleConfig<
  T extends LoaderType = LoaderType,
  E extends Element = Element
> = {
  /**
   * Function to execute after the module has been imported.
   *
   * @param    module - The imported module (type derived from loader)
   * @param    element - The element that triggered the module import
   */
  callback?: (module: LoaderResult<T>, element: E) => void | Promise<void>;

  /**
   * LazyModules dependencies, in case one or many other modules must be loaded first.
   */
  dependsOn?: LazyModule<any> | LazyModule<any>[];

  /**
   * Should the module be loaded when the trigger enters the viewport, or deferred to when the browser is idle.
   */
  lazy?: boolean;

  /**
   * Function(s) that load(s) the module.
   *
   * @returns  The module that has been loaded. It can be anything: a class, a constant...
   */
  loader: T;

  /**
   * Intersection Observer options
   */
  observerOptions?: IntersectionObserverInit;

  /**
   * Function called when a dependency, the loader or the callback fails.
   * When it is set, the failure is not rethrown as an unhandled promise rejection.
   *
   * @param    error - What the dependency, the loader or the callback threw or rejected with
   */
  onError?: (error: unknown) => void;

  /**
   * What triggers the module loading.
   */
  when?: 'immediate' | 'interact' | 'idle';

  /**
   * What triggers the module loading in `interact` mode.
   */
  on?: 'scroll' | 'click' | 'hover';

  /**
   * Element to watch
   */
  trigger?: string | NodeListOf<E>;
};

export class LazyModule<
  const T extends LoaderType = LoaderType,
  E extends Element = Element
> {
  trigger: NodeListOf<E> = document.querySelectorAll<E>('root');
  loader!: T;
  callback?: (module: LoaderResult<T>, element: E) => void | Promise<void>;
  lazy: boolean = true;
  when: 'immediate' | 'interact' | 'idle' = 'interact';
  on: 'scroll' | 'click' | 'hover' = 'scroll';
  dependsOn: LazyModule<any>[] = [];
  observerOptions: IntersectionObserverInit = {
    root: document,
    rootMargin: '0px 0px 0px 0px',
    threshold: 0.0,
  };
  onError?: (error: unknown) => void;
  private _hasTrigger: boolean;
  private _loading?: Promise<void>;
  private _teardowns: (() => void)[] = [];

  constructor(config: LazyModuleConfig<T, E>) {
    Object.assign(this, config);
    this._hasTrigger = config.trigger !== undefined;
    this.trigger =
      typeof this.trigger === 'string'
        ? document.querySelectorAll<E>(this.trigger)
        : this.trigger;
    this.dependsOn = Array.isArray(this.dependsOn)
      ? this.dependsOn
      : this.dependsOn
      ? [this.dependsOn]
      : [];
  }

  init = () => {
    if (!this._hasTrigger || this.trigger.length > 0) {
      switch (this.on) {
        case 'scroll':
          if ('requestIdleCallback' in window && !this.lazy) {
            const handle = window.requestIdleCallback(() =>
              this._handled(this._loadModule())
            );
            this._teardowns.push(() => window.cancelIdleCallback(handle));
          } else {
            const observer = new IntersectionObserver(
              this._handleIntersect,
              this.observerOptions
            );
            this.trigger.forEach((el: E) => {
              observer.observe(el);
            });
            this._teardowns.push(() => observer.disconnect());
          }
          break;
        case 'click':
          this._listen(
            'click',
            (e) => this._handled(this._handleClick(e)),
            { once: true }
          );
          break;
        case 'hover':
          this._listen('mouseenter', () => this._handled(this._loadModule()));
          break;
      }
    }
  };

  /**
   * Stops watching the triggers: the observer is disconnected and the listeners are removed,
   * so the triggers no longer load the module. Safe to call at any time, more than once.
   */
  destroy = (): void => {
    this._teardowns.splice(0).forEach((teardown) => teardown());
  };

  private _listen = (
    type: string,
    listener: (e: Event) => void,
    options?: AddEventListenerOptions
  ) => {
    this.trigger.forEach((el: E) => {
      el.addEventListener(type, listener, options);
      this._teardowns.push(() => el.removeEventListener(type, listener));
    });
  };

  /**
   * Loads the dependencies, then the module, then runs the callback for every trigger.
   * Runs once per instance: later and concurrent calls share the first call's promise.
   * A failed loading is forgotten, so the next call tries again.
   */
  _loadModule = (): Promise<void> => {
    this._loading ??= this._load().then(this.destroy, (error: unknown) => {
      this._loading = undefined;
      this.onError?.(error);
      throw error;
    });
    return this._loading;
  };

  /**
   * Ends a loading started by a trigger: the failure has already been given to `onError`,
   * and stays an unhandled rejection when there is no `onError`.
   */
  private _handled = (loading: Promise<void>) => {
    void loading.catch((error: unknown) => {
      if (!this.onError) throw error;
    });
  };

  private _load = async () => {
    await Promise.all(this.dependsOn.map((module) => module._loadModule()));

    let result: LoaderResult<T>;
    if (typeof this.loader === 'function') {
      result = (await (this.loader as LoaderFn)()) as LoaderResult<T>;
    } else if (
      Array.isArray(this.loader) &&
      this.loader.every((l) => typeof l === 'function')
    ) {
      result = (await Promise.all(
        (this.loader as LoaderFn[]).map((fn) => fn())
      )) as LoaderResult<T>;
    } else {
      throw new Error('Invalid loader type');
    }

    await Promise.all(
      Array.from(this.trigger, async (trig) => this.callback?.(result, trig))
    );
  };

  _handleIntersect = (
    domElements: IntersectionObserverEntry[],
    observer: IntersectionObserver
  ) => {
    if (domElements.some((el) => el.isIntersecting)) {
      observer.disconnect();
      this._handled(this._loadModule());
    }
  };

  _handleClick = async (e: Event) => {
    await this._loadModule();
    e.target?.dispatchEvent(new Event('click', { bubbles: true }));
  };
}
