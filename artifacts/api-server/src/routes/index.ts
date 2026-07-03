import { Router, type IRouter } from "express";
import healthRouter from "./health";
import authRouter from "./auth";
import doctorsRouter from "./doctors";
import appointmentsRouter from "./appointments";
import adminRouter from "./admin";
import dashboardRouter from "./dashboard";
import specializationsRouter from "./specializations";

const router: IRouter = Router();

router.use(healthRouter);
router.use(authRouter);
router.use(doctorsRouter);
router.use(appointmentsRouter);
router.use(adminRouter);
router.use(dashboardRouter);
router.use(specializationsRouter);

export default router;
