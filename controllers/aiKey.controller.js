import User from "../models/user.model.js";
import { encrypt, decrypt } from "../utils/encryption.js";

const ALLOWED_PROVIDERS = ["openai", "gemini", "openrouter", "claude"];

const isValidProvider = (provider) => {
  return ALLOWED_PROVIDERS.includes(provider);
};

// Get authenticated user
const getAuthenticatedUser = async (userId) => {
  return await User.findById(userId);
};

// Provider-specific model API requests
const fetchProviderModels = async (provider, apiKey) => {
  let url;
  let headers = {};

  switch (provider) {
    case "openai":
      url = "https://api.openai.com/v1/models";
      headers = {
        Authorization: `Bearer ${apiKey}`,
      };
      break;

    case "gemini":
      url = `https://generativelanguage.googleapis.com/v1beta/models?key=${encodeURIComponent(apiKey)}`;
      break;

    case "openrouter":
      url = "https://openrouter.ai/api/v1/models";
      headers = {
        Authorization: `Bearer ${apiKey}`,
      };
      break;

    case "claude":
      url = "https://api.anthropic.com/v1/models";
      headers = {
        "x-api-key": apiKey,
        "anthropic-version": "2023-06-01",
      };
      break;

    default:
      throw new Error("Unsupported AI provider");
  }

  const response = await fetch(url, {
    method: "GET",
    headers,
    signal: AbortSignal.timeout(15000),
  });

  const result = await response.json();

  if (!response.ok) {
    throw new Error(
      result?.error?.message ||
        result?.message ||
        "Provider API request failed. Check your API key.",
    );
  }

  let models = [];

  switch (provider) {
    case "openai":
    case "openrouter":
    case "claude":
      models = (result.data || []).map((model) => ({
        id: model.id,
        name: model.name || model.display_name || model.id,
      }));
      break;

    case "gemini":
      models = (result.models || [])
        .filter((model) =>
          model.supportedGenerationMethods?.includes("generateContent"),
        )
        .map((model) => ({
          id: model.name,
          name: model.displayName || model.name,
        }));
      break;
  }

  return models;
};

// GET /api/ai-keys
// Get configured providers without exposing API keys
export const getAIKeys = async (req, res) => {
  try {
    const user = await getAuthenticatedUser(req.userId);

    if (!user) {
      return res.status(404).json({
        message: "User not found",
      });
    }

    const providers = {};

    for (const provider of ALLOWED_PROVIDERS) {
      const config = user.aiProviders?.[provider];

      providers[provider] = {
        configured: Boolean(config?.encryptedApiKey),
        selectedModel: config?.selectedModel || "",
        lastValidatedAt: config?.lastValidatedAt || null,
      };
    }

    return res.status(200).json({ providers });
  } catch (error) {
    console.error("Get AI keys error:", error);

    return res.status(500).json({
      message: "Failed to retrieve AI provider settings",
    });
  }
};

// PUT /api/ai-keys/:provider
// Save API key and/or selected model
export const saveAIKey = async (req, res) => {
  try {
    const { provider } = req.params;
    const { apiKey, model } = req.body;

    if (!isValidProvider(provider)) {
      return res.status(400).json({
        message: "Invalid AI provider",
      });
    }

    if (
      apiKey !== undefined &&
      (typeof apiKey !== "string" || !apiKey.trim())
    ) {
      return res.status(400).json({
        message: "API key cannot be empty",
      });
    }

    if (model !== undefined && (typeof model !== "string" || !model.trim())) {
      return res.status(400).json({
        message: "Invalid model",
      });
    }

    if (apiKey === undefined && model === undefined) {
      return res.status(400).json({
        message: "Provide an API key or model",
      });
    }

    const user = await getAuthenticatedUser(req.userId);

    if (!user) {
      return res.status(404).json({
        message: "User not found",
      });
    }

    const providerConfig = user.aiProviders[provider];

    // Encrypt and save a new API key
    if (apiKey !== undefined) {
      providerConfig.encryptedApiKey = encrypt(apiKey.trim());
      providerConfig.lastValidatedAt = null;
    }

    // Update selected model
    if (model !== undefined) {
      providerConfig.selectedModel = model.trim();
    }

    await user.save();

    return res.status(200).json({
      message: `${provider} settings saved successfully`,
      provider: {
        configured: Boolean(providerConfig.encryptedApiKey),
        selectedModel: providerConfig.selectedModel || "",
        lastValidatedAt: providerConfig.lastValidatedAt || null,
      },
    });
  } catch (error) {
    console.error("Save AI key error:", error);

    return res.status(500).json({
      message: "Failed to save AI provider settings",
    });
  }
};

// GET /api/ai-keys/:provider/models
// Fetch available models using the user's saved key
export const getProviderModels = async (req, res) => {
  try {
    const { provider } = req.params;

    if (!isValidProvider(provider)) {
      return res.status(400).json({
        message: "Invalid AI provider",
      });
    }

    const user = await getAuthenticatedUser(req.userId);

    if (!user) {
      return res.status(404).json({
        message: "User not found",
      });
    }

    const encryptedApiKey = user.aiProviders?.[provider]?.encryptedApiKey;

    if (!encryptedApiKey) {
      return res.status(400).json({
        message: "Save your API key before loading models",
      });
    }

    const apiKey = decrypt(encryptedApiKey);

    const models = await fetchProviderModels(provider, apiKey);

    return res.status(200).json({
      models,
    });
  } catch (error) {
    console.error("Get provider models error:", error.message);

    return res.status(400).json({
      message: error.message || "Unable to load provider models",
    });
  }
};

// POST /api/ai-keys/:provider/test
// Test the saved API key
export const testAIKey = async (req, res) => {
  try {
    const { provider } = req.params;

    if (!isValidProvider(provider)) {
      return res.status(400).json({
        message: "Invalid AI provider",
      });
    }

    const user = await getAuthenticatedUser(req.userId);

    if (!user) {
      return res.status(404).json({
        message: "User not found",
      });
    }

    const providerConfig = user.aiProviders?.[provider];

    if (!providerConfig?.encryptedApiKey) {
      return res.status(400).json({
        message: "No saved API key found for this provider",
      });
    }

    const apiKey = decrypt(providerConfig.encryptedApiKey);

    // A successful models request confirms the key can access this API.
    await fetchProviderModels(provider, apiKey);

    providerConfig.lastValidatedAt = new Date();

    await user.save();

    return res.status(200).json({
      success: true,
      message: `${provider} API connection successful`,
      lastValidatedAt: providerConfig.lastValidatedAt,
    });
  } catch (error) {
    console.error("Test AI key error:", error.message);

    return res.status(400).json({
      success: false,
      message: error.message || "API connection failed",
    });
  }
};

// DELETE /api/ai-keys/:provider
// Delete only the authenticated user's selected provider key
export const deleteAIKey = async (req, res) => {
  try {
    const { provider } = req.params;

    if (!isValidProvider(provider)) {
      return res.status(400).json({
        message: "Invalid AI provider",
      });
    }

    const user = await getAuthenticatedUser(req.userId);

    if (!user) {
      return res.status(404).json({
        message: "User not found",
      });
    }

    user.aiProviders[provider].encryptedApiKey = null;
    user.aiProviders[provider].selectedModel = null;
    user.aiProviders[provider].lastValidatedAt = null;

    await user.save();

    return res.status(200).json({
      message: `${provider} API key deleted successfully`,
    });
  } catch (error) {
    console.error("Delete AI key error:", error);

    return res.status(500).json({
      message: "Failed to delete API key",
    });
  }
};
