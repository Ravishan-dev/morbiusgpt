import { error, log } from "console";
import { NextResponse } from "next/server";
import OpenAI from "openai";
import { zodResponseFormat } from "openai/helpers/zod.mjs";
import { z } from "zod";

const client = new OpenAI({
  baseURL: "https://openrouter.ai/api/v1",
  apiKey: process.env.OPENROUTER_API_KEY,
});

console.log(process.env.OPENROUTER_API_KEY);

const RagAnswerSchema = z.object({
  answer: z
    .string()
    .describe("Direct answer using ONLY the provided context notes"),
  noteIds: z.array(z.string()).describe("IDs of note used, e.g ['note1']"),
  hasEnoughContext: z
    .boolean()
    .describe("False if context does not answer to the question"),
});

async function getEmbedings(texts: string[]): Promise<number[][]> {
  const response = await client.embeddings.create({
    model: "openai/text-embedding-3-small",
    input: texts,
  });

  return response.data.map((item) => item.embedding);
}

// async function testRun() {
//   const data = await getEmbedings(["bla bla blaaaa"]);
//   console.log(data);
// }
//
// testRun().catch(error);

function subtractMean(vec: number[], mean: number[]): number[] {
  return vec.map((val, i) => val - mean[i]);
}

function cosignSimilarity(vecA: number[], vecB: number[]): number {
  let dotProduct = 0,
    normA = 0,
    normB = 0;

  for (let i = 0; i < vecA.length; i++) {
    dotProduct += vecA[i] * vecB[i];
    normA = vecA[i] * vecA[i];
    normB = vecB[i] * vecB[i];
  }

  return (dotProduct / Math.sqrt(normA)) * Math.sqrt(normB);
}

export async function POST(req: Request) {
  try {
    const { question, notes } = (await req.json()) as {
      question: string;
      notes: { id: string; text: string }[];
    };

    if (!question || !notes?.length)
      return NextResponse.json(
        {
          error: "Questions and notes are required ",
        },
        { status: 400 },
      );

    //Embeded notes + query
    const rawNoteVectors = await getEmbedings(notes.map((n) => n.text));
    const [rawQueryVectors] = await getEmbedings([question]);

    // mean-center vectors to prevent cone collapse
    const dims = rawNoteVectors[0].length;
    const meanVector = Array.from(
      { length: dims },
      (_, i) =>
        rawNoteVectors.reduce((sum, vec) => sum + vec[i], 0) /
        rawNoteVectors.length,
    );

    const centeredNotes = rawNoteVectors.map((v) =>
      subtractMean(v, meanVector),
    );
    const centeredQuery = subtractMean(rawQueryVectors, meanVector);

    //Rank all notes based on cosignSimilarity

    const rankedNotes = notes
      .map((note, idx) => ({
        ...note,
        score: cosignSimilarity(centeredQuery, centeredNotes[idx]),
      }))
      .sort((a, b) => b.score - a.score);

    const topCtx = rankedNotes.slice(0, 2);

    const contextBlock = topCtx
      .map((m) => `<note id="${m.id}">${m.text}</note>`)
      .join("\n");

    //generate structured response
    const completion = await client.chat.completions.parse({
      model: "nvidia/nemotron-3.5-lightning:free",

      messages: [
        {
          role: "system",
          content: `You are a RAG assistent. Answer the user's question using ONLY the 
<context>if the answer is not in the context 
, set  hasEnoughContext  to false \n \n <context> ${contextBlock} </context> </context> `,
        },
        { role: "user", content: question },
      ],
      response_format: zodResponseFormat(RagAnswerSchema, "rag_answers"),
    });

    return NextResponse.json({
      result: completion.choices[0].message.parsed,
      rankings: rankedNotes,
    });
  } catch (err: unknown) {
    const message =
      err instanceof Error ? err.message : "Failed to run Rag assistent";

    return NextResponse.json({ error: message }, { status: 500 });
  }
}
