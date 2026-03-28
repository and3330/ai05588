import { Router, type IRouter } from "express";
import healthRouter from "./health";
import authRouter from "./auth";
import lessonsRouter from "./lessons";
import assignmentsRouter from "./assignments";
import openaiRouter from "./openai/index";
import adminRouter from "./admin";
import creditsRouter from "./credits";
import arkImagesRouter from "./ark-images";
import arkVideosRouter from "./ark-videos";
import generationsRouter from "./generations";
import aiToolsRouter from "./ai-tools";
import stripeRouter from "./stripe";
import storageRouter from "./storage";
import sharedToolsRouter from "./shared-tools";
import notifyRouter from "./notify";
import boardRouter from "./board";

const router: IRouter = Router();

router.use(healthRouter);
router.use(authRouter);
router.use(lessonsRouter);
router.use(assignmentsRouter);
router.use(openaiRouter);
router.use(adminRouter);
router.use(creditsRouter);
router.use(arkImagesRouter);
router.use(arkVideosRouter);
router.use(generationsRouter);
router.use(aiToolsRouter);
router.use(stripeRouter);
router.use(storageRouter);
router.use(sharedToolsRouter);
router.use(notifyRouter);
router.use(boardRouter);

export default router;
