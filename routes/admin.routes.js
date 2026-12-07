
import express from "express";
import { authenticate } from "../middleware/authenticate.js";
import { authorize } from "../middleware/authorize.js";
import {
  getAllUsers,
  updateUserRole,
} from "../controllers/admin.controller.js";

const router = express.Router();

router.use(authenticate, authorize("administrator"));

router.get("/users", getAllUsers);
router.patch("/users/:id/role", updateUserRole);

export default router;
