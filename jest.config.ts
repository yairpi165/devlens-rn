import type { Config } from 'jest'

const config: Config = {
  projects: [
    'packages/bridge',
    'packages/shared',
    'packages/mcp',
    'packages/server',
    'packages/dashboard',
  ],
  coverageDirectory: 'output/coverage',
  coverageReporters: ['html', 'cobertura', 'text-summary'],
  reporters: [
    'default',
    [
      'jest-junit',
      {
        outputDirectory: 'output',
        outputName: 'junit.xml',
      },
    ],
    [
      'jest-html-reporter',
      {
        pageTitle: 'DevLens Test Report',
        outputPath: 'output/test-report.html',
        includeFailureMsg: true,
        includeSuiteFailure: true,
      },
    ],
  ],
}

export default config
