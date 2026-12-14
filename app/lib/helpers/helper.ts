export interface Note {
  _id: string;
  note: string;
}

export const BASE_URL = "/api/note";

export async function getNotes(): Promise<Note[]> {
  const res = await fetch(BASE_URL, {
    cache: "no-store",
  });

  if (!res.ok) {
    throw new Error("Failed to fetch notes");
  }

  const data = await res.json();

  return data.notes;
}
