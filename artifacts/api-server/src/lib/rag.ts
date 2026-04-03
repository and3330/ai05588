import { pool } from "@workspace/db";

let pipeline: any = null;
let pipelineLoading = false;
let pipelineQueue: Array<{ resolve: (val: any) => void; reject: (err: any) => void }> = [];

async function getEmbeddingPipeline() {
  if (pipeline) return pipeline;
  if (pipelineLoading) {
    return new Promise((resolve, reject) => {
      pipelineQueue.push({ resolve, reject });
    });
  }
  pipelineLoading = true;
  try {
    const { pipeline: createPipeline } = await import("@xenova/transformers");
    pipeline = await createPipeline("feature-extraction", "Xenova/all-MiniLM-L6-v2");
    for (const waiter of pipelineQueue) waiter.resolve(pipeline);
    pipelineQueue = [];
    return pipeline;
  } catch (err) {
    for (const waiter of pipelineQueue) waiter.reject(err);
    pipelineQueue = [];
    pipelineLoading = false;
    throw err;
  }
}

export async function generateLocalEmbedding(text: string): Promise<number[]> {
  const extractor = await getEmbeddingPipeline();
  const output = await extractor(text, { pooling: "mean", normalize: true });
  return Array.from(output.data as Float32Array);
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
