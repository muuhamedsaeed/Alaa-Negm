export function isDesignatedAdmin(user, configuredUsername) {
  return Boolean(
    configuredUsername &&
    user?.role === 'admin' &&
    !user.banned &&
    typeof user.username === 'string' &&
    user.username.toLowerCase() === configuredUsername.toLowerCase()
  );
}