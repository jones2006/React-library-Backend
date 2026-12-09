import axios from "axios";

// ---------------------------------------------
// OpenAI + OpenRouter
// ---------------------------------------------

const getOpenAICompatibleResponse = async ({
  provider,
  apiKey,
  model,
  messages,
}) => {
  const url =
    provider === "openai"
      ? "https://api.openai.com/v1/chat/completions"
      : "https://openrouter.ai/api/v1/chat/completions";

  const headers = {
    Authorization: `Bearer ${apiKey}`,
    "Content-Type": "application/json",
  };

  if (provider === "openrouter") {
    headers["X-OpenRouter-Title"] = "React Virtual UI";
  }

  const response = await axios.post(
    url,
    {
      model,
      messages,
      temperature: 0.4,
      max_tokens: provider === "openrouter" ? 2000 : 2500,
      response_format: {
        type: "json_object",
      },
    },
    {
      headers,
      timeout: 120000,
    },
  );

  const choice = response.data?.choices?.[0];

  console.log("AI Finish Reason:", choice?.finish_reason);
  console.log("AI Usage:", response.data?.usage);

  if (choice?.finish_reason === "length") {
    throw new Error(
      "AI output was truncated because the token limit was reached. Try a simpler component prompt.",
    );
  }

  const content = choice?.message?.content;

  if (!content || typeof content !== "string" || !content.trim()) {
    throw new Error("AI returned an empty response.");
  }

  return content;
};

// ---------------------------------------------
// Claude
// ---------------------------------------------

const getClaudeResponse = async ({ apiKey, model, messages }) => {
  const systemPrompt = messages
    .filter((message) => message.role === "system")
    .map((message) => message.content)
    .join("\n\n");

  const conversation = messages
    .filter((message) => message.role !== "system")
    .map((message) => ({
      role: message.role === "assistant" ? "assistant" : "user",
      content: message.content,
    }));

  const response = await axios.post(
    "https://api.anthropic.com/v1/messages",
    {
      model,
      max_tokens: 2500,
      temperature: 0.4,
      system: systemPrompt,
      messages: conversation,
    },
    {
      headers: {
        "x-api-key": apiKey,
        "anthropic-version": "2023-06-01",
        "Content-Type": "application/json",
      },
      timeout: 120000,
    },
  );

  const content = response.data?.content
    ?.filter((item) => item.type === "text")
    .map((item) => item.text)
    .join("\n");

  if (response.data?.stop_reason === "max_tokens") {
    throw new Error(
      "Claude output was truncated because the token limit was reached.",
    );
  }

  return content;
};

// ---------------------------------------------
// Gemini
// ---------------------------------------------

const getGeminiResponse = async ({ apiKey, model, messages }) => {
  const systemPrompt = messages
    .filter((message) => message.role === "system")
    .map((message) => message.content)
    .join("\n\n");

  const conversation = messages
    .filter((message) => message.role !== "system")
    .map((message) => ({
      role: message.role === "assistant" ? "model" : "user",
      parts: [{ text: message.content }],
    }));

  const cleanModel = model.replace(/^models\//, "");

  const response = await axios.post(
    `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(
      cleanModel,
    )}:generateContent?key=${encodeURIComponent(apiKey)}`,
    {
      systemInstruction: {
        parts: [{ text: systemPrompt }],
      },
      contents: conversation,
      generationConfig: {
        temperature: 0.4,
        maxOutputTokens: 2500,
        responseMimeType: "application/json",
      },
    },
    {
      headers: {
        "Content-Type": "application/json",
      },
      timeout: 120000,
    },
  );

  const candidate = response.data?.candidates?.[0];

  console.log("Gemini Finish Reason:", candidate?.finishReason);

  if (candidate?.finishReason === "MAX_TOKENS") {
    throw new Error(
      "Gemini output was truncated because the token limit was reached.",
    );
  }

  return candidate?.content?.parts?.map((part) => part.text || "").join("");
};

// ---------------------------------------------
// Clean AI JSON response
// ---------------------------------------------

const cleanAIResponse = (content) => {
  if (!content || typeof content !== "string") {
    throw new Error("AI returned an invalid response.");
  }

  let cleaned = content.trim();

  // Remove Markdown code fences
  cleaned = cleaned
    .replace(/^```(?:json)?\s*/i, "")
    .replace(/\s*```$/, "")
    .trim();

  // Validate JSON without silently repairing incomplete output
  try {
    JSON.parse(cleaned);
  } catch (error) {
    console.error("Invalid AI JSON:", error.message);
    console.error("AI response preview:", cleaned.slice(0, 1000));

    throw new Error(
      "AI returned invalid JSON. The response may be incomplete or malformed. Try a simpler prompt.",
    );
  }

  return cleaned;
};

// ---------------------------------------------
// Main AI dispatcher
// ---------------------------------------------

export const askAI = async ({ provider, apiKey, model, messages }) => {
  try {
    if (!provider || !apiKey || !model) {
      throw new Error("Provider, API key, or model is missing.");
    }

    if (!messages || !Array.isArray(messages) || messages.length === 0) {
      throw new Error("Messages array is empty.");
    }

    let content;

    switch (provider) {
      case "openai":
      case "openrouter":
        content = await getOpenAICompatibleResponse({
          provider,
          apiKey,
          model,
          messages,
        });
        break;

      case "gemini":
        content = await getGeminiResponse({
          apiKey,
          model,
          messages,
        });
        break;

      case "claude":
        content = await getClaudeResponse({
          apiKey,
          model,
          messages,
        });
        break;

      default:
        throw new Error(`Unsupported AI provider: ${provider}`);
    }

    if (!content || !content.trim()) {
      throw new Error("AI returned an empty response.");
    }

    return cleanAIResponse(content);
  } catch (error) {
    const providerMessage =
      error.response?.data?.error?.message ||
      error.response?.data?.message ||
      error.message;

    console.error("========== AI GENERATION ERROR ==========");

    console.error("Provider:", provider);
    console.error("Model:", model);
    console.error("Error:", providerMessage);
    console.error("Error Code:", error.code);
    console.error("HTTP Status:", error.response?.status);

    console.error("==========================================");

    throw new Error(providerMessage || "AI generation failed.");
  }
};
