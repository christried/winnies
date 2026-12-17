import type { Ref } from "vue";
import type { CountedGenre } from "~~/shared/utils/genres";

/** The list of Genres with Games to draw from, and how to read it. */
export interface GenreList {
  /** The Genres with their counts (`GET /api/catalog/genres`, ADR 0014); none before the first answer. */
  list: Readonly<Ref<readonly CountedGenre[]>>;
  /** Reads the list the first time, and again after a failed read; a list already read is kept. */
  read: () => void;
}

/**
 * The list of Genres a Surprise and a Suggestion choose from (ADR 0014, spec #849), read on the client when a dialog
 * first needs it rather than with the page: Create Winnie's Surprise, an empty Winnie's Surprise and the Suggestion
 * dialog.
 * @returns the list and its read
 */
export function useGenreList(): GenreList {
  const { data: list, status, execute } = useFetch<CountedGenre[]>("/api/catalog/genres", {
    server: false,
    immediate: false,
    default: () => [],
  });
  return {
    list,
    read: () => {
      if (status.value === "idle" || status.value === "error")
        void execute();
    },
  };
}
