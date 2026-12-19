import { Router } from "express";
import { pool } from "@workspace/db";
import { actor, audit, route, IntegrationError } from "../lib/integrations/security";
import { requireSameOrigin } from "../lib/require-same-origin";
import {
  SEMINAR_PAGE_SLUGS, getCourseSeminar, parseSeminarInput, seminarEmbedUrl, seminarSlug, seminarThanksUrl,
} from "../lib/courseSeminar";

const router = Router();

/** What a sales page needs to choose its buttons. Never includes anything but the public live-room ID. */
router.get("/course-seminars/:slug", route(async (req, res) => {
  const slug = seminarSlug(req.params.slug);
  const setting = await getCourseSeminar(slug);
  res.set("Cache-Control", "no-store");
  if (setting.mode !== "seminar") { res.json({ mode: "purchase", webinarId: null, title: null }); return; }
  res.json({ mode: "seminar", webinarId: setting.webinarId, title: setting.title });
}));

async function adminView(slug: string) {
  const setting = await getCourseSeminar(slug);
  return {
    ...setting,
    supported: SEMINAR_PAGE_SLUGS.includes(slug),
    embedUrl: setting.webinarId ? seminarEmbedUrl(setting.webinarId) : null,
    thanksUrl: seminarThanksUrl(slug),
  };
}
async function requireCourse(slug: string) {
  const { rowCount } = await pool.query("SELECT 1 FROM courses WHERE slug=$1", [slug]);
  if (!rowCount) throw new IntegrationError(404, "找不到課程");
}

router.get("/admin/course-seminars/:slug", route(async (req, res) => {
  await actor(req.session.userId, true);
  const slug = seminarSlug(req.params.slug);
  await requireCourse(slug);
  res.set("Cache-Control", "no-store").json(await adminView(slug));
}));

router.put("/admin/course-seminars/:slug", requireSameOrigin, route(async (req, res) => {
  const user = await actor(req.session.userId, true);
  const slug = seminarSlug(req.params.slug);
  await requireCourse(slug);
  const input = parseSeminarInput(req.body);
  if (input.mode === "seminar" && !SEMINAR_PAGE_SLUGS.includes(slug)) {
    throw new IntegrationError(409, "這門課的銷售頁還沒有接上說明會報名，暫時不能切換");
  }
  await pool.query(`INSERT INTO course_seminars(course_slug,mode,webinar_id,title,updated_by,updated_at)
    VALUES($1,$2,$3,$4,$5,now())
    ON CONFLICT(course_slug) DO UPDATE SET mode=EXCLUDED.mode,
      webinar_id=COALESCE(EXCLUDED.webinar_id,course_seminars.webinar_id),
      title=COALESCE(EXCLUDED.title,course_seminars.title),
      updated_by=EXCLUDED.updated_by,updated_at=now()`,
    [slug, input.mode, input.webinarId, input.title, user.id]);
  await audit(user.id, null, `course_seminar.${input.mode}`, "success");
  res.json(await adminView(slug));
}));

export default router;
