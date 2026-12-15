/**
 * Onboarding role-card pair — final pass.
 * Neutral light-grey studio backdrop (premium, matches BOTH card tints when
 * presented as a rounded photo panel) + the hyperrealism stack.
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

const BG =
  "The backdrop is a soft light grey seamless studio paper (neutral warm grey, evenly lit, " +
  "slightly brighter behind the subject, gentle natural falloff at the edges), completely plain " +
  "with no objects and no patterns. ";

const JOBS = [
  {
    file: "onboard-patient.png",
    size: "864x1152",
    prompt:
      "Vertical portrait photograph of a cheerful young Indian woman in her late 20s with long dark open hair, wearing an elegant off-white kurti with a small floral print and a tan leather bag strap across her shoulder, holding a smartphone with both hands, smiling warmly and naturally at the camera, framed from the waist up, subject centred with comfortable headroom. " +
      BG + REAL + INDIAN + STYLE,
  },
  {
    file: "onboard-provider.png",
    size: "864x1152",
    prompt:
      "Vertical portrait photograph of a confident handsome Indian male doctor in his early 30s with short black hair, neatly trimmed short beard, warm genuine natural smile, wearing a crisp white coat over a teal scrub shirt with a stethoscope around his neck, arms gently crossed, wristwatch visible, framed from the waist up, subject centred with comfortable headroom. " +
      BG + REAL + INDIAN + STYLE,
  },
];

const zai = await ZAI.create();
for (const job of JOBS) {
  let okFlag = false;
  for (let attempt = 1; attempt <= 5 && !okFlag; attempt++) {
    try {
      const res = await zai.images.generations.create({ prompt: job.prompt, size: job.size });
      const b64 = res?.data?.[0]?.base64;
      if (!b64) throw new Error("empty base64");
      const buf = Buffer.from(b64, "base64");
      if (buf.length < 20000) throw new Error("suspiciously small image");
      fs.writeFileSync(path.join(OUT, job.file), buf);
      console.log(`OK ${job.file} (${Math.round(buf.length / 1024)} KB)`);
      okFlag = true;
    } catch (e) {
      console.error(`FAIL ${job.file} attempt ${attempt}: ${e.message.slice(0, 120)}`);
      if (attempt === 5) process.exitCode = 2;
      else await new Promise((r) => setTimeout(r, 8000 * attempt));
    }
  }
}
