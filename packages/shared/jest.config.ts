import type { Config } from 'jest'

const config: Config = {
  displayName: 'shared',
  preset: 'ts-jest',
  testEnvironment: 'node',
  roots: ['<rootDir>/src'],
  testMatch: ['**/__tests__/**/*.test.ts'],
  moduleNameMapper: {
    // Strip .js extensions from imports (ESM → CJS for Jest)
    '^(\\.{1,2}/.*)\\.js$': '$1',
  },
}

export default config
