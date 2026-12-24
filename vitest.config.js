import { defineConfig } from 'vitest/config';

// Not the configuration of the application: its Laravel plugin deletes "public/hot" when the tests end,
// and the pages would stop using the development server
export default defineConfig({ test: { include: ['resources/js/**/*.test.ts'] } });
