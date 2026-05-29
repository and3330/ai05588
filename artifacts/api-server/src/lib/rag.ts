import { pool } from "@workspace/db";

const ARK_EMBEDDING_URL = "https://ark.ap-southeast.bytepluses.com/api/v3/embeddings/multimodal";
const ARK_EMBEDDING_MODEL = "skylark-embedding-vision-250615";

export async function generateLocalEmbedding(text: string): Promise<number[]> {
  const apiKey = process.env.ARK_API_KEY;
  if (!apiKey) {
    throw new Error("ARK_API_KEY is not set");
  }

  const res = await fetch(ARK_EMBEDDING_URL, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "Authorization": `Bearer ${apiKey}`,
    },
    body: JSON.stringify({
      model: ARK_EMBEDDING_MODEL,
      input: [{ type: "text", text }],
    }),
  });

  if (!res.ok) {
    const errText = await res.text();
    throw new Error(`BytePlus embedding API error ${res.status}: ${errText}`);
  }

  const data: any = await res.json();
  const embedding = data?.data?.embedding;
  if (!embedding || !Array.isArray(embedding)) {
    throw new Error("Invalid embedding response from BytePlus API");
  }

  return embedding;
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
    const embedding = await generateLocalEmbedding(query);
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
