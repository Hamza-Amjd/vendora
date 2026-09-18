/** Pure string builder, safe to import from both server and client code -
 *  no env vars, no SDK import. The single source of truth for this name;
 *  never hardcode the string elsewhere. */
export function tenantNotificationChannel(tenantSlug: string): string {
  return `private-tenant-${tenantSlug}-notifications`;
}
