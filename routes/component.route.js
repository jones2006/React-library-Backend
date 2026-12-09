import express from "express";
import isAuth from "../middlewares/isAuth.js";

import {
  getAllComponents,
  getMyComponents,
  saveComponent,
} from "../controllers/component.controller.js";

import { generateComponent } from "../controllers/aicomponent.controller.js";

const componentRouter = express.Router();

// AI component generation
componentRouter.post("/generate", isAuth, generateComponent);

// Save personal component
componentRouter.post("/save", isAuth, saveComponent);

// Fetch public components
componentRouter.get("/all-components", getAllComponents);

// Fetch logged-in user's private components
componentRouter.get("/my-components", isAuth, getMyComponents);

export default componentRouter;
