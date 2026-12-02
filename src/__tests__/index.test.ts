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
    new LazyModule({ callback, loader, on: 'click', trigger: '.widget' }).init();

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
      new LazyModule({ lazy: false, loader, trigger: '.widget' }).init();

      runIdle();
      await settle();

      expect(loader).not.toHaveBeenCalled();
    });
  });

  describe('when no trigger is given', () => {
    it('loads the module when the browser is idle', async () => {
      const loader = vi.fn(() => Promise.resolve(widget));
      new LazyModule({ lazy: false, loader }).init();

      runIdle();
      await settle();

      expect(loader).toHaveBeenCalledTimes(1);
    });
  });

  describe('when triggers scroll into view', () => {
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
  });

  describe('when a trigger is hovered', () => {
    it('does not reload the module nor rerun the callback on a second hover', async () => {
      const [el] = render('<div class="widget"></div>');
      const loader = vi.fn(() => Promise.resolve(widget));
      const callback = vi.fn();
      new LazyModule({ callback, loader, on: 'hover', trigger: '.widget' }).init();

      el.dispatchEvent(new MouseEvent('mouseenter'));
      await settle();
      el.dispatchEvent(new MouseEvent('mouseenter'));
      await settle();

      expect(loader).toHaveBeenCalledTimes(1);
      expect(callback).toHaveBeenCalledTimes(1);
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
      new LazyModule({ callback, loader, on: 'hover', onError, trigger: '.widget' }).init();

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
      const dependency = new LazyModule({ loader: dependencyLoader });
      const options = { dependsOn: dependency, on: 'click', trigger: '.widget' } as const;
      const loaders = [vi.fn(() => Promise.resolve('a')), vi.fn(() => Promise.resolve('b'))];
      loaders.forEach((loader) => new LazyModule({ ...options, loader }).init());

      el.click();
      await settle();

      expect(dependencyLoader).toHaveBeenCalledTimes(1);
      expect(loaders[0]).toHaveBeenCalledTimes(1);
      expect(loaders[1]).toHaveBeenCalledTimes(1);
    });

    it('waits for the callback of the dependency before loading the dependent module', async () => {
      const [el] = render('<div class="widget"></div><div class="dependency"></div>');
      let finishCallback!: () => void;
      const dependency = new LazyModule({
        callback: () => new Promise<void>((resolve) => (finishCallback = resolve)),
        loader: () => Promise.resolve('dependency'),
        trigger: '.dependency',
      });
      const loader = vi.fn(() => Promise.resolve(widget));
      new LazyModule({ dependsOn: dependency, loader, on: 'click', trigger: '.widget' }).init();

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
      new LazyModule({ loader, on: 'hover', onError, trigger: '.widget' }).init();

      el.dispatchEvent(new MouseEvent('mouseenter'));
      await settle();

      expect(onError.mock.calls).toEqual([[failure]]);
    });

    it('reports a failing dependency', async () => {
      const [el] = render('<div class="widget"></div>');
      const onError = vi.fn();
      const dependency = new LazyModule({ loader: () => Promise.reject(failure) });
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
      new LazyModule({ callback, loader: () => Promise.resolve(widget), onError, trigger: '.widget' }).init();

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
        lazy: false,
        loader: () => Promise.resolve(widget),
        onError,
        trigger: '.widget',
      }).init();

      runIdle();
      await settle();

      expect(onError.mock.calls).toEqual([[failure]]);
    });
  });

  describe('destroy', () => {
    const setup = (config: { lazy?: boolean; on?: 'scroll' | 'click' | 'hover' }) => {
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
      const { loader, module } = setup({ lazy: false });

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
      const module = new LazyModule({ loader: () => Promise.resolve(widget), trigger: '.widget' });

      expect(() => module.destroy()).not.toThrow();
    });
  });
});
