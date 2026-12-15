/**
 * MediSave opening-page + greeting imagery v2 — NEW generations on the visual
 * lines of the user's three reference shots (sky-blue serenity, golden-hour
 * splash lady, mint/sky onboarding cards). Never copies the references.
 * Output: /home/z/my-project/public/images/
 */
import ZAI from "z-ai-web-dev-sdk";
import fs from "fs";
import path from "path";

const OUT = "/home/z/my-project/public/images";
fs.mkdirSync(OUT, { recursive: true });

const STYLE =
  "premium healthcare brand photography, ultra realistic, extremely high detail, 8k quality, " +
  "soft natural lighting, clean minimal composition, professional color grading with soft teal-green and sky-blue tones, sharp focus, no text, no watermark";

const JOBS = [
  // ── Splash (medisave5 lines): full-bleed sky → lady → green hills ──────────
  {
    file: "splash-hero.png",
    size: "768x1344",
    prompt:
      "Vertical cinematic lifestyle photo composed in three clean horizontal bands. TOP 35 percent: bright clear blue sky with soft white clouds only, completely empty sky with generous negative space. MIDDLE: a beautiful young Indian woman seen from behind at a three-quarter angle, long dark brown flowing hair blowing gently in the breeze, eyes closed with a serene blissful smile, face lifted toward warm sunlight, wearing a clean white t-shirt, arms stretched wide open in a freeing gesture, golden-hour rim light glowing on her hair. BOTTOM 25 percent: lush rolling green park hills with sunlit trees and a soft hazy modern Indian city skyline far below, warm golden light. Uplifting hopeful premium wellness mood, " +
    STYLE,
  },
  // ── Welcome (medisave2 lines): family lower-half, clean sky headroom ───────
  {
    file: "welcome-family.png",
    size: "864x1152",
    prompt:
      "Premium studio photograph of a happy Indian family of three, framed in the lower half of the image with the upper 45 percent being clean pale blue sky with dreamy soft white clouds and very subtle faint mint plus-sign shapes. Father in his early 30s with a trimmed beard wearing a light blue shirt standing slightly behind on the right, mother with long dark wavy hair in a soft mint-green top on the left, cute 6-year-old daughter in a light blue polo t-shirt standing between them in front, all three smiling warmly at the camera, gentle even daylight, joyful trustworthy healthcare mood, " +
    STYLE,
  },
  // ── Choose-role cards (medisave3 lines) ────────────────────────────────────
  {
    file: "onboard-patient.png",
    size: "864x1152",
    prompt:
      "Photograph of a cheerful young Indian woman with long dark open hair, wearing an elegant white floral printed kurti with a brown bag strap across her shoulder, holding a smartphone with both hands and smiling warmly at the camera, framed from the waist up and positioned on the right side of the frame, clean soft mint-green gradient studio background with a subtle pale heart shape on the left, soft even lighting, healthcare app onboarding style, " +
    STYLE,
  },
  {
    file: "onboard-provider.png",
    size: "864x1152",
    prompt:
      "Photograph of a confident Indian male doctor in his early 30s with short black hair and a warm genuine smile, wearing a crisp white coat over blue scrubs with a stethoscope around his neck, arms crossed, wristwatch visible, framed from the waist up and positioned on the right side of the frame, clean soft light-blue gradient studio background with a subtle pale plus-sign shape on the left, soft even lighting, healthcare app onboarding style, " +
    STYLE,
  },
  // ── Logged-in home greeting banner (Indian context, morning warmth) ────────
  {
    file: "home-greeting.png",
    size: "1152x864",
    prompt:
      "Bright cheerful photo of a happy young Indian woman in her late 20s wearing a casual mint-green kurti, holding a smartphone in one hand and waving hello with a warm natural smile, standing on a sunlit green park path with soft golden morning light, lush trees and a soft hazy Bangalore skyline bokeh in the background, fresh optimistic start-of-day mood, " +
    STYLE,
  },
];

const forceList = (process.env.FORCE_LIST ?? "").split(",").map((s) => s.trim()).filter(Boolean);

let zai;
let idx = 0;
let done = 0;
const failed = [];

async function genOne(job) {
  const outPath = path.join(OUT, job.file);
  if (forceList.length && !forceList.includes(job.file)) return;
  for (let attempt = 1; attempt <= 3; attempt++) {
    try {
      const res = await zai.images.generations.create({ prompt: job.prompt, size: job.size });
      const b64 = res?.data?.[0]?.base64;
      if (!b64) throw new Error("empty base64");
      const buf = Buffer.from(b64, "base64");
      if (buf.length < 20000) throw new Error("suspiciously small image");
      fs.writeFileSync(outPath, buf);
      done++;
      console.log(`✓ [${done}/${JOBS.length}] ${job.file} (${Math.round(buf.length / 1024)} KB)`);
      return;
    } catch (e) {
      console.error(`✗ ${job.file} attempt ${attempt}: ${e.message}`);
      if (attempt === 3) {
        failed.push(job.file);
        done++;
      } else {
        await new Promise((r) => setTimeout(r, 1500 * attempt));
      }
    }
  }
}

async function worker() {
  while (idx < JOBS.length) {
    const job = JOBS[idx++];
    await genOne(job);
  }
}

async function main() {
  zai = await ZAI.create();
  const t0 = Date.now();
  await Promise.all(Array.from({ length: 3 }, () => worker()));
  console.log(`\nDone in ${Math.round((Date.now() - t0) / 1000)}s. OK: ${JOBS.length - failed.length}, FAILED: ${failed.length}`);
  if (failed.length) {
    console.log("Failed files:", failed.join(", "));
    process.exitCode = 2;
  }
}

main();
