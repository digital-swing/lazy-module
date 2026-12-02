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

Then import it as a esm package in your app :

```js
import  { LazyModule } from '@digital-swing/lazy-module';
```

## 🛠️ Usage

### Simple

```js
const moduleLoader = new LazyModule({
  trigger: '.trigger',
  loader: () => import('my-module'),
});

moduleLoader.init()
```

This will load the `my-module` module when a `.trigger` element enters into view.

Nothing is loaded when the trigger matches no element, so the same code can run on every page.

### With custom parameters

```js
const moduleLoader = new LazyModule({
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
  observerOptions:{
    root: document.querySelector('body'),
    rootMargin: '200px',
    thresholds: 0.0,
    }
});

moduleLoader.init()
```

### Loading and callback guarantees

- The loader and its dependencies run once per instance, however many elements trigger it and however often.
- The callback runs once per trigger element and is awaited. On `scroll`, the first visible element triggers the callback for all of them.
- `click` and `hover` listeners are removed once the module has loaded. A load that failed can be triggered again.

### Handling errors

`onError` receives whatever a loader or a dependency rejected with, and whatever the callback threw. A callback failing on one element does not prevent it from running on the others. Without `onError`, failures surface as unhandled promise rejections.

```js
const moduleLoader = new LazyModule({
  trigger: '[data-widget]',
  loader: () => import('./widget'),
  callback: (module, el) => module.default(el),
  onError: (error) => console.error('widget', error),
});

moduleLoader.init()
```

### Cleaning up

`destroy()` disconnects the observer and removes the pending listeners. Call it when the trigger elements leave the page without a full reload. It is safe to call at any time; a load already in flight completes, but its callback is not run. A destroyed instance cannot be restarted: create a new one for the new elements.

```js
const moduleLoader = new LazyModule({
  trigger: container.querySelectorAll('[data-widget]'),
  loader: () => import('./widget'),
});

moduleLoader.init()

// later, when the container is replaced
moduleLoader.destroy()
```

## 💬 Changelog

Please [see the CHANGELOG](https://github.com/digital-swing/ripple/blob/main/CHANGELOG.md) for more information about what has changed recently.

## 🐛 Testing

```console
npm test
```

[See the full API in the docs](https://digital-swing.github.io/lazy-module/types/types/LazyModuleConfig.html).

## 🌍 Contributing

Please [see CONTRIBUTING](https://github.com/digital-swing/lazy-module/blob/main/CONTRIBUTING.md) for details.

## 🔒 Security

If you discover any security related issues, please email lucas@digital-swing.com instead of using the issue tracker.

## 👥 Credits

[Lucas Demea](https://github.com/LucasDemea)

## 🗒 Roadmap

- Run callback in a service worker
