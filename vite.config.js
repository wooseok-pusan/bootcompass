import { defineConfig, loadEnv } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';

// 로컬에서도 /api를 쓸 수 있게 Vercel 함수와 같은 모양으로 연결한다(npm run dev / npm run preview)
function localApi() {
  const mount = (server) => {
    server.middlewares.use(async (req, res, next) => {
      const name = (req.url || '').match(/^\/api\/(ask|insights)(\?|$)/)?.[1];
      if (!name) return next();
      try {
        const bufs = [];
        for await (const b of req) bufs.push(b);
        req.body = Buffer.concat(bufs).toString('utf8');
        res.status = (code) => { res.statusCode = code; return res; };
        res.json = (obj) => { res.setHeader('Content-Type', 'application/json; charset=utf-8'); res.end(JSON.stringify(obj)); };
        const mod = await import(new URL(`./api/${name}.js`, import.meta.url).href);
        await mod.default(req, res);
      } catch (e) {
        console.error('[api]', e);
        res.statusCode = 500;
        res.end('{"error":"서버 오류"}');
      }
    });
  };
  return { name: 'local-api', configureServer: mount, configurePreviewServer: mount };
}

// 정적 배포(GitHub Pages 등 하위 경로)에서도 동작하도록 상대 경로 base 사용
export default defineConfig(({ mode }) => {
  for (const [k, v] of Object.entries(loadEnv(mode, process.cwd(), ''))) if (v && process.env[k] === undefined) process.env[k] = v;
  return {
    base: './',
    plugins: [react(), tailwindcss(), localApi()],
    server: { host: '127.0.0.1', port: 5173, strictPort: true },
    preview: { host: '127.0.0.1', port: 4173, strictPort: true },
    build: { outDir: 'dist', sourcemap: false },
  };
});
