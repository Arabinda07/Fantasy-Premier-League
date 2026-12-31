import react from '@vitejs/plugin-react'
import { readdirSync, readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { defineConfig } from 'vite'

const apiMiddleware = async (req, res, next) => {
  const url = new URL(req.url, 'http://localhost');
  if (url.pathname === '/api/sync' || url.pathname === '/api/deadlines') {
    req.query = Object.fromEntries(url.searchParams);
    if (url.searchParams.getAll('entry_id').length > 1) req.query.entry_id = '';
    res.status = (code) => {
      res.statusCode = code;
      return res;
    };
    res.json = (data) => {
      res.setHeader('Content-Type', 'application/json');
      res.end(JSON.stringify(data));
      return res;
    };
    try {
      const { default: handler } = url.pathname === '/api/sync'
        ? await import('../api/sync.js') : await import('../api/deadlines.js');
      await handler(req, res);
    } catch (err) {
      console.error('[Vite Dev API Error]', err);
      res.statusCode = 500;
      res.setHeader('Content-Type', 'application/json');
      res.end(JSON.stringify({ success: false, error: 'SERVER_ERROR', message: 'An unexpected error occurred while syncing with FPL servers.' }));
    }
    return;
  }

  next();
};

function apiDevServerPlugin() {
  return {
    name: 'api-dev-server',
    configureServer(server) {
      server.middlewares.use(apiMiddleware);
    },
    configurePreviewServer(server) {
      server.middlewares.use(apiMiddleware);
    }
  };
}

// https://vite.dev/config/
export default defineConfig({
  plugins: [react(), apiDevServerPlugin(), {
    name: 'compact-published-data',
    apply: 'build',
    writeBundle({ dir }) {
      const data = join(dir, 'data');
      for (const file of readdirSync(data)) {
        if (!file.endsWith('.json')) continue;
        const path = join(data, file);
        writeFileSync(path, JSON.stringify(JSON.parse(readFileSync(path, 'utf8'))));
      }
    },
  }],
  base: '/',
  build: {
    rolldownOptions: {
      output: {
        // Shared React imports must stay outside the lazy chart chunk.
        codeSplitting: {
          includeDependenciesRecursively: false,
          groups: [
            { name: 'vendor-react', test: /[\\/]node_modules[\\/](react|react-dom|scheduler)[\\/]/ },
            { name: 'vendor-icons', test: /[\\/]@phosphor-icons[\\/]react[\\/]/ },
            { name: 'vendor-charts', test: /[\\/]node_modules[\\/](recharts|d3-[^\\/]+)[\\/]/ },
          ],
        },
      },
    },
  },
})
