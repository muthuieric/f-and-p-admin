/** Removes phone numbers and email addresses from text that leaves the browser. */
export const redact = (text: string) =>
  text.replace(/[\w.+-]+@[\w-]+\.[\w.-]+/g, "[email]").replace(/\+?\b(?:254|0)[17]\d{8}\b/g, "[phone]");
