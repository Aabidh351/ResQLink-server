
import express from "express";

import { authenticate } from "../middleware/authenticate.js";
import { authorize } from "../middleware/authorize.js";

import {
  createShelter,
  getAvailableShelters,
  getOrganizationShelters,
  getPendingShelters, 
  reviewShelter,
} from "../controllers/shelter.controller.js";

const router = express.Router();

// Public shelter listing for authenticated users
router.get(
  "/",
  authenticate,
  authorize("citizen", "volunteer", "organization", "administrator"),
  getAvailableShelters
);

// Get shelters belonging to the organization
router.get(
  "/my-shelters",
  authenticate,
  authorize("organization"),
  getOrganizationShelters
);

// Submit a new shelter
router.post(
  "/",
  authenticate,
  authorize("organization"),
  createShelter
);


// Administrator: view pending shelters
router.get(
  "/pending",
  authenticate,
  authorize("administrator"),
  getPendingShelters
);

// Administrator: approve or reject a shelter
router.patch(
  "/:id/review",
  authenticate,
  authorize("administrator"),
  reviewShelter
);


export default router;
