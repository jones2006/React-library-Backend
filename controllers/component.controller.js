import Component from "../models/component.model.js";
import User from "../models/user.model.js";

// Save component - All users, private to owner
export const saveComponent = async (req, res) => {
  try {
    const { name, code, props = [] } = req.body;

    if (!name || !code) {
      return res.status(400).json({
        message: "Component name and code are required",
      });
    }

    if (!Array.isArray(props)) {
      return res.status(400).json({
        message: "Props must be an array",
      });
    }

    const user = await User.findById(req.userId);

    if (!user) {
      return res.status(404).json({
        message: "User not found",
      });
    }

    // Prevent duplicate names for the same owner
    const existing = await Component.findOne({
      name: name.trim(),
      owner: req.userId,
    });

    if (existing) {
      return res.status(400).json({
        message: "You already have a component with this name",
      });
    }

    const component = await Component.create({
      name: name.trim(),
      code,
      props,
      owner: req.userId,
      visibility: "private",
    });

    return res.status(201).json({
      message: "Component saved successfully",
      component,
    });
  } catch (error) {
    console.error("Save component error:", error);

    return res.status(500).json({
      message: "Failed to save component",
    });
  }
};

// Fetch logged-in user's components only
export const getMyComponents = async (req, res) => {
  try {
    const components = await Component.find({
      owner: req.userId,
      visibility: "private",
    }).sort({ createdAt: -1 });

    return res.status(200).json(components);
  } catch (error) {
    console.error("Get my components error:", error);

    return res.status(500).json({
      message: "Failed to fetch your components",
    });
  }
};

// Fetch public components only
export const getAllComponents = async (req, res) => {
  try {
    const components = await Component.find({
      visibility: "public",
    })
      .populate("owner", "name")
      .sort({ createdAt: -1 });

    return res.status(200).json(components);
  } catch (error) {
    console.error("Get components error:", error);

    return res.status(500).json({
      message: "Failed to fetch public components",
    });
  }
};
