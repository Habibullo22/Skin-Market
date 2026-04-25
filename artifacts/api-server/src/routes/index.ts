import { Router, type IRouter } from "express";
import healthRouter from "./health";
import skinozRouter from "./skinoz";

const router: IRouter = Router();

router.use(healthRouter);
router.use(skinozRouter);

export default router;
