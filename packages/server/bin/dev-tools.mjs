#!/usr/bin/env node

import { startServer } from '../dist/index.js';

const mcpOnly = process.argv.includes('--mcp-only');
const noDashboard = process.argv.includes('--no-dashboard');

startServer({ mcpOnly, noDashboard }).catch(err => {
  console.error('Failed to start dev-tools server:', err);
  process.exit(1);
});
