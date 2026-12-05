import { defineConfig } from 'vitest/config'

// Unit-тесты живут в tests/unit; integration (node-скрипты) и e2e (playwright)
// имеют свои раннеры и не должны попадать в vitest.
export default defineConfig({
  test: {
    include: ['tests/unit/**/*.spec.ts'],
  },
})
