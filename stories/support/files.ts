// Files a story hands to a file control (`UiFileButton`), as the browser's file dialog would: no story can open the
// dialog itself.

/**
 * Picks a file in a file control, as choosing it in the browser's dialog does.
 *
 * @param scope the element that holds the control
 * @param file the file to pick, whatever the control's `accept` offers
 */
export function pickFile(scope: HTMLElement, file: File): void {
  const input = scope.querySelector<HTMLInputElement>("input[type=file]");
  if (!input)
    throw new Error("There is no file control here");
  const transfer = new DataTransfer();
  transfer.items.add(file);
  input.files = transfer.files;
  input.dispatchEvent(new Event("change", { bubbles: true }));
}

/**
 * A picture file drawn on the spot: two halves, the left in one colour and the right in another, so a cut shows.
 *
 * @param type the file's type, one the browser can encode
 * @param width its width in pixels
 * @param height its height in pixels
 * @returns the file
 */
export async function pictureFile(type: "image/png" | "image/jpeg" | "image/webp", width: number, height: number): Promise<File> {
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const context = canvas.getContext("2d")!;
  context.fillStyle = "#b9a3ff";
  context.fillRect(0, 0, width / 2, height);
  context.fillStyle = "#ffb86b";
  context.fillRect(width / 2, 0, width / 2, height);
  const blob = await new Promise<Blob | null>(resolve => canvas.toBlob(resolve, type));
  return new File([blob!], `picture.${type.slice("image/".length)}`, { type });
}

/**
 * A picture as an address a story can put in an `<img>` without a request: one colour, 64 px square.
 *
 * @param colour the picture's colour
 * @returns a `data:` address
 */
export function pictureAddress(colour: string): string {
  const canvas = document.createElement("canvas");
  canvas.width = 64;
  canvas.height = 64;
  const context = canvas.getContext("2d")!;
  context.fillStyle = colour;
  context.fillRect(0, 0, 64, 64);
  return canvas.toDataURL("image/png");
}
