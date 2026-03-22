import { Router, type IRouter } from "express";
import healthRouter from "./health";
import authRouter from "./auth";
import lessonsRouter from "./lessons";
import assignmentsRouter from "./assignments";
import openaiRouter from "./openai/index";
import adminRouter from "./admin";

const router: IRouter = Router();

router.use(healthRouter);
router.use(authRouter);
router.use(lessonsRouter);
router.use(assignmentsRouter);
router.use(openaiRouter);
router.use(adminRouter);

export default router;
