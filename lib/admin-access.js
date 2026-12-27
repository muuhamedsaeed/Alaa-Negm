export function isActiveEditor(user) {
  return Boolean(user && !user.banned);
}