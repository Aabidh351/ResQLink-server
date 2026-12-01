
import express from "express";
import multer from "multer";

import { authenticate } from "../middleware/authenticate.js";
import { uploadProfileImage } from "../controllers/profile.controller.js";

const router = express.Router();

const upload = multer({
  storage: multer.memoryStorage(),
  limits: {
    fileSize: 5 * 1024 * 1024,
  },
});

router.post(
  "/upload-image",
  authenticate,
  upload.single("image"),
  uploadProfileImage
);

export default router;
