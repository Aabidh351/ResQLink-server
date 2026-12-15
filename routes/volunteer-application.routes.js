
import express from "express";

import { authenticate } from "../middleware/authenticate.js";
import { authorize } from "../middleware/authorize.js";

import {
  submitVolunteerApplication,
  getMyVolunteerApplication,
  updateVolunteerApplication,
  deleteVolunteerApplication,
  getPendingVolunteerApplications,
  reviewVolunteerApplication,
} from "../controllers/volunteer-application.controller.js";

const router = express.Router();

// Citizen routes
router.post(
  "/",
  authenticate,
  authorize("citizen"),
  submitVolunteerApplication
);

router.get(
  "/mine",
  authenticate,
  authorize("citizen", "volunteer"),
  getMyVolunteerApplication
);

router.patch(
  "/:id",
  authenticate,
  authorize("citizen"),
  updateVolunteerApplication
);

router.delete(
  "/:id",
  authenticate,
  authorize("citizen"),
  deleteVolunteerApplication
);

// Administrator routes
router.get(
  "/pending",
  authenticate,
  authorize("administrator"),
  getPendingVolunteerApplications
);

router.patch(
  "/:id/review",
  authenticate,
  authorize("administrator"),
  reviewVolunteerApplication
);

export default router;

