import type { Config } from 'jest'

const config: Config = {
  displayName: 'mcp',
  preset: 'ts-jest',
  testEnvironment: 'node',
  roots: ['<rootDir>/src'],
  testMatch: ['**/__tests__/**/*.test.ts'],
  moduleNameMapper: {
    '^(\\.{1,2}/.*)\\.js$': '$1',
    '^rn-devlens-shared$': '<rootDir>/../shared/src/index.ts',
  },
}

export default config
