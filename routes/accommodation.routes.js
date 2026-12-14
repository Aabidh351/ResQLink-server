
import express from "express";

import { authenticate } from "../middleware/authenticate.js";
import { authorize } from "../middleware/authorize.js";

import {
  createAccommodationRequest,
  getMyAccommodationRequests,
  getOrganizationAccommodationRequests,
  reviewAccommodationRequest,
  completeAccommodationRequest,
} from "../controllers/accommodation.controller.js";

const router = express.Router();

// Citizen: submit an accommodation request
router.post(
  "/",
  authenticate,
  authorize("citizen"),
  createAccommodationRequest
);

// Citizen: view their requests
router.get(
  "/mine",
  authenticate,
  authorize("citizen"),
  getMyAccommodationRequests
);

// Organization: view requests for its shelters
router.get(
  "/organization",
  authenticate,
  authorize("organization"),
  getOrganizationAccommodationRequests
);

// Organization: accept or reject a request
router.patch(
  "/:id/review",
  authenticate,
  authorize("organization"),
  reviewAccommodationRequest
);

// Organization: mark an accepted request as completed
router.patch(
  "/:id/complete",
  authenticate,
  authorize("organization"),
  completeAccommodationRequest
);

export default router;
