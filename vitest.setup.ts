import '@testing-library/jest-dom/vitest';
import { cleanup } from '@testing-library/react';
import { afterEach } from 'vitest';

// Test files import describe/it from 'vitest' explicitly (no globals), so
// React Testing Library's automatic cleanup never registers itself — unmount
// after each test manually or renders accumulate across a file.
afterEach(() => {
  cleanup();
});
