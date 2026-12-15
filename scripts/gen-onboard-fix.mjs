/**
 * Regenerate ONLY the two onboarding role-card photos with an EXPLICIT
 * almost-white backdrop (the previous pair came back too saturated, which
 * clashes with the exact card tints in the sign-up UI).
 */
import ZAI from "z-ai-web-dev-sdk";
import fs from "fs";
import path from "path";

const OUT = "/home/z/my-project/public/images";

const REAL =
  "Candid editorial photograph taken with a Canon EOS R5 camera and an 85mm f/1.4 lens, " +
  "natural available light, true-to-life natural skin texture with visible pores, fine facial hair " +
  "and subtle skin imperfections, unretouched documentary realism, natural color grading, " +
  "subtle Kodak Portra 400 film grain, shallow depth of field, looks like a genuine real photograph. " +
  "Strictly avoid: beauty filter, airbrushed plastic skin, waxy 3D render look, CGI, video-game graphics, " +
  "oversaturated colors, painted or illustrated look, extra fingers, deformed hands. ";

const INDIAN =
  "The people are Indian with warm brown skin tones and authentic South Asian features. ";

const STYLE = "No text, no letters, no watermark, no logo anywhere in the image.";

const BG_PATIENT =
  "CRITICAL BACKGROUND REQUIREMENT: the backdrop behind the person is a nearly WHITE pastel mint " +
  "colour, hex E9F8F0 — an extremely light, washed-out, 95-percent-white green with barely any tint, " +
  "like white paper with the faintest hint of mint. It fills the entire background edge to edge, " +
  "perfectly flat and even, with no gradient, no vignette and no objects. ";

const BG_PROVIDER =
  "CRITICAL BACKGROUND REQUIREMENT: the backdrop behind the doctor is a nearly WHITE pastel blue " +
  "colour, hex EAF2FC — an extremely light, washed-out, 95-percent-white blue with barely any tint, " +
  "like white paper with the faintest hint of sky blue. It fills the entire background edge to edge, " +
  "perfectly flat and even, with no gradient, no vignette and no objects. ";

const JOBS = [
  {
    file: "onboard-patient.png",
    size: "864x1152",
    prompt:
      "Photograph of a cheerful young Indian woman in her late 20s with long dark open hair, wearing an elegant white kurti with small floral print, a tan leather bag strap across her shoulder, holding a smartphone with both hands and smiling warmly and naturally at the camera, framed from the waist up, positioned on the RIGHT half of the frame with clear empty space on the left. " +
      BG_PATIENT + REAL + INDIAN + STYLE,
  },
  {
    file: "onboard-provider.png",
    size: "864x1152",
    prompt:
      "Photograph of a confident handsome Indian male doctor in his early 30s with short black hair, neatly trimmed beard, warm genuine natural smile, wearing a crisp white coat over a teal scrub shirt with a stethoscope around his neck, arms gently crossed, wristwatch visible, framed from the waist up, positioned on the RIGHT half of the frame with clear empty space on the left. " +
      BG_PROVIDER + REAL + INDIAN + STYLE,
  },
];

const zai = await ZAI.create();
for (const job of JOBS) {
  for (let attempt = 1; attempt <= 5; attempt++) {
    try {
      const res = await zai.images.generations.create({ prompt: job.prompt, size: job.size });
      const b64 = res?.data?.[0]?.base64;
      if (!b64) throw new Error("empty base64");
      const buf = Buffer.from(b64, "base64");
      if (buf.length < 20000) throw new Error("suspiciously small image");
      fs.writeFileSync(path.join(OUT, job.file), buf);
      console.log(`OK ${job.file} (${Math.round(buf.length / 1024)} KB)`);
      break;
    } catch (e) {
      console.error(`FAIL ${job.file} attempt ${attempt}: ${e.message.slice(0, 120)}`);
      if (attempt === 5) process.exitCode = 2;
      else await new Promise((r) => setTimeout(r, 8000 * attempt));
    }
  }
}
