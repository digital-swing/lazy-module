type LoaderFn<T = unknown> = () => Promise<T>;

/** Longest wait, in milliseconds, for the browser to be idle in `idle` mode. */
const IDLE_TIMEOUT = 2000;

/** Events that announce a click, on which `click` mode fetches the module ahead. */
const PREFETCH_EVENTS = ['pointerdown', 'mouseenter', 'focusin'] as const;
type LoaderType = LoaderFn<unknown> | readonly LoaderFn<unknown>[];

// Utilitaire pour extraire le type de chaque LoaderFn dans un tuple
type LoaderResults<T extends readonly LoaderFn<unknown>[]> = {
  [K in keyof T]: T[K] extends LoaderFn<infer R> ? R : never;
};

type LoaderResult<T extends LoaderType> =
  T extends LoaderFn<infer R>
    ? R
    : T extends readonly LoaderFn<unknown>[]
      ? LoaderResults<T>
      : never;

export type LazyModuleConfig<
  T extends LoaderType = LoaderType,
  E extends Element = Element,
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
  // eslint-disable-next-line @typescript-eslint/no-explicit-any -- a dependency can have any loader
  dependsOn?: LazyModule<any> | LazyModule<any>[];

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
  trigger: string | NodeListOf<E>;
};

export class LazyModule<
  const T extends LoaderType = LoaderType,
  E extends Element = Element,
> {
  readonly trigger: NodeListOf<E>;
  readonly loader: T;
  readonly callback?: (
    module: LoaderResult<T>,
    element: E
  ) => void | Promise<void>;
  readonly when: 'immediate' | 'interact' | 'idle';
  readonly on: 'scroll' | 'click' | 'hover';
  // eslint-disable-next-line @typescript-eslint/no-explicit-any -- a dependency can have any loader
  readonly dependsOn: readonly LazyModule<any>[];
  readonly observerOptions: IntersectionObserverInit;
  readonly onError?: (error: unknown) => void;
  private _module?: Promise<LoaderResult<T>>;
  private _runs = new Map<E, Promise<void>>();
  private _done = new Set<E>();
  private _teardowns: (() => void)[] = [];

  constructor(config: LazyModuleConfig<T, E>) {
    this.trigger =
      typeof config.trigger === 'string'
        ? document.querySelectorAll<E>(config.trigger)
        : config.trigger;
    this.loader = config.loader;
    this.callback = config.callback;
    this.when = config.when ?? 'interact';
    this.on = config.on ?? 'scroll';
    this.dependsOn = config.dependsOn ? [config.dependsOn].flat() : [];
    this.observerOptions = {
      root: null,
      rootMargin: '0px 0px 0px 0px',
      threshold: 0.0,
      ...config.observerOptions,
    };
    this.onError = config.onError;
  }

  init = () => {
    if (this.trigger.length === 0) return;

    switch (this.when) {
      case 'immediate':
        this._handled(this.load());
        break;
      case 'idle':
        this._whenIdle(() => this._handled(this.load()));
        break;
      default:
        this._onInteraction();
    }
  };

  private _whenIdle = (load: () => void) => {
    if (typeof window.requestIdleCallback === 'function') {
      const handle = window.requestIdleCallback(load, {
        timeout: IDLE_TIMEOUT,
      });
      this._teardowns.push(() => window.cancelIdleCallback(handle));
    } else {
      // Without idle callbacks, wait for the page to finish loading, within the same bound.
      const run = () => {
        window.removeEventListener('load', afterLoad);
        load();
      };
      const afterLoad = () => {
        clearTimeout(timer);
        timer = setTimeout(run);
      };
      let timer = setTimeout(run, IDLE_TIMEOUT);
      if (document.readyState === 'complete') afterLoad();
      else window.addEventListener('load', afterLoad, { once: true });
      this._teardowns.push(() => {
        clearTimeout(timer);
        window.removeEventListener('load', afterLoad);
      });
    }
  };

  /**
   * Fetches the module ahead of the click, without running the callback. A failure has
   * already been given to `onError`, and the click tries again.
   */
  private _prefetch = () => {
    this._import().catch(() => undefined);
  };

  private _onInteraction = () => {
    switch (this.on) {
      case 'scroll': {
        const observer = new IntersectionObserver(
          this._handleIntersect,
          this.observerOptions
        );
        this.trigger.forEach((el: E) => {
          observer.observe(el);
        });
        this._teardowns.push(() => observer.disconnect());
        break;
      }
      case 'click':
        // The pointer going down, entering or focusing a trigger announces a click:
        // fetching the module then shortens the wait once the click comes.
        PREFETCH_EVENTS.forEach((type) =>
          this._listen(type, this._prefetch, { once: true, passive: true })
        );
        this._listen('click', (e) => this._handled(this._handleClick(e)), {
          once: true,
        });
        break;
      case 'hover':
        this._listen('mouseenter', () => this._handled(this.load()));
        this._listen('focusin', () => this._handled(this.load()));
        this._listen('touchstart', () => this._handled(this.load()), {
          passive: true,
        });
        break;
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
   * Loads the dependencies and the module, then runs the callback for every trigger
   * it has not run for yet. The module is loaded once per instance, and the callback
   * runs once per trigger. A failure is forgotten, so the next call tries again.
   */
  load = (): Promise<void> =>
    Promise.all([
      this._import(),
      ...Array.from(this.trigger, (el) => this._run(el)),
    ]).then(() => undefined);

  /**
   * Ends a loading started by a trigger: the failure has already been given to `onError`,
   * and stays an unhandled rejection when there is no `onError`.
   */
  private _handled = (loading: Promise<unknown>) => {
    void loading.catch((error: unknown) => {
      if (!this.onError) throw error;
    });
  };

  private _import = (): Promise<LoaderResult<T>> => {
    this._module ??= this._fetch().catch((error: unknown) => {
      this._module = undefined;
      this.onError?.(error);
      throw error;
    });
    return this._module;
  };

  private _run = (el: E): Promise<void> => {
    let run = this._runs.get(el);
    if (!run) {
      run = this._import()
        .then(async (module) => {
          try {
            await this.callback?.(module, el);
          } catch (error) {
            this.onError?.(error);
            throw error;
          }
        })
        .then(
          () => {
            this._done.add(el);
            if (this._done.size === this.trigger.length) this.destroy();
          },
          (error: unknown) => {
            this._runs.delete(el);
            throw error;
          }
        );
      this._runs.set(el, run);
    }
    return run;
  };

  private _fetch = async (): Promise<LoaderResult<T>> => {
    await Promise.all(this.dependsOn.map((module) => module.load()));

    if (typeof this.loader === 'function') {
      return (await this.loader()) as LoaderResult<T>;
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

  private _handleIntersect = (
    domElements: IntersectionObserverEntry[],
    observer: IntersectionObserver
  ) => {
    domElements
      .filter((entry) => entry.isIntersecting)
      .forEach((entry) => {
        const el = entry.target as E;
        this._handled(this._run(el).then(() => observer.unobserve(el)));
      });
  };

  private _handleClick = async (e: Event) => {
    await this.load();
    // The event is its own init dictionary: the copy keeps its class (a click is a
    // PointerEvent in a browser), its coordinates, its button and its modifier keys.
    const Click = e.constructor as new (type: string, init: EventInit) => Event;
    e.target?.dispatchEvent(new Click(e.type, e));
  };
}
