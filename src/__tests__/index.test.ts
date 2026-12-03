import { IntersectionObserverFake } from '../__mocks__/intersectionObserverMock';
import { LazyModule } from '../index';

const widget = { name: 'widget' };

/** Idle callbacks requested by the code under test, run on demand by `runIdle`. */
let idleCallbacks: Map<number, () => void>;

const runIdle = () => {
  const pending = [...idleCallbacks.values()];
  idleCallbacks.clear();
  pending.forEach((callback) => callback());
};

/** Lets every pending promise reaction run. */
const settle = () => new Promise((resolve) => setTimeout(resolve));

const observer = () => IntersectionObserverFake.instances.at(-1)!;

const render = (html: string) => {
  document.body.innerHTML = html;
  return document.querySelectorAll<HTMLElement>('.widget');
};

beforeEach(() => {
  IntersectionObserverFake.instances = [];
  idleCallbacks = new Map();
  let handle = 0;
  vi.stubGlobal('requestIdleCallback', (callback: () => void) => {
    idleCallbacks.set(++handle, callback);
    return handle;
  });
  vi.stubGlobal('cancelIdleCallback', (id: number) => {
    idleCallbacks.delete(id);
  });
});

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('LazyModule', () => {
  it('loads the module and passes it to the callback when a trigger is clicked', async () => {
    const [el] = render('<div class="widget"></div>');
    const loader = vi.fn(() => Promise.resolve(widget));
    const callback = vi.fn();
    new LazyModule({
      callback,
      loader,
      on: 'click',
      trigger: '.widget',
    }).init();

    el.click();
    await settle();

    expect(loader).toHaveBeenCalledTimes(1);
    expect(callback).toHaveBeenCalledTimes(1);
    expect(callback).toHaveBeenCalledWith(widget, el);
  });

  describe('when the trigger matches no element', () => {
    it('does not load the module when the browser is idle', async () => {
      render('');
      const loader = vi.fn(() => Promise.resolve(widget));
      new LazyModule({ loader, trigger: '.widget', when: 'idle' }).init();

      runIdle();
      await settle();

      expect(loader).not.toHaveBeenCalled();
    });
  });

  describe('when loading is deferred to idle time', () => {
    it('loads the module and runs the callback for every trigger once the browser is idle', async () => {
      const [first, second] = render(
        '<div class="widget"></div><div class="widget"></div>'
      );
      const loader = vi.fn(() => Promise.resolve(widget));
      const callback = vi.fn();
      new LazyModule({
        callback,
        loader,
        trigger: '.widget',
        when: 'idle',
      }).init();

      await settle();
      expect(loader).not.toHaveBeenCalled();

      runIdle();
      await settle();

      expect(loader).toHaveBeenCalledTimes(1);
      expect(callback.mock.calls).toEqual([
        [widget, first],
        [widget, second],
      ]);
    });

    it('asks the browser to run the loading within two seconds even when it stays busy', () => {
      const requestIdle = vi.fn(() => 1);
      vi.stubGlobal('requestIdleCallback', requestIdle);
      render('<div class="widget"></div>');
      new LazyModule({
        loader: () => Promise.resolve(widget),
        trigger: '.widget',
        when: 'idle',
      }).init();

      expect(requestIdle).toHaveBeenCalledWith(expect.any(Function), {
        timeout: 2000,
      });
    });

    it('still loads the module in a browser without requestIdleCallback', async () => {
      vi.stubGlobal('requestIdleCallback', undefined);
      render('<div class="widget"></div>');
      const loader = vi.fn(() => Promise.resolve(widget));
      new LazyModule({ loader, trigger: '.widget', when: 'idle' }).init();

      await settle();
      await settle();

      expect(loader).toHaveBeenCalledTimes(1);
    });

    describe('in a browser without requestIdleCallback, while the page is loading', () => {
      beforeEach(() => {
        vi.useFakeTimers();
        vi.stubGlobal('requestIdleCallback', undefined);
        vi.spyOn(document, 'readyState', 'get').mockReturnValue('loading');
      });

      afterEach(() => {
        vi.useRealTimers();
      });

      it('waits for the page to finish loading', async () => {
        render('<div class="widget"></div>');
        const loader = vi.fn(() => Promise.resolve(widget));
        new LazyModule({ loader, trigger: '.widget', when: 'idle' }).init();

        await vi.advanceTimersByTimeAsync(1000);
        expect(loader).not.toHaveBeenCalled();

        window.dispatchEvent(new Event('load'));
        await vi.advanceTimersByTimeAsync(0);
        expect(loader).toHaveBeenCalledTimes(1);

        await vi.advanceTimersByTimeAsync(2000);
        expect(loader).toHaveBeenCalledTimes(1);
      });

      it('loads the module after two seconds when the page never finishes loading', async () => {
        render('<div class="widget"></div>');
        const loader = vi.fn(() => Promise.resolve(widget));
        new LazyModule({ loader, trigger: '.widget', when: 'idle' }).init();

        await vi.advanceTimersByTimeAsync(2000);
        expect(loader).toHaveBeenCalledTimes(1);

        window.dispatchEvent(new Event('load'));
        await vi.advanceTimersByTimeAsync(0);
        expect(loader).toHaveBeenCalledTimes(1);
      });

      it('stops waiting when the module is destroyed', async () => {
        render('<div class="widget"></div>');
        const loader = vi.fn(() => Promise.resolve(widget));
        const module = new LazyModule({
          loader,
          trigger: '.widget',
          when: 'idle',
        });
        module.init();

        module.destroy();
        window.dispatchEvent(new Event('load'));
        await vi.advanceTimersByTimeAsync(2000);

        expect(loader).not.toHaveBeenCalled();
      });
    });
  });

  describe('when loading is immediate', () => {
    it('loads the module and runs the callback for every trigger on init', async () => {
      const [first, second] = render(
        '<div class="widget"></div><div class="widget"></div>'
      );
      const loader = vi.fn(() => Promise.resolve(widget));
      const callback = vi.fn();
      new LazyModule({
        callback,
        loader,
        trigger: '.widget',
        when: 'immediate',
      }).init();

      await settle();

      expect(loader).toHaveBeenCalledTimes(1);
      expect(callback.mock.calls).toEqual([
        [widget, first],
        [widget, second],
      ]);
    });

    it('does not load the module when the trigger matches no element', async () => {
      render('');
      const loader = vi.fn(() => Promise.resolve(widget));
      new LazyModule({ loader, trigger: '.widget', when: 'immediate' }).init();

      await settle();

      expect(loader).not.toHaveBeenCalled();
    });
  });

  describe('when triggers scroll into view', () => {
    it('runs the callback for the visible trigger only', async () => {
      const [first] = render(
        '<div class="widget"></div><div class="widget"></div>'
      );
      const callback = vi.fn();
      new LazyModule({
        callback,
        loader: () => Promise.resolve(widget),
        trigger: '.widget',
      }).init();

      observer().intersect(first);
      await settle();

      expect(callback.mock.calls).toEqual([[widget, first]]);
    });

    it('runs the callback for each trigger when it becomes visible, loading the module once', async () => {
      const [first, second] = render(
        '<div class="widget"></div><div class="widget"></div>'
      );
      const loader = vi.fn(() => Promise.resolve(widget));
      const callback = vi.fn();
      new LazyModule({ callback, loader, trigger: '.widget' }).init();

      observer().intersect(first);
      await settle();
      observer().intersect(second);
      await settle();
      observer().intersect(first, second);
      await settle();

      expect(loader).toHaveBeenCalledTimes(1);
      expect(callback.mock.calls).toEqual([
        [widget, first],
        [widget, second],
      ]);
    });

    it('loads the module once and runs the callback once per trigger when several intersect together', async () => {
      const [first, second] = render(
        '<div class="widget"></div><div class="widget"></div>'
      );
      const loader = vi.fn(() => Promise.resolve(widget));
      const callback = vi.fn();
      new LazyModule({ callback, loader, trigger: '.widget' }).init();

      observer().intersect(first, second);
      await settle();

      expect(loader).toHaveBeenCalledTimes(1);
      expect(callback.mock.calls).toEqual([
        [widget, first],
        [widget, second],
      ]);
    });

    it('runs the callback again on the next intersection of a trigger it failed for', async () => {
      const [first] = render('<div class="widget"></div>');
      const loader = vi.fn(() => Promise.resolve(widget));
      const callback = vi
        .fn()
        .mockRejectedValueOnce(new Error('not ready'))
        .mockResolvedValue(undefined);
      new LazyModule({
        callback,
        loader,
        onError: () => undefined,
        trigger: '.widget',
      }).init();

      observer().intersect(first);
      await settle();
      observer().intersect(first);
      await settle();

      expect(loader).toHaveBeenCalledTimes(1);
      expect(callback).toHaveBeenCalledTimes(2);
    });

    it('watches the viewport by default', () => {
      render('<div class="widget"></div>');
      new LazyModule({
        loader: () => Promise.resolve(widget),
        trigger: '.widget',
      }).init();

      expect(observer().options?.root).toBeNull();
    });
  });

  describe('when an option is given as undefined', () => {
    it('keeps the default interaction', async () => {
      const [el] = render('<div class="widget"></div>');
      const loader = vi.fn(() => Promise.resolve(widget));
      new LazyModule({
        loader,
        on: undefined,
        trigger: '.widget',
        when: undefined,
      }).init();

      observer().intersect(el);
      await settle();

      expect(loader).toHaveBeenCalledTimes(1);
    });
  });

  describe('load', () => {
    it('loads the module and runs the callback for every trigger without waiting for them', async () => {
      const [first, second] = render(
        '<div class="widget"></div><div class="widget"></div>'
      );
      const loader = vi.fn(() => Promise.resolve(widget));
      const callback = vi.fn();
      const module = new LazyModule({ callback, loader, trigger: '.widget' });

      await module.load();
      await module.load();

      expect(loader).toHaveBeenCalledTimes(1);
      expect(callback.mock.calls).toEqual([
        [widget, first],
        [widget, second],
      ]);
    });

    it('does not run the callback again for a trigger that already scrolled into view', async () => {
      const [first, second] = render(
        '<div class="widget"></div><div class="widget"></div>'
      );
      const callback = vi.fn();
      const module = new LazyModule({
        callback,
        loader: () => Promise.resolve(widget),
        trigger: '.widget',
      });
      module.init();
      observer().intersect(first);
      await settle();

      await module.load();
      observer().intersect(second);
      await settle();

      expect(callback.mock.calls).toEqual([
        [widget, first],
        [widget, second],
      ]);
    });

    it('passes the modules of a list of loaders to the callback, in order', async () => {
      const [el] = render('<div class="widget"></div>');
      const callback = vi.fn();
      const module = new LazyModule({
        callback,
        loader: [
          () => Promise.resolve('core'),
          () => Promise.resolve('plugin'),
        ],
        trigger: '.widget',
      });

      await module.load();

      expect(callback.mock.calls).toEqual([[['core', 'plugin'], el]]);
    });

    it('rejects a module name given instead of a loader function', async () => {
      render('<div class="widget"></div>');
      const module = new LazyModule({
        loader: 'my-module' as unknown as () => Promise<unknown>,
        trigger: '.widget',
      });

      await expect(module.load()).rejects.toThrow('Invalid loader type');
    });

    it('rejects with the failure of the loader', async () => {
      render('<div class="widget"></div>');
      const failure = new Error('offline');
      const module = new LazyModule({
        loader: () => Promise.reject(failure),
        trigger: '.widget',
      });

      await expect(module.load()).rejects.toBe(failure);
    });
  });

  describe('when the module is loaded by a click', () => {
    it.each(['pointerdown', 'mouseenter', 'focusin'])(
      'fetches the module on %s without running the callback, then runs it on the click',
      async (type) => {
        const [el] = render('<div class="widget"></div>');
        const loader = vi.fn(() => Promise.resolve(widget));
        const callback = vi.fn();
        new LazyModule({
          callback,
          loader,
          on: 'click',
          trigger: '.widget',
        }).init();

        el.dispatchEvent(new Event(type));
        await settle();

        expect(loader).toHaveBeenCalledTimes(1);
        expect(callback).not.toHaveBeenCalled();

        el.click();
        await settle();

        expect(loader).toHaveBeenCalledTimes(1);
        expect(callback).toHaveBeenCalledWith(widget, el);
      }
    );

    it('fetches the module again on the click when fetching it ahead failed', async () => {
      const [el] = render('<div class="widget"></div>');
      const loader = vi
        .fn()
        .mockRejectedValueOnce(new Error('offline'))
        .mockResolvedValue(widget);
      const callback = vi.fn();
      const onError = vi.fn();
      new LazyModule({
        callback,
        loader,
        on: 'click',
        onError,
        trigger: '.widget',
      }).init();

      el.dispatchEvent(new MouseEvent('mouseenter'));
      await settle();
      expect(onError).toHaveBeenCalledTimes(1);

      el.click();
      await settle();

      expect(loader).toHaveBeenCalledTimes(2);
      expect(callback).toHaveBeenCalledWith(widget, el);
    });

    it('leaves no unhandled rejection when fetching ahead fails without onError', async () => {
      const [el] = render('<div class="widget"></div>');
      // Vitest fails the run on an unhandled rejection.
      const loader = vi.fn(() => Promise.reject(new Error('offline')));
      new LazyModule({
        loader,
        on: 'click',
        trigger: '.widget',
      }).init();

      el.dispatchEvent(new MouseEvent('mouseenter'));
      await settle();
      await settle();

      expect(loader).toHaveBeenCalledTimes(1);
    });
    it('gives the click back to the page with the details of the original', async () => {
      const [el] = render('<div class="widget"></div>');
      const clicks: MouseEvent[] = [];
      new LazyModule({
        callback: (_module, widgetEl) => {
          widgetEl.addEventListener('click', (e) =>
            clicks.push(e as MouseEvent)
          );
        },
        loader: () => Promise.resolve(widget),
        on: 'click',
        trigger: '.widget',
      }).init();

      el.dispatchEvent(
        new MouseEvent('click', { bubbles: true, clientX: 12, ctrlKey: true })
      );
      await settle();

      expect(clicks).toHaveLength(1);
      expect(clicks[0]).toBeInstanceOf(MouseEvent);
      expect(clicks[0].clientX).toBe(12);
      expect(clicks[0].ctrlKey).toBe(true);
    });
  });

  describe('when a trigger is hovered', () => {
    it('does not reload the module nor rerun the callback on a second hover', async () => {
      const [el] = render('<div class="widget"></div>');
      const loader = vi.fn(() => Promise.resolve(widget));
      const callback = vi.fn();
      new LazyModule({
        callback,
        loader,
        on: 'hover',
        trigger: '.widget',
      }).init();

      el.dispatchEvent(new MouseEvent('mouseenter'));
      await settle();
      el.dispatchEvent(new MouseEvent('mouseenter'));
      await settle();

      expect(loader).toHaveBeenCalledTimes(1);
      expect(callback).toHaveBeenCalledTimes(1);
    });
  });

  describe('when a trigger takes the focus in hover mode', () => {
    it('loads the module and runs the callback', async () => {
      const [el] = render('<a class="widget" href="#"></a>');
      const loader = vi.fn(() => Promise.resolve(widget));
      const callback = vi.fn();
      new LazyModule({
        callback,
        loader,
        on: 'hover',
        trigger: '.widget',
      }).init();

      el.focus();
      await settle();

      expect(loader).toHaveBeenCalledTimes(1);
      expect(callback.mock.calls).toEqual([[widget, el]]);
    });
  });

  describe('when a trigger is touched in hover mode', () => {
    it('loads the module and runs the callback', async () => {
      const [el] = render('<div class="widget"></div>');
      const loader = vi.fn(() => Promise.resolve(widget));
      const callback = vi.fn();
      new LazyModule({
        callback,
        loader,
        on: 'hover',
        trigger: '.widget',
      }).init();

      el.dispatchEvent(new Event('touchstart', { bubbles: true }));
      await settle();

      expect(loader).toHaveBeenCalledTimes(1);
      expect(callback.mock.calls).toEqual([[widget, el]]);
    });
  });

  describe('when loading failed', () => {
    it('loads the module again on the next hover', async () => {
      const [el] = render('<div class="widget"></div>');
      const loader = vi
        .fn<() => Promise<typeof widget>>()
        .mockRejectedValueOnce(new Error('offline'))
        .mockResolvedValue(widget);
      const callback = vi.fn();
      const onError = vi.fn();
      new LazyModule({
        callback,
        loader,
        on: 'hover',
        onError,
        trigger: '.widget',
      }).init();

      el.dispatchEvent(new MouseEvent('mouseenter'));
      await settle();
      el.dispatchEvent(new MouseEvent('mouseenter'));
      await settle();

      expect(loader).toHaveBeenCalledTimes(2);
      expect(callback.mock.calls).toEqual([[widget, el]]);
    });
  });

  describe('when triggers are clicked while the module is still loading', () => {
    it('loads the module once', async () => {
      const [first, second] = render(
        '<div class="widget"></div><div class="widget"></div>'
      );
      let finishLoading!: (module: typeof widget) => void;
      const loader = vi.fn(
        () => new Promise<typeof widget>((resolve) => (finishLoading = resolve))
      );
      new LazyModule({ loader, on: 'click', trigger: '.widget' }).init();

      first.click();
      second.click();
      await settle();
      finishLoading(widget);
      await settle();

      expect(loader).toHaveBeenCalledTimes(1);
    });
  });

  describe('when modules depend on another module', () => {
    it('loads the shared dependency once', async () => {
      const [el] = render('<div class="widget"></div>');
      const dependencyLoader = vi.fn(() => Promise.resolve('dependency'));
      const dependency = new LazyModule({
        loader: dependencyLoader,
        trigger: '.dependency',
      });
      const options = {
        dependsOn: dependency,
        on: 'click',
        trigger: '.widget',
      } as const;
      const loaders = [
        vi.fn(() => Promise.resolve('a')),
        vi.fn(() => Promise.resolve('b')),
      ];
      loaders.forEach((loader) =>
        new LazyModule({ ...options, loader }).init()
      );

      el.click();
      await settle();

      expect(dependencyLoader).toHaveBeenCalledTimes(1);
      expect(loaders[0]).toHaveBeenCalledTimes(1);
      expect(loaders[1]).toHaveBeenCalledTimes(1);
    });

    it('waits for the callback of the dependency before loading the dependent module', async () => {
      const [el] = render(
        '<div class="widget"></div><div class="dependency"></div>'
      );
      let finishCallback!: () => void;
      const dependency = new LazyModule({
        callback: () =>
          new Promise<void>((resolve) => (finishCallback = resolve)),
        loader: () => Promise.resolve('dependency'),
        trigger: '.dependency',
      });
      const loader = vi.fn(() => Promise.resolve(widget));
      new LazyModule({
        dependsOn: dependency,
        loader,
        on: 'click',
        trigger: '.widget',
      }).init();

      el.click();
      await settle();
      expect(loader).not.toHaveBeenCalled();

      finishCallback();
      await settle();
      expect(loader).toHaveBeenCalledTimes(1);
    });
  });

  describe('when loading fails and onError is set', () => {
    const failure = new Error('failure');

    it('reports a failing loader', async () => {
      const [el] = render('<div class="widget"></div>');
      const onError = vi.fn();
      const loader = () => Promise.reject(failure);
      new LazyModule({
        loader,
        on: 'hover',
        onError,
        trigger: '.widget',
      }).init();

      el.dispatchEvent(new MouseEvent('mouseenter'));
      await settle();

      expect(onError.mock.calls).toEqual([[failure]]);
    });

    it('reports a failing dependency', async () => {
      const [el] = render('<div class="widget"></div>');
      const onError = vi.fn();
      const dependency = new LazyModule({
        loader: () => Promise.reject(failure),
        trigger: '.dependency',
      });
      const loader = vi.fn(() => Promise.resolve(widget));
      new LazyModule({
        dependsOn: dependency,
        loader,
        on: 'click',
        onError,
        trigger: '.widget',
      }).init();

      el.click();
      await settle();

      expect(onError.mock.calls).toEqual([[failure]]);
      expect(loader).not.toHaveBeenCalled();
    });

    it('reports a callback that throws', async () => {
      const [el] = render('<div class="widget"></div>');
      const onError = vi.fn();
      const callback = () => {
        throw failure;
      };
      new LazyModule({
        callback,
        loader: () => Promise.resolve(widget),
        onError,
        trigger: '.widget',
      }).init();

      observer().intersect(el);
      await settle();

      expect(onError.mock.calls).toEqual([[failure]]);
    });

    it('reports a callback that rejects', async () => {
      render('<div class="widget"></div>');
      const onError = vi.fn();
      const callback = () => Promise.reject(failure);
      new LazyModule({
        callback,
        loader: () => Promise.resolve(widget),
        onError,
        trigger: '.widget',
        when: 'idle',
      }).init();

      runIdle();
      await settle();

      expect(onError.mock.calls).toEqual([[failure]]);
    });
  });

  describe('destroy', () => {
    const setup = (config: {
      on?: 'scroll' | 'click' | 'hover';
      when?: 'interact' | 'idle' | 'immediate';
    }) => {
      const [el] = render('<div class="widget"></div>');
      const loader = vi.fn(() => Promise.resolve(widget));
      const module = new LazyModule({ ...config, loader, trigger: '.widget' });
      module.init();
      return { el, loader, module };
    };

    it('stops loading the module when a trigger scrolls into view', async () => {
      const { el, loader, module } = setup({ on: 'scroll' });
      const scroll = observer();

      module.destroy();
      scroll.intersect(el);
      await settle();

      expect(loader).not.toHaveBeenCalled();
    });

    it('stops loading the module when the browser is idle', async () => {
      const { loader, module } = setup({ when: 'idle' });

      module.destroy();
      runIdle();
      await settle();

      expect(loader).not.toHaveBeenCalled();
    });

    it('stops loading the module when a trigger is clicked', async () => {
      const { el, loader, module } = setup({ on: 'click' });

      module.destroy();
      el.click();
      await settle();

      expect(loader).not.toHaveBeenCalled();
    });

    it('stops fetching the module ahead of a click', async () => {
      const { el, loader, module } = setup({ on: 'click' });

      module.destroy();
      el.dispatchEvent(new MouseEvent('mouseenter'));
      el.dispatchEvent(new Event('pointerdown'));
      await settle();

      expect(loader).not.toHaveBeenCalled();
    });

    it('stops loading the module when a trigger is hovered', async () => {
      const { el, loader, module } = setup({ on: 'hover' });

      module.destroy();
      el.dispatchEvent(new MouseEvent('mouseenter'));
      await settle();

      expect(loader).not.toHaveBeenCalled();
    });

    it('can be called once the module is loaded', async () => {
      const { el, loader, module } = setup({ on: 'click' });
      el.click();
      await settle();

      expect(() => module.destroy()).not.toThrow();
      expect(loader).toHaveBeenCalledTimes(1);
    });

    it('can be called before init', () => {
      render('<div class="widget"></div>');
      const module = new LazyModule({
        loader: () => Promise.resolve(widget),
        trigger: '.widget',
      });

      expect(() => module.destroy()).not.toThrow();
    });
  });
});
