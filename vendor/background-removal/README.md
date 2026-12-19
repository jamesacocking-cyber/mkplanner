# background-removal.js

`@imgly/background-removal` 1.4.5 (https://github.com/imgly/background-removal-js), bundled with its
dependencies (onnxruntime-web 1.17, MIT; zod, lodash, ndarray) into one ES module with esbuild:

    npm i @imgly/background-removal@1.4.5 esbuild
    echo "export { removeBackground, preload } from '@imgly/background-removal';" > entry.js
    npx esbuild entry.js --bundle --format=esm --minify --platform=browser --outfile=background-removal.js

Licence: GNU AGPL v3 (IMG.LY). This site's source is public on GitHub, as the AGPL asks.
At run time it downloads the ISNet model and the onnxruntime wasm files from IMG.LY's CDN
(staticimgly.com/@imgly/background-removal-data/1.4.5/dist/) and the browser caches them.
Used by the wallpaper creator to cut keyboards out of photos, on the device.
