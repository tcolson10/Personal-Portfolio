import { waitUntil } from '@vercel/functions';
import { createApp } from '../health/server/app.mjs';

const app = createApp();

// Every /health page and /api/health call is rewritten here (see vercel.json).
export default {
  fetch(request) {
    const url = new URL(request.url);
    const area = url.searchParams.get('__area');
    const rest = url.searchParams.get('__path') || '';
    const path = area === 'api' ? `/api/health/${rest}` : area === 'page' ? `/health/${rest}`.replace(/\/$/, '') : url.pathname;
    return app(request, { path, waitUntil });
  },
};
