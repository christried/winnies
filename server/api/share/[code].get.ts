// PUBLIC Route so no AuthenticatedEventHandler

// The Shared View's snapshot (spec #432): the Winnie, its Owner's language and the server's time. It carries no Overlay
// settings: the Shared View is the same for everyone (spec #477 story 53). The Overlay polls its own (`[code]/overlay`).
export default defineEventHandler(async (event) => {
  const { code } = routeParams(event, shareCodeParamSchema);
  return shareSnapshot(code);
});
