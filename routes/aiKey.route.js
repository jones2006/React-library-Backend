import express from "express";
import isAuth from "../middlewares/isAuth.js";

import {
  getAIKeys,
  saveAIKey,
  getProviderModels,
  testAIKey,
  deleteAIKey,
} from "../controllers/aiKey.controller.js";

const aiKeyRouter = express.Router();

aiKeyRouter.get("/", isAuth, getAIKeys);

aiKeyRouter.put("/:provider", isAuth, saveAIKey);

aiKeyRouter.get("/:provider/models", isAuth, getProviderModels);

aiKeyRouter.post("/:provider/test", isAuth, testAIKey);

aiKeyRouter.delete("/:provider", isAuth, deleteAIKey);

export default aiKeyRouter;
