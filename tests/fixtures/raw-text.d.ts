// Vite's `?raw` suffix imports a file's text as a string (vitest runs on Vite).
// Lets a test read a text fixture without Node's types, which this package does not install.
declare module "*?raw" {
  const content: string;
  export default content;
}
