// Flattens a package.json `exports` entry into its leaf targets, so the
// verify scripts read both the flat form ({ types, import, require }) and the
// per-condition form ({ import: { types, default }, require: { types, default } }).
//
// Keys: `import` / `require` are the runtime files, `types` the ESM
// declarations, `require.types` the CommonJS declarations.
function flattenConditions(entry) {
  if (entry === null || typeof entry !== 'object') {
    return {};
  }
  const fields = {};
  for (const [condition, value] of Object.entries(entry)) {
    if (typeof value === 'string') {
      fields[condition] = value;
    } else if (value && typeof value === 'object') {
      for (const [inner, target] of Object.entries(value)) {
        if (typeof target !== 'string') continue;
        if (inner === 'default') fields[condition] = target;
        else if (inner === 'types') {
          if (condition === 'import') fields.types = fields.types ?? target;
          fields[`${condition}.types`] = target;
        } else fields[`${condition}.${inner}`] = target;
      }
    }
  }
  return fields;
}

module.exports = { flattenConditions };
