import express from "express";
import { authenticate } from "../middleware/authenticate.js";
import { authorize } from "../middleware/authorize.js";
import {
  createAssistanceRequest,
  getMyAssistanceRequests,
  cancelAssistanceRequest,
  getAssistanceRequestById,
  updateAssistanceRequest,
  getIncomingAssistanceRequests,
  updateAssistanceRequestStatus,
  getOrganizationRequestHistory,
  getApprovedVolunteers,
  assignVolunteerToRequest,
  getMyVolunteerTasks,
  updateVolunteerTaskStatus,
} from "../controllers/assistance.controller.js";

const router = express.Router();

router.post(
  "/",
  authenticate,
  authorize("citizen"),
  createAssistanceRequest
);

router.get(
  "/",
  authenticate,
  authorize("citizen"),
  getMyAssistanceRequests
);

router.patch(
  "/:id/cancel",
  authenticate,
  authorize("citizen"),
  cancelAssistanceRequest
);

router.get(
  "/incoming",
  authenticate,
  authorize("organization"),
  getIncomingAssistanceRequests
);

router.get(
  "/organization-history",
  authenticate,
  authorize("organization"),
  getOrganizationRequestHistory
);

// Organization: view approved volunteers
router.get(
  "/volunteers",
  authenticate,
  authorize("organization"),
  getApprovedVolunteers
);

// Volunteer: view assigned tasks
router.get(
  "/volunteer-tasks",
  authenticate,
  authorize("volunteer"),
  getMyVolunteerTasks
);

router.get(
  "/:id",
  authenticate,
  authorize("citizen"),
  getAssistanceRequestById
);

router.patch(
  "/:id",
  authenticate,
  authorize("citizen"),
  updateAssistanceRequest
);

router.patch(
  "/:id/status",
  authenticate,
  authorize("organization"),
  updateAssistanceRequestStatus
);


// Organization: assign a volunteer to an assistance request
router.patch(
  "/:id/assign/:volunteerId",
  authenticate,
  authorize("organization"),
  assignVolunteerToRequest
);

// Volunteer: update assigned task progress
router.patch(
  "/:id/volunteer-status",
  authenticate,
  authorize("volunteer"),
  updateVolunteerTaskStatus
);


export default router;