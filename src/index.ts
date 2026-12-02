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
   * Called when a loader or a dependency rejects, or when the callback throws.
   * Without it, the failure surfaces as an unhandled promise rejection.
   *
   * @param    error - What the loader, the dependency or the callback rejected with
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
  private _destroyed = false;
  private _loading?: Promise<void>;
  private _observer?: IntersectionObserver;
  private _idleHandle?: number;
  private _listeners: [E, string, EventListener][] = [];

  constructor(config: LazyModuleConfig<T, E>) {
    const noTrigger = this.trigger;
    Object.assign(this, config);
    this._hasTrigger = config.trigger !== undefined;
    this.trigger =
      typeof config.trigger === 'string'
        ? document.querySelectorAll<E>(config.trigger)
        : config.trigger ?? noTrigger;
    this.dependsOn = Array.isArray(this.dependsOn)
      ? this.dependsOn
      : this.dependsOn
      ? [this.dependsOn]
      : [];
  }

  /**
   * Starts waiting for the trigger. Does nothing when a trigger was given and
   * matches no element, once the module is loading or loaded, and after
   * `destroy()`.
   */
  init = () => {
    this._teardown();
    if (this._destroyed || this._loading) {
      return;
    }
    if (this._hasTrigger && this.trigger.length === 0) {
      return;
    }
    switch (this.on) {
      case 'scroll':
        if ('requestIdleCallback' in window && !this.lazy) {
          this._idleHandle = window.requestIdleCallback(() => {
            this._idleHandle = undefined;
            void this._start();
          });
        } else {
          const observer = new IntersectionObserver(
            this._handleIntersect,
            this.observerOptions
          );
          this._observer = observer;
          this.trigger.forEach((el: E) => {
            observer.observe(el);
          });
        }
        break;
      case 'click':
        this._listen('click', (e) => void this._handleClick(e), {
          once: true,
        });
        break;
      case 'hover':
        this._listen('mouseenter', () => void this._start());
        break;
    }
  };

  /**
   * Stops waiting for the trigger: disconnects the observer and removes the
   * pending listeners. A load already in flight completes, but its callback
   * is not run. Safe to call at any time, any number of times. The instance
   * cannot be restarted: create a new one for new elements.
   */
  destroy = (): void => {
    this._destroyed = true;
    this._teardown();
  };

  /**
   * Loads the dependencies and the module, then runs the callback once per
   * trigger element. The work is done once: concurrent and later calls share
   * the same promise. A load that failed is forgotten, so it can be retried.
   */
  _loadModule = (): Promise<void> => {
    if (!this._loading) {
      const loading = this._load().then(this._runCallbacks);
      this._loading = loading;
      loading.catch(() => {
        if (this._loading === loading) {
          this._loading = undefined;
        }
      });
    }
    return this._loading;
  };

  _handleIntersect = (
    domElements: IntersectionObserverEntry[],
    observer: IntersectionObserver
  ) => {
    if (domElements.some((el) => el.isIntersecting)) {
      observer.disconnect();
      void this._start();
    }
  };

  _handleClick = async (e: Event) => {
    if ((await this._start()) && !this._destroyed) {
      e.target?.dispatchEvent(new Event('click', { bubbles: true }));
    }
  };

  private _load = async (): Promise<LoaderResult<T>> => {
    await Promise.all(this.dependsOn.map((module) => module._loadModule()));
    if (typeof this.loader === 'function') {
      return (await (this.loader as LoaderFn)()) as LoaderResult<T>;
    }
    if (
      Array.isArray(this.loader) &&
      this.loader.every((l) => typeof l === 'function')
    ) {
      return (await Promise.all(
        (this.loader as LoaderFn[]).map((fn) => fn())
      )) as LoaderResult<T>;
    }
    throw new Error('Invalid loader type');
  };

  private _runCallbacks = async (result: LoaderResult<T>): Promise<void> => {
    this._teardown();
    const callback = this.callback;
    if (!callback || this._destroyed) {
      return;
    }
    await Promise.all(
      Array.from(this.trigger, async (el: E) => {
        try {
          await callback(result, el);
        } catch (error) {
          this._report(error);
        }
      })
    );
  };

  private _start = (): Promise<boolean> =>
    this._loadModule().then(
      () => true,
      (error: unknown) => {
        this._report(error);
        return false;
      }
    );

  private _report = (error: unknown): void => {
    if (this.onError) {
      this.onError(error);
    } else {
      void Promise.reject(error);
    }
  };

  private _listen = (
    type: string,
    listener: EventListener,
    options?: AddEventListenerOptions
  ): void => {
    this.trigger.forEach((el: E) => {
      el.addEventListener(type, listener, options);
      this._listeners.push([el, type, listener]);
    });
  };

  private _teardown = (): void => {
    this._observer?.disconnect();
    this._observer = undefined;
    if (this._idleHandle !== undefined) {
      window.cancelIdleCallback(this._idleHandle);
      this._idleHandle = undefined;
    }
    this._listeners.forEach(([el, type, listener]) => {
      el.removeEventListener(type, listener);
    });
    this._listeners = [];
  };
}
