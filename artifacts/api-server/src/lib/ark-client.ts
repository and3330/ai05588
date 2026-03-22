import OpenAI from "openai";

const ARK_BASE_URL = "https://ark.ap-southeast.bytepluses.com/api/v3";

let _arkChatClient: OpenAI | null = null;

export function getArkChatClient(): OpenAI {
  if (!_arkChatClient) {
    const key = process.env.ARK_API_KEY;
    if (!key) {
      throw new Error("ARK_API_KEY environment variable is not set");
    }
    _arkChatClient = new OpenAI({
      apiKey: key,
      baseURL: ARK_BASE_URL,
    });
  }
  return _arkChatClient;
}

export const ARK_CHAT_MODEL = "ep-20260318174224-785hp";
export const ARK_TOOLS_MODEL = "ep-20260318173830-ndcwb";
export const ARK_RESPONSES_URL = `${ARK_BASE_URL}/responses`;
