import type { Config } from 'jest'

const config: Config = {
  displayName: 'server',
  preset: 'ts-jest',
  testEnvironment: 'node',
  roots: ['<rootDir>/src'],
  testMatch: ['**/__tests__/**/*.test.ts'],
  moduleNameMapper: {
    // Strip .js extensions from imports (ESM → CJS for Jest)
    '^(\\.{1,2}/.*)\\.js$': '$1',
    // Resolve workspace packages
    '^rn-devlens-shared$': '<rootDir>/../shared/src/index.ts',
    '^rn-devlens-mcp$': '<rootDir>/../mcp/src/index.ts',
    '^rn-devlens-mcp/(.*)$': '<rootDir>/../mcp/src/$1',
  },
}

export default config
