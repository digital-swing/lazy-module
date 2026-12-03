# lazy-module

<div align="center">

![Typescript](https://shields.io/badge/TypeScript-3178C6?logo=TypeScript&logoColor=FFF&style=flat-square) ![Gzip](https://img.shields.io/bundlephobia/minzip/@digital-swing/lazy-module?color=green&label=gzipped&style=flat-square) ![Coverage Badge](https://img.shields.io/endpoint?url=https://gist.githubusercontent.com/LucasDemea/47afa2dca4215d90df6248220a886a3e/raw/lazy-module__heads_main.json&style=flat-square)
[![CI Status](https://github.com/digital-swing/lazy-module/actions/workflows/test.yml/badge.svg)](https://github.com/digital-swing/lazy-module/actions/workflows/test.yml)

🚀 Reduce initial page load time by asynchronously loading modules, only when they are required. 🚀

</div>

## 📥 Installation

@digital-swing/lazy-module is available as a npm package.

### npm

```console
npm install @digital-swing/lazy-module
```

### yarn

```console
yarn add @digital-swing/lazy-module
```

### pnpm

```console
pnpm add @digital-swing/lazy-module
```

Then import it in your app:

```js
import { LazyModule } from '@digital-swing/lazy-module';
```

The package ships an ES module and a CommonJS build, with their TypeScript declarations. It has no dependency.

## 🛠️ Usage

### Simple

```js
const gallery = new LazyModule({
  trigger: '.gallery',
  loader: () => import('./gallery'),
  callback: ({ Gallery }, el) => new Gallery(el),
});

gallery.init();
```

Nothing is watched until `init()` is called. The `./gallery` module is loaded when the first `.gallery` element enters the viewport. The callback then runs for each `.gallery` element when that element enters the viewport, once per element.

`loader` is a function that returns a promise, or a list of such functions; the callback then receives the list of modules, in the same order. A module name such as `loader: 'my-module'` is not supported: a bundler cannot follow it.

### With custom parameters

```js
const swiper = new LazyModule({
  trigger: '.swiper',
  loader: () => import('swiper'),
  callback: ({ Swiper }, el) => new Swiper(el),
});

const navigation = new LazyModule({
  trigger: '.swiper-button-next, .swiper-button-prev',
  loader: () => {
    import('swiper/css/navigation');
    return import('swiper' /* webpackChunkName: "swiper" */);
  },
  callback: (ImportedModule, el) => {
    ImportedModule.Swiper.use(ImportedModule.Navigation);
    el.closest('.swiper').swiper.update();
  },
  on: 'scroll',
  dependsOn: [swiper],
  observerOptions: {
    rootMargin: '200px',
    threshold: 0.0,
  },
});

swiper.init();
navigation.init();
```

### Options

| Option | Type | Default | |
| --- | --- | --- | --- |
| `trigger` | `string \| NodeListOf<Element>` | required | The elements to watch: a CSS selector or a list of elements |
| `loader` | `() => Promise` or a list of them | required | Loads the module |
| `callback` | `(module, element) => void \| Promise<void>` | none | Runs once per trigger, after the module is loaded |
| `when` | `'interact' \| 'idle' \| 'immediate'` | `'interact'` | When the module is loaded |
| `on` | `'scroll' \| 'click' \| 'hover'` | `'scroll'` | The interaction that loads the module in `interact` mode |
| `dependsOn` | `LazyModule \| LazyModule[]` | none | Modules to load first |
| `observerOptions` | `IntersectionObserverInit` | the viewport, no margin, threshold `0` | Options of the observer in `scroll` mode |
| `onError` | `(error) => void` | none | Receives the failure of a dependency, the loader or the callback |

A selector is resolved once, when the instance is created: an element added to the page afterwards is not watched. Create a new instance for it, or pass the elements yourself.

The callback can return a promise: `load()` and the modules that depend on this one wait for it.

### Choosing when to load

`when` says when the module is loaded:

| `when` | The module is loaded |
| --- | --- |
| `'interact'` (default) | on the interaction named by `on` |
| `'idle'` | as soon as the browser is idle |
| `'immediate'` | as soon as `init()` is called |

`on` is only read in `interact` mode:

| `on` | The callback runs |
| --- | --- |
| `'scroll'` (default) | for each trigger, when that trigger enters the viewport |
| `'click'` | for every trigger, at the first click on one of them; the click is then dispatched again, with the coordinates, button and modifier keys of the original. The module itself is fetched ahead, without running the callback, as soon as the pointer enters or presses a trigger or a trigger takes the focus |
| `'hover'` | for every trigger, when the pointer first enters one of them, or when one of them is focused or touched |

`idle` uses `requestIdleCallback`, with a 2 second timeout so that a busy page still loads the module, and, in the browsers that do not have it (Safari), waits for the page's `load` event, within the same 2 seconds. In `idle` and `immediate` modes the callback runs for every trigger. Whatever the mode, nothing is loaded when the trigger matches no element.

### Loading on demand

`load()` loads the module without waiting for a trigger, and runs the callback for every trigger it has not run for yet. It returns a promise that resolves when everything is done and rejects with the failure otherwise. This is what `dependsOn` calls on each dependency.

```js
await gallery.load();
```

### Dependencies

`dependsOn` names the modules that must be ready first. Before its own loader runs, a module loads each dependency and waits for its callback to have run for all of its triggers.

```js
const map = new LazyModule({
  trigger: '.map',
  loader: () => import('./map'),
  callback: ({ createMap }, el) => createMap(el),
});

const markers = new LazyModule({
  trigger: '.map-marker',
  loader: () => import('./markers'),
  callback: ({ addMarker }, el) => addMarker(el),
  dependsOn: map,
});

markers.init();
```

A dependency does not need `init()`: call it only if the dependency must also load on its own trigger. A dependency whose trigger matches no element is still loaded by its dependents; its callback then has nothing to run for.

### Handling errors

`onError` receives whatever a dependency, the loader or the callback threw or rejected with. When it is set, the failure no longer surfaces as an unhandled promise rejection.

```js
const gallery = new LazyModule({
  trigger: '.gallery',
  loader: () => import('./gallery'),
  callback: ({ Gallery }, el) => new Gallery(el),
  onError: (error) => {
    console.error('The gallery could not be loaded', error);
  },
});

gallery.init();
```

The module is loaded once per instance. A failure is forgotten: the next hover, the next time the trigger enters the viewport, or a click on a trigger that has not been clicked yet, tries again.

### Stopping

`destroy()` disconnects the observer and removes the event listeners, so the triggers no longer load the module. Call it when the triggers leave the page, for instance on a page transition. It is safe to call before or after the module has loaded.

```js
gallery.destroy();
```

Once the callback has run for every trigger, the instance stops watching by itself.

### TypeScript

The module given to the callback is typed from the loader. With a list of loaders, it is a tuple in the same order.

```ts
new LazyModule({
  trigger: '.chart',
  loader: [() => import('./chart'), () => import('./theme')],
  callback: ([{ Chart }, { theme }], el) => {
    new Chart(el, theme);
  },
});
```

With a selector, the element is typed as `Element`. Pass the elements to get a narrower type:

```ts
new LazyModule({
  trigger: document.querySelectorAll<HTMLVideoElement>('video[data-src]'),
  loader: () => import('./player'),
  callback: ({ play }, video) => {
    play(video.dataset.src);
  },
});
```

`LazyModuleConfig` is exported for the code that builds the configuration elsewhere.

### Browser support

The `scroll` mode needs `IntersectionObserver`. The other modes only need promises and dynamic `import()`, or whatever your bundler turns it into.

## Migrating from 4.x to 5.0

| 4.x | 5.0 |
| --- | --- |
| `lazy: false` | `when: 'idle'` |
| `lazy: true` | remove it: loading on interaction is the default |
| no `trigger` | `trigger` is required; a module that only serves as a dependency still needs one, and is loaded by its dependents even when it matches no element |
| `module._loadModule()` | `module.load()` |
| `_handleIntersect`, `_handleClick` | private, no replacement |
| `observerOptions.root` defaults to `document` | defaults to `null`, the viewport; pass `root: document` to keep the former behaviour |
| in `scroll` mode, the callback runs for every trigger when the first one enters the viewport | the callback runs for each trigger when that trigger enters the viewport; use `when: 'idle'` or `load()` to run it for all of them at once |
| a callback failing for several triggers is given to `onError` once | `onError` is called once per trigger that failed |
| `module.when = 'idle'`, or any other option changed on the instance | the options are read-only on the instance: give them to the constructor |

`when` was already accepted in 4.x but ignored; it is now honoured, so check the instances that set it.

## 💬 Changelog

Please [see the CHANGELOG](https://github.com/digital-swing/lazy-module/blob/main/CHANGELOG.md) for more information about what has changed recently.

## API

[See the full API in the docs](https://digital-swing.github.io/lazy-module/types/types/LazyModuleConfig.html).

## 🐛 Testing

```console
pnpm install
pnpm test
```

## 🌍 Contributing

Please [see CONTRIBUTING](https://github.com/digital-swing/lazy-module/blob/main/CONTRIBUTING.md) for details.

## 🔒 Security

If you discover any security related issues, please email lucas@digital-swing.com instead of using the issue tracker.

## 👥 Credits

[Lucas Demea](https://github.com/LucasDemea)

## 🗒 Roadmap

- Run callback in a service worker
