import mongoose from "mongoose";

const providerSchema = new mongoose.Schema(
  {
    encryptedApiKey: {
      type: String,
      default: null,
    },
    selectedModel: {
      type: String,
      default: null,
    },
    lastValidatedAt: {
      type: Date,
      default: null,
    },
  },
  { _id: false },
);

const userSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: true,
    },

    email: {
      type: String,
      required: true,
      unique: true,
    },

    role: {
      type: String,
      enum: ["user", "admin"],
      default: "user",
    },

    firebaseUid: {
      type: String,
      unique: true,
      sparse: true,
    },

    aiProviders: {
      openai: {
        type: providerSchema,
        default: () => ({}),
      },

      gemini: {
        type: providerSchema,
        default: () => ({}),
      },

      openrouter: {
        type: providerSchema,
        default: () => ({}),
      },

      claude: {
        type: providerSchema,
        default: () => ({}),
      },
    },
  },
  { timestamps: true },
);

const User = mongoose.model("User", userSchema);

export default User;
