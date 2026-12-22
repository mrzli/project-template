import { defaultClientConditions, defineConfig } from 'vite';

export default defineConfig({
  // An unknown path is a 404. An app that reads its page from the path, with a
  // router in the browser, leaves this out, and gets index.html for each path.
  appType: 'mpa',
  resolve: {
    // Linked @mrzli-jslib/* libraries are read from their source.
    conditions: ['@mrzli-jslib/source', ...defaultClientConditions],
  },
});
