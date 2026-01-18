#!/usr/bin/env node
/**
 * Production server startup script
 * 
 * This script starts the compiled server.
 * Path aliases are already converted to relative paths by tsc-alias during build.
 * It should be run from the project root directory.
 */

// Start the compiled server
// Compiled output structure: dist/server/server/index.js (because rootDir is src, outDir is dist/server)
require('../dist/server/server/index.js');
