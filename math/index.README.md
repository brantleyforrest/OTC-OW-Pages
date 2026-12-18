# Public mathematical API

Import named functions from `math/index.mjs`. The engine is independent of the website and its preferences. See [module registry](../docs/module-registry.json), [scientific manuscript](../MATHEMATICS.md) and each subsystem guide for exact API and equation references.

```js
import {getProfile, propagateKepler} from "./math/index.mjs";
const {mu} = getProfile("otc");
const result = propagateKepler([7000,0,0], [0,8,0], 1800, mu);
```
