import { BASE_URL, Note } from "../helpers/helper";

export async function createNote(note: string): Promise<Note> {
  const res = await fetch(BASE_URL, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
    },
    body: JSON.stringify({ note }),
  });

  if (!res.ok) {
    throw new Error("Failed to Create Note");
  }

  const data = await res.json();

  return data.newNote;
}
