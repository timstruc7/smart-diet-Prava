import { setZXingModuleOverrides } from 'barcode-detector/ponyfill';

// In the browser (iPhone home-screen app) expo-camera reads barcodes with the zxing WebAssembly decoder.
// Serve the .wasm from the app itself instead of a CDN, so scanning does not depend on another server.
setZXingModuleOverrides({
  locateFile: (path: string, prefix: string) =>
    path.endsWith('.wasm') ? new URL('zxing_reader.wasm', document.baseURI).href : prefix + path,
});
