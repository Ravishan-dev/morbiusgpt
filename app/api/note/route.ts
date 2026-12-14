import { NextResponse } from "next/server";
import connectDB from "@/app/lib/db";
import noteSchma from "@/lib/models/note.schma";

interface Note {
  note: string;
}

export async function POST(req: Request) {
  try {
    const { note } = await req.json();

    if (!note) {
      throw new Error("Note is Requied");
    }

    const db = await connectDB();

    const newNote = await noteSchma.create({ note });

    return NextResponse.json(
      {
        message: "note created",
        newNote,
      },
      { status: 201 },
    );
  } catch (err: unknown) {
    console.error("Internal Serever Error", err);
    return NextResponse.json({ err });
  }
}

export async function GET(req: Request) {
  try {
    await connectDB();
    const notes = await noteSchma.find();

    if (!notes) {
      throw new Error("cannot find notes");

      return NextResponse.json({ notes }, { status: 200 });
    }
  } catch (err: unknown) {
    console.log("Internal Server Error : ", err);

    return NextResponse.json({ err });
  }
}
