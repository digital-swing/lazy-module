import { IntersectionObserverMock } from '../__mocks__/intersectionObserverMock';
import { LazyModule } from '../index';

const loaded = { default: { name: 'MockedModule' } };
const flush = () => new Promise((resolve) => setTimeout(resolve, 0));
const nodes = () => document.querySelectorAll<HTMLElement>('.test');
const elements = () => Array.from(nodes());
const observer = () => IntersectionObserverMock.instances[0];

describe('LazyModule', () => {
  const mockLoader = vi.fn(() => Promise.resolve(loaded));
  const mockCallback = vi.fn();

  beforeEach(() => {
    document.body.innerHTML =
      '<div id="app">' +
      '<div class="test"><h1>One</h1></div>' +
      '<div class="test"><h1>Two</h1></div>' +
      '<div class="test"><h1>Three</h1></div>' +
      '</div>';
    IntersectionObserverMock.instances = [];
    vi.clearAllMocks();
    mockLoader.mockImplementation(() => Promise.resolve(loaded));
  });

  afterEach(() => {
    Reflect.deleteProperty(window, 'requestIdleCallback');
    Reflect.deleteProperty(window, 'cancelIdleCallback');
  });

  const stubIdle = () => {
    const pending = new Map<number, () => void>();
    window.requestIdleCallback = vi.fn((cb: IdleRequestCallback) => {
      const handle = pending.size + 1;
      pending.set(handle, () => cb({} as IdleDeadline));
      return handle;
    });
    window.cancelIdleCallback = vi.fn((handle: number) => {
      pending.delete(handle);
    });
    return () => pending.forEach((run) => run());
  };

  describe('click', () => {
    it('imports the module and runs the callback once per trigger element', async () => {
      new LazyModule({
        callback: mockCallback,
        loader: mockLoader,
        on: 'click',
        trigger: '.test',
      }).init();
      const [first, second, third] = elements();

      first.click();
      await flush();

      expect(mockLoader).toHaveBeenCalledTimes(1);
      expect(mockCallback).toHaveBeenCalledTimes(3);
      expect(mockCallback).toHaveBeenCalledWith(loaded, first);
      expect(mockCallback).toHaveBeenCalledWith(loaded, second);
      expect(mockCallback).toHaveBeenCalledWith(loaded, third);
    });

    it('replays the click once the module is loaded, then stops listening', async () => {
      const onClick = vi.fn();
      new LazyModule({
        callback: (_module, el) => el.addEventListener('click', onClick),
        loader: mockLoader,
        on: 'click',
        trigger: '.test',
      }).init();
      const [first, second] = elements();

      first.click();
      await flush();
      expect(onClick).toHaveBeenCalledTimes(1);

      second.click();
      await flush();
      expect(onClick).toHaveBeenCalledTimes(2);
      expect(mockLoader).toHaveBeenCalledTimes(1);
    });
  });

  describe('scroll', () => {
    it('loads once and runs the callback once per element when several intersect in one batch', async () => {
      new LazyModule({
        callback: mockCallback,
        loader: mockLoader,
        trigger: '.test',
      }).init();

      expect(observer().observe).toHaveBeenCalledTimes(3);
      observer().intersect();
      await flush();

      expect(mockLoader).toHaveBeenCalledTimes(1);
      expect(mockCallback).toHaveBeenCalledTimes(3);
      expect(observer().disconnect).toHaveBeenCalled();
    });

    it('awaits an asynchronous callback', async () => {
      const steps: string[] = [];
      const module = new LazyModule({
        callback: async () => {
          await flush();
          steps.push('callback');
        },
        loader: mockLoader,
        trigger: '.test',
      });

      await module._loadModule();
      steps.push('loaded');

      expect(steps).toEqual(['callback', 'callback', 'callback', 'loaded']);
    });
  });

  describe('hover', () => {
    it('neither reloads nor re-runs the callback on a second mouseenter', async () => {
      new LazyModule({
        callback: mockCallback,
        loader: mockLoader,
        on: 'hover',
        trigger: '.test',
      }).init();
      const [first, second] = elements();

      first.dispatchEvent(new Event('mouseenter'));
      first.dispatchEvent(new Event('mouseenter'));
      await flush();
      first.dispatchEvent(new Event('mouseenter'));
      second.dispatchEvent(new Event('mouseenter'));
      await flush();

      expect(mockLoader).toHaveBeenCalledTimes(1);
      expect(mockCallback).toHaveBeenCalledTimes(3);
    });

    it('retries on the next mouseenter after a failed load', async () => {
      const onError = vi.fn();
      mockLoader.mockImplementationOnce(() =>
        Promise.reject(new Error('offline'))
      );
      new LazyModule({
        callback: mockCallback,
        loader: mockLoader,
        on: 'hover',
        onError,
        trigger: '.test',
      }).init();
      const [first] = elements();

      first.dispatchEvent(new Event('mouseenter'));
      await flush();
      expect(mockCallback).not.toHaveBeenCalled();

      first.dispatchEvent(new Event('mouseenter'));
      await flush();

      expect(onError).toHaveBeenCalledTimes(1);
      expect(mockLoader).toHaveBeenCalledTimes(2);
      expect(mockCallback).toHaveBeenCalledTimes(3);
    });
  });

  describe('empty trigger', () => {
    it('never loads with lazy: true', async () => {
      new LazyModule({ loader: mockLoader, trigger: '.missing' }).init();
      await flush();

      expect(IntersectionObserverMock.instances).toHaveLength(0);
      expect(mockLoader).not.toHaveBeenCalled();
    });

    it('never loads with lazy: false', async () => {
      const runIdle = stubIdle();
      new LazyModule({
        lazy: false,
        loader: mockLoader,
        trigger: document.querySelectorAll('.missing'),
      }).init();
      runIdle();
      await flush();

      expect(window.requestIdleCallback).not.toHaveBeenCalled();
      expect(mockLoader).not.toHaveBeenCalled();
    });

    it('still loads when idle if no trigger was given at all', async () => {
      const runIdle = stubIdle();
      new LazyModule({ lazy: false, loader: mockLoader }).init();
      runIdle();
      await flush();

      expect(mockLoader).toHaveBeenCalledTimes(1);
    });
  });

  describe('onError', () => {
    it('receives a rejected loader', async () => {
      const error = new Error('loader');
      const onError = vi.fn();
      new LazyModule({
        callback: mockCallback,
        loader: () => Promise.reject(error),
        onError,
        trigger: '.test',
      }).init();

      observer().intersect();
      await flush();

      expect(onError).toHaveBeenCalledTimes(1);
      expect(onError).toHaveBeenCalledWith(error);
      expect(mockCallback).not.toHaveBeenCalled();
    });

    it('receives a rejected dependency', async () => {
      const error = new Error('dependency');
      const onError = vi.fn();
      const dependency = new LazyModule({
        loader: () => Promise.reject(error),
      });
      new LazyModule({
        dependsOn: dependency,
        loader: mockLoader,
        onError,
        trigger: '.test',
      }).init();

      observer().intersect();
      await flush();

      expect(onError).toHaveBeenCalledTimes(1);
      expect(onError).toHaveBeenCalledWith(error);
      expect(mockLoader).not.toHaveBeenCalled();
    });

    it('receives each throwing callback, synchronous or not, and still runs the others', async () => {
      const onError = vi.fn();
      const [first, second] = elements();
      const callback = vi.fn((_module: typeof loaded, el: HTMLElement) => {
        if (el === first) {
          throw new Error('sync');
        }
        if (el === second) {
          return Promise.reject(new Error('async'));
        }
      });
      new LazyModule({
        callback,
        loader: mockLoader,
        onError,
        trigger: nodes(),
      }).init();

      observer().intersect();
      await flush();

      expect(callback).toHaveBeenCalledTimes(3);
      expect(onError).toHaveBeenCalledTimes(2);
      expect(onError).toHaveBeenCalledWith(new Error('sync'));
      expect(onError).toHaveBeenCalledWith(new Error('async'));
    });
  });

  describe('dependsOn', () => {
    it('loads a shared dependency once, before the modules that need it', async () => {
      const order: string[] = [];
      const dependency = new LazyModule({
        loader: async () => {
          order.push('dependency');
        },
      });
      const make = (name: string) =>
        new LazyModule({
          dependsOn: [dependency],
          loader: async () => {
            order.push(name);
          },
        });

      await Promise.all([make('a')._loadModule(), make('b')._loadModule()]);

      expect(order).toEqual(['dependency', 'a', 'b']);
    });
  });

  describe('destroy', () => {
    it('disconnects the observer, so nothing loads afterwards', async () => {
      const module = new LazyModule({ loader: mockLoader, trigger: '.test' });
      module.init();
      module.destroy();

      expect(observer().disconnect).toHaveBeenCalled();
      expect(observer().observed).toHaveLength(0);
      module.init();
      await flush();
      expect(IntersectionObserverMock.instances).toHaveLength(1);
      expect(mockLoader).not.toHaveBeenCalled();
    });

    it.each(['click', 'hover'] as const)('removes %s listeners', async (on) => {
      const module = new LazyModule({
        loader: mockLoader,
        on,
        trigger: '.test',
      });
      module.init();
      module.destroy();

      elements().forEach((el) => {
        el.click();
        el.dispatchEvent(new Event('mouseenter'));
      });
      await flush();

      expect(mockLoader).not.toHaveBeenCalled();
    });

    it('cancels a pending idle load', async () => {
      const runIdle = stubIdle();
      const module = new LazyModule({
        lazy: false,
        loader: mockLoader,
        trigger: '.test',
      });
      module.init();
      module.destroy();
      runIdle();
      await flush();

      expect(window.cancelIdleCallback).toHaveBeenCalledTimes(1);
      expect(mockLoader).not.toHaveBeenCalled();
    });

    it('skips the callback of a load already in flight', async () => {
      const module = new LazyModule({
        callback: mockCallback,
        loader: mockLoader,
        trigger: '.test',
      });
      module.init();
      observer().intersect();
      module.destroy();
      await flush();

      expect(mockLoader).toHaveBeenCalledTimes(1);
      expect(mockCallback).not.toHaveBeenCalled();
    });

    it('is safe before init, twice, and after loading', async () => {
      const module = new LazyModule({ loader: mockLoader, trigger: '.test' });
      module.destroy();
      module.destroy();
      module.init();

      const other = new LazyModule({ loader: mockLoader, trigger: '.test' });
      await other._loadModule();
      expect(() => other.destroy()).not.toThrow();
      expect(IntersectionObserverMock.instances).toHaveLength(0);
    });
  });
});
