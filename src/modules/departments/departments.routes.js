import { Router } from "express";
import { asyncHandler } from "../../utils/asyncHandler.js";
import { listDepartments } from "./departments.controller.js";

const router = Router();
router.get("/", asyncHandler(listDepartments));
export default router;
