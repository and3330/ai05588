import OpenAI from "openai";
import { pool } from "@workspace/db";

const openaiClient = new OpenAI({
  apiKey: process.env.AI_INTEGRATIONS_OPENAI_API_KEY || process.env.OPENAI_API_KEY || "",
  baseURL: process.env.AI_INTEGRATIONS_OPENAI_BASE_URL || undefined,
});

async function generateQueryEmbedding(text: string): Promise<number[]> {
  const response = await openaiClient.embeddings.create({
    model: "text-embedding-3-small",
    input: text,
  });
  return response.data[0].embedding;
}

interface KnowledgeResult {
  id: number;
  category: string;
  title: string;
  content: string;
  similarity: number;
}

export async function queryKnowledgeBase(
  query: string,
  topK: number = 3,
  similarityThreshold: number = 0.3
): Promise<KnowledgeResult[]> {
  try {
    const embedding = await generateQueryEmbedding(query);
    const embeddingStr = `[${embedding.join(",")}]`;

    const client = await pool.connect();
    try {
      const result = await client.query(
        `SELECT id, category, title, content,
                1 - (embedding <=> $1::vector) as similarity
         FROM knowledge_base
         WHERE embedding IS NOT NULL
         ORDER BY embedding <=> $1::vector
         LIMIT $2`,
        [embeddingStr, topK]
      );

      return result.rows
        .filter((row: any) => row.similarity >= similarityThreshold)
        .map((row: any) => ({
          id: row.id,
          category: row.category,
          title: row.title,
          content: row.content,
          similarity: parseFloat(row.similarity),
        }));
    } finally {
      client.release();
    }
  } catch (err) {
    console.error("RAG query error:", err);
    return [];
  }
}

export function formatKnowledgeContext(results: KnowledgeResult[]): string {
  if (results.length === 0) return "";

  const sections = results.map((r, i) => {
    return `【知識 ${i + 1}】${r.title}\n${r.content}`;
  });

  return `\n\n## 知識庫參考資料（請優先參考以下內容來回答）\n${sections.join("\n\n")}`;
}
