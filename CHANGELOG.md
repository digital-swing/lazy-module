# Changelog

## [5.0.1](https://github.com/digital-swing/lazy-module/compare/v5.0.0...v5.0.1) (2026-12-03)


### Fixed

* Give CommonJS consumers their own type declarations ([#888](https://github.com/digital-swing/lazy-module/issues/888)) ([b8bc836](https://github.com/digital-swing/lazy-module/commit/b8bc8367a8c3f0f6fefae0c3031ce532d3a047ae))


### Optimizations

* Fetch the module ahead of a click and bound the idle wait ([#880](https://github.com/digital-swing/lazy-module/issues/880)) ([e458594](https://github.com/digital-swing/lazy-module/commit/e458594aa8a7bf02acd2f8a04f88901ad283336b))
* Wait for the page load in the idle fallback ([#886](https://github.com/digital-swing/lazy-module/issues/886)) ([9446e1b](https://github.com/digital-swing/lazy-module/commit/9446e1bc648ca57cc0a75fb805f7a36a8cb645cc))

## [5.0.0](https://github.com/digital-swing/lazy-module/compare/v4.1.0...v5.0.0) (2026-12-02)


### ⚠ BREAKING CHANGES

* the options are read-only on the instance.
* `onError` is called once per trigger whose callback failed.

### Added

* Keep the details of the click and load on focus and touch ([#877](https://github.com/digital-swing/lazy-module/issues/877)) ([78f1683](https://github.com/digital-swing/lazy-module/commit/78f1683f15a0676bce4ee3cf7982728c82eac717))
* Run the callback per trigger and honour `when` ([#870](https://github.com/digital-swing/lazy-module/issues/870)) ([1058b5d](https://github.com/digital-swing/lazy-module/commit/1058b5d6d834823ad1c17fa64a8147f0c87ea3fa)), closes [#864](https://github.com/digital-swing/lazy-module/issues/864)


### Documentation

* Complete the README ([#875](https://github.com/digital-swing/lazy-module/issues/875)) ([8c379b8](https://github.com/digital-swing/lazy-module/commit/8c379b87570a3ac36c074a7b3e449640edade387))
* Point the changelog link to this repository ([#876](https://github.com/digital-swing/lazy-module/issues/876)) ([b75fb34](https://github.com/digital-swing/lazy-module/commit/b75fb34edfee24d964165d3fc3f867ef525ba21f))

## [4.1.0](https://github.com/digital-swing/lazy-module/compare/v4.0.0...v4.1.0) (2026-12-02)


### Added

* Add onError and destroy ([121fcea](https://github.com/digital-swing/lazy-module/commit/121fcea1a9ef46639ba346b1568f67fe55cddd1b)), closes [#863](https://github.com/digital-swing/lazy-module/issues/863)


### Fixed

* Do not load the module when the trigger matches no element ([121fcea](https://github.com/digital-swing/lazy-module/commit/121fcea1a9ef46639ba346b1568f67fe55cddd1b))
* Load the module and its dependencies once per instance ([121fcea](https://github.com/digital-swing/lazy-module/commit/121fcea1a9ef46639ba346b1568f67fe55cddd1b))
* Remove the click and hover listeners once the module is loaded ([121fcea](https://github.com/digital-swing/lazy-module/commit/121fcea1a9ef46639ba346b1568f67fe55cddd1b))
* Wait for the callback before resolving the loading ([121fcea](https://github.com/digital-swing/lazy-module/commit/121fcea1a9ef46639ba346b1568f67fe55cddd1b))

## [4.0.0](https://github.com/digital-swing/lazy-module/compare/v3.0.0...v4.0.0) (2026-02-12)


### ⚠ BREAKING CHANGES

* loaders can only be passed as function (no more strings)

### Changed

* Loaders can only be passed as function (no more strings) ([65b01c4](https://github.com/digital-swing/lazy-module/commit/65b01c4c92be1f58012ad3d73a81d9c1e0d136b0))

## [3.0.0](https://github.com/digital-swing/lazy-module/compare/v2.1.0...v3.0.0) (2025-10-11)


### ⚠ BREAKING CHANGES

* loaders can only be passed as function (no more strings)

### Changed

* Loaders can only be passed as function (no more strings) ([65b01c4](https://github.com/digital-swing/lazy-module/commit/65b01c4c92be1f58012ad3d73a81d9c1e0d136b0))

## [2.1.0](https://github.com/digital-swing/lazy-module/compare/v2.0.5...v2.1.0) (2023-12-15)


### Features

* accept multiple loader formats : string, promise, promise[] ([5445422](https://github.com/digital-swing/lazy-module/commit/5445422cacff227191f5e4481adcdb3ee58cdd3a))


### Bug Fixes

* fix module loading ([a492f4a](https://github.com/digital-swing/lazy-module/commit/a492f4ad9d3c90bb29145ba05a5aba60442dec68))

## [2.0.5](https://github.com/digital-swing/lazy-module/compare/v2.0.4...v2.0.5) (2023-11-03)


### ⚠ BREAKING CHANGES

* remove loader as a string support

* Release 2.0.5 ([ccbf357](https://github.com/digital-swing/lazy-module/commit/ccbf357d23d59bfa3abd8d6469866d5981eb1e22))


### Added

* Add different trigger types ([67f0030](https://github.com/digital-swing/lazy-module/commit/67f003055ab1f66674b5caf2e825a59d51459597))


### Fixed

* Conditional require optional dependencies ([c21dd15](https://github.com/digital-swing/lazy-module/commit/c21dd15d81610fe9bcbc22f439a61e8d0cb99af5))
* Fix conditional-require import ([4dc7cf5](https://github.com/digital-swing/lazy-module/commit/4dc7cf534b60e824965222c6735c8baffdbf032f))
* Fix threshold setting name ([c401541](https://github.com/digital-swing/lazy-module/commit/c4015412cbe236ff13685736fe44c1973be3eb73))
* Polyfill dynamic imports ([56b4a11](https://github.com/digital-swing/lazy-module/commit/56b4a119179fad32cddf2f2801f27ab991ce094a))
* Require optional-require ([e596901](https://github.com/digital-swing/lazy-module/commit/e596901476aa98b33bca6f44eedc020e26cdb0b0))


### Changed

* Normalize dependencies in constructor ([ff91e9a](https://github.com/digital-swing/lazy-module/commit/ff91e9a1e6e7d317ff238b3b662caf93a7da6a15))
* Refactor types ([379ba0c](https://github.com/digital-swing/lazy-module/commit/379ba0c716f03297c301ab7c38936a3fa4137449))
* Remove loader as a string support ([1c9c9c5](https://github.com/digital-swing/lazy-module/commit/1c9c9c54ea42973b07ace09cd3799044c1b8e63a))


### Documentation

* Add coverage & CI badges ([ea2db74](https://github.com/digital-swing/lazy-module/commit/ea2db74b41d9b4d56894fe5ef66fccd17e2bd7d0))
* Complete readme ([b29ceba](https://github.com/digital-swing/lazy-module/commit/b29ceba734fd2c8a8c2bc122479857f2af7dbec0))
* Fix readme typo ([913e098](https://github.com/digital-swing/lazy-module/commit/913e098c14b5085ba7069ea0377780a64beca7bf))
* Fix wrong url ([aba2f3a](https://github.com/digital-swing/lazy-module/commit/aba2f3a9fc2ce95cfd4d7c886844ec2ff9e70467))
* Update docs ([7f41be6](https://github.com/digital-swing/lazy-module/commit/7f41be6daa9f152cccb26b251f702b129f94462c))

## [2.0.4](https://github.com/digital-swing/lazy-module/compare/v2.0.3...v2.0.4) (2023-11-02)


### Fixed

* Polyfill dynamic imports ([56b4a11](https://github.com/digital-swing/lazy-module/commit/56b4a119179fad32cddf2f2801f27ab991ce094a))

## [2.0.3](https://github.com/digital-swing/lazy-module/compare/v2.0.2...v2.0.3) (2023-07-31)


### Fixed

* Fix conditional-require import ([4dc7cf5](https://github.com/digital-swing/lazy-module/commit/4dc7cf534b60e824965222c6735c8baffdbf032f))

## [2.0.2](https://github.com/digital-swing/lazy-module/compare/v2.0.1...v2.0.2) (2023-07-31)


### Fixed

* Require optional-require ([e596901](https://github.com/digital-swing/lazy-module/commit/e596901476aa98b33bca6f44eedc020e26cdb0b0))

## [2.0.1](https://github.com/digital-swing/lazy-module/compare/v2.0.0...v2.0.1) (2023-07-31)


### Fixed

* Conditional require optional dependencies ([c21dd15](https://github.com/digital-swing/lazy-module/commit/c21dd15d81610fe9bcbc22f439a61e8d0cb99af5))

## [2.0.0](https://github.com/digital-swing/lazy-module/compare/v1.0.2...v2.0.0) (2023-03-17)


### ⚠ BREAKING CHANGES

* remove loader as a string support

### Changed

* Remove loader as a string support ([1c9c9c5](https://github.com/digital-swing/lazy-module/commit/1c9c9c54ea42973b07ace09cd3799044c1b8e63a))

## [1.0.2](https://github.com/digital-swing/lazy-module/compare/v1.0.1...v1.0.2) (2023-02-14)


### Documentation

* Complete readme ([b29ceba](https://github.com/digital-swing/lazy-module/commit/b29ceba734fd2c8a8c2bc122479857f2af7dbec0))
* Fix wrong url ([aba2f3a](https://github.com/digital-swing/lazy-module/commit/aba2f3a9fc2ce95cfd4d7c886844ec2ff9e70467))


### Fixed

* Fix threshold setting name ([c401541](https://github.com/digital-swing/lazy-module/commit/c4015412cbe236ff13685736fe44c1973be3eb73))


### Changed

* Normalize dependencies in constructor ([ff91e9a](https://github.com/digital-swing/lazy-module/commit/ff91e9a1e6e7d317ff238b3b662caf93a7da6a15))
* Refactor types ([379ba0c](https://github.com/digital-swing/lazy-module/commit/379ba0c716f03297c301ab7c38936a3fa4137449))

## [1.0.1](https://github.com/digital-swing/lazy-module/compare/v1.0.0...v1.0.1) (2023-02-04)


### Documentation

* Add coverage & CI badges ([ea2db74](https://github.com/digital-swing/lazy-module/commit/ea2db74b41d9b4d56894fe5ef66fccd17e2bd7d0))
* Update docs ([7f41be6](https://github.com/digital-swing/lazy-module/commit/7f41be6daa9f152cccb26b251f702b129f94462c))

## 1.0.0 (2023-02-03)


### Fonctionnalités

* Add different trigger types ([67f0030](https://github.com/digital-swing/lazy-module/commit/67f003055ab1f66674b5caf2e825a59d51459597))


### Documentation

* Fix readme typo ([913e098](https://github.com/digital-swing/lazy-module/commit/913e098c14b5085ba7069ea0377780a64beca7bf))
