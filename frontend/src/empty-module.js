// Stub for optional dependencies that some libraries `await import()` lazily
// (e.g. wagmi v3's Tempo connector → `import('accounts')`). We don't use them;
// Metro can't resolve optional dynamic imports, so it resolves to this no-op.
module.exports = {};
