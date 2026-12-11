export function normalizeRepository(value) {
  const name = value.trim().replace(/^https?:\/\/github\.com\//, '').replace(/\/$/, '');
  return /^[\w.-]+\/[\w.-]+$/.test(name) ? name : null;
}
