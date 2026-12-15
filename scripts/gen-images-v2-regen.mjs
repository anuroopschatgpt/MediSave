/**
 * Regen pass for two opening images: splash-hero (previous had baked-in band
 * labels) and welcome-family (previous pass had non-Indian features).
 */
import ZAI from "z-ai-web-dev-sdk";
import fs from "fs";
import path from "path";

const OUT = "/home/z/my-project/public/images";

const STYLE =
  "premium healthcare brand photography, ultra realistic, extremely high detail, 8k quality, " +
  "soft natural lighting, clean minimal composition, professional color grading, sharp focus, " +
  "absolutely no text, no letters, no numbers, no labels, no watermarks, no graphics overlays";

const JOBS = [
  {
    file: "splash-hero.png",
    size: "768x1344",
    prompt:
      "Vertical cinematic lifestyle photograph. The top portion of the frame is only a clear bright blue sky with a few soft white clouds, completely empty and clean. In the center, a beautiful young Indian woman with warm brown skin, seen from behind at a three-quarter angle, long dark brown flowing hair blowing gently in the breeze, eyes closed with a serene blissful smile, face lifted toward the warm sunlight, wearing a clean white t-shirt, arms stretched wide open in a freeing joyful gesture, golden-hour rim light glowing on her hair. The lower portion of the frame shows lush sunlit green rolling park hills with trees and a soft hazy modern Indian city skyline far in the distance, warm golden light over the greenery. Uplifting hopeful premium wellness mood, " +
      STYLE,
  },
  {
    file: "welcome-family.png",
    size: "864x1152",
    prompt:
      "Premium studio photograph of a happy young Indian family of three with warm brown skin and distinctly Indian facial features, all smiling warmly at the camera. Father in his early thirties with short black hair and a neatly trimmed beard wearing a light blue shirt standing slightly behind on the right, mother with long dark wavy hair wearing a soft mint-green top on the left, their cute six-year-old daughter with long dark plaits wearing a light blue polo t-shirt standing between them in front. They are framed in the lower half of the image, the upper portion being only clean pale blue sky with dreamy soft white clouds, gentle even daylight, joyful trustworthy healthcare mood, " +
      STYLE,
  },
];

let zai;
const CONCURRENCY = 2;
let idx = 0;
const failed = [];

async function genOne(job) {
  const outPath = path.join(OUT, job.file);
  for (let attempt = 1; attempt <= 3; attempt++) {
    try {
      const res = await zai.images.generations.create({ prompt: job.prompt, size: job.size });
      const b64 = res?.data?.[0]?.base64;
      if (!b64) throw new Error("empty base64");
      const buf = Buffer.from(b64, "base64");
      if (buf.length < 20000) throw new Error("suspiciously small image");
      fs.writeFileSync(outPath, buf);
      console.log(`✓ ${job.file} (${Math.round(buf.length / 1024)} KB)`);
      return;
    } catch (e) {
      console.error(`✗ ${job.file} attempt ${attempt}: ${e.message}`);
      if (attempt === 3) failed.push(job.file);
      else await new Promise((r) => setTimeout(r, 1500 * attempt));
    }
  }
}

async function worker() {
  while (idx < JOBS.length) await genOne(JOBS[idx++]);
}

async function main() {
  zai = await ZAI.create();
  await Promise.all(Array.from({ length: CONCURRENCY }, () => worker()));
  if (failed.length) {
    console.log("FAILED:", failed.join(", "));
    process.exitCode = 2;
  }
}

main();
