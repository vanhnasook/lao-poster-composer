import { z } from 'zod';

// Disable Zod 4 JIT compilation before any schema is constructed so strict CSP never reports an eval violation.
z.config({ jitless: true });
