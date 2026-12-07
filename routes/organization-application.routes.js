
import express from "express";
import { authenticate } from "../middleware/authenticate.js";
import { authorize } from "../middleware/authorize.js";

import {
  submitApplication,
  getMyApplication,
  getPendingApplications,
  reviewApplication,
  updateApplication,
  cancelApplication,
} from "../controllers/organization-application.controller.js";

const router = express.Router();

router.get(
  "/mine",
  authenticate,
  authorize("citizen", "organization"),
  getMyApplication
);

router.post(
  "/",
  authenticate,
  authorize("citizen"),
  submitApplication
);

router.get(
  "/pending",
  authenticate,
  authorize("administrator"),
  getPendingApplications
);

router.patch(
  "/:id/review",
  authenticate,
  authorize("administrator"),
  reviewApplication
);

router.patch(
  "/:id",
  authenticate,
  authorize("citizen"),
  updateApplication
);

router.delete(
  "/:id",
  authenticate,
  authorize("citizen"),
  cancelApplication
);

export default router;
