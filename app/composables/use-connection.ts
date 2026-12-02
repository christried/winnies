import type { ConnectionEvent, ConnectionState } from "~/utils/connection";
import { CONNECTION_START, connectionAfter } from "~/utils/connection";

// This tab's connection (#401): the offline banner's state, kept in one place for the app. The client plugin
// `connection.client.ts` feeds it from the browser's online/offline events and from every request to the API; the
// Workspace reads it. The server renders it online.

/**
 * This tab's connection.
 *
 * @returns `connection`, the state (read-only), and `record(event)`, which moves it on
 */
export function useConnection() {
  const state = useState<ConnectionState>("connection", () => ({ ...CONNECTION_START }));

  function record(event: ConnectionEvent) {
    state.value = connectionAfter(state.value, event);
  }

  return {
    connection: readonly(state),
    record,
  };
}
