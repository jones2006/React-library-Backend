import { genToken } from "../configs/token.js";
import admin from "../configs/firebaseAdmin.js";
import User from "../models/user.model.js";

export const googleSignup = async (req, res) => {
  try {
    const { idToken } = req.body;

    if (!idToken) {
      return res.status(400).json({
        message: "Firebase ID token is required",
      });
    }

    // Verify Firebase identity
    const decodedToken = await admin.auth().verifyIdToken(idToken);

    const { uid, email, name } = decodedToken;

    if (!email) {
      return res.status(400).json({
        message: "Google account email is missing",
      });
    }

    let user = await User.findOne({ email });

    if (!user) {
      user = await User.create({
        name: name || email.split("@")[0],
        email,
        firebaseUid: uid,
      });
    } else {
      // Prevent linking another Firebase account to this email
      if (user.firebaseUid && user.firebaseUid !== uid) {
        return res.status(403).json({
          message: "Firebase account mismatch",
        });
      }

      user.firebaseUid = uid;
      await user.save();
    }

    const token = await genToken(user._id);

    res.cookie("token", token, {
      httpOnly: true,
      secure: process.env.NODE_ENV === "production",
      sameSite: process.env.NODE_ENV === "production" ? "none" : "lax",
      path: "/",
      maxAge: 7 * 24 * 60 * 60 * 1000,
    });

    return res.status(200).json(user);
  } catch (error) {
    console.error("Google authentication error:", error);

    return res.status(401).json({
      message: "Authentication failed",
    });
  }
};

export const logOut = async (req, res) => {
  res.clearCookie("token", {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: process.env.NODE_ENV === "production" ? "none" : "lax",
    path: "/",
  });

  return res.status(200).json({
    message: "Logout successfully",
  });
};
