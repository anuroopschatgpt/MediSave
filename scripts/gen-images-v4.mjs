/**
 * MediSave imagery v4 — HYPERREALISTIC pass.
 * User feedback: previous people images "look AI / not like humans" and role-card
 * images looked posterised. This pass regenerates every people-centric image with
 * a documentary, photographic realism stack (real camera + film emulation +
 * natural skin texture + anti-CGI negatives) and adds deal-accurate imagery
 * (X-ray, CT, MRI, ultrasound, ECG) so every deal shows a matching picture.
 * NEW generations only — never copies references.
 */
import ZAI from "z-ai-web-dev-sdk";
import fs from "fs";
import path from "path";

const OUT = "/home/z/my-project/public/images";
fs.mkdirSync(OUT, { recursive: true });

// ── Realism stack: makes images read as REAL photographs, not AI renders ──────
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

const JOBS = [
  // ── Role card: PATIENT (choose-your-role page) — hyperreal, exact mint tint ──
  {
    file: "onboard-patient.png",
    size: "864x1152",
    prompt:
      "Photograph of a cheerful young Indian woman in her late 20s with long dark open hair, wearing an elegant white kurti with small floral print, a tan leather bag strap across her shoulder, holding a smartphone with both hands and smiling warmly and naturally at the camera, framed from the waist up, positioned on the RIGHT half of the frame with clear space on the left. The entire background is one solid flat extremely pale pastel mint green studio backdrop (hex E9F8F0, almost white, very low saturation), completely plain with no gradient and no objects, crisp soft studio light. " +
      REAL + INDIAN + STYLE,
  },
  // ── Role card: PROVIDER (choose-your-role page) — hyperreal, exact blue tint ─
  {
    file: "onboard-provider.png",
    size: "864x1152",
    prompt:
      "Photograph of a confident handsome Indian male doctor in his early 30s with short black hair, neatly trimmed beard, warm genuine natural smile, wearing a crisp white coat over a teal scrub shirt with a stethoscope around his neck, arms gently crossed, wristwatch visible, framed from the waist up, positioned on the RIGHT half of the frame with clear space on the left. The entire background is one solid flat extremely pale pastel baby blue studio backdrop (hex EAF2FC, almost white, very low saturation), completely plain with no gradient and no objects, crisp soft studio light. " +
      REAL + INDIAN + STYLE,
  },
  // ── Join banner: WIDE composition so the wide home banner never cuts heads ──
  {
    file: "join-hero.png",
    size: "1344x768",
    prompt:
      "Wide-angle lifestyle photograph of a happy young Indian couple in their early 30s sitting relaxed together on a light beige sofa in a bright modern living room, the woman holding a smartphone showing a plain dark screen, both laughing naturally, dressed in smart casual clothes. Both faces are fully visible with generous headroom above their heads, the couple positioned in the middle vertical band of the frame, nothing important near the top or bottom edges. Soft white and pale grey minimal interior with one green plant and a large bright window, high-key clean premium advertising photography. " +
      REAL + INDIAN + STYLE,
  },
  // ── Home greeting avatar (square) — hyperreal waving lady, Bangalore park ────
  {
    file: "home-greeting.png",
    size: "1024x1024",
    prompt:
      "Square lifestyle photograph of a friendly young Indian woman with long dark hair, wearing a sage-green cotton kurta, standing in a lush green Bangalore park with a soft blurred city skyline in the far background, waving hello at the camera with a warm genuine smile, golden morning light. Her whole head is fully inside the frame with comfortable space above her hair. " +
      REAL + INDIAN + STYLE,
  },
  // ── NEW: wide healthy-family banner for the home-page bottom block ──────────
  {
    file: "healthy-family-wide.png",
    size: "1344x768",
    prompt:
      "Wide cinematic photograph of a happy Indian family — young father in a light blue shirt, mother in an elegant beige outfit, and a small daughter in a pink dress walking between them holding both parents' hands — strolling toward the camera on a sunlit tree-lined park path in Bangalore, full bodies visible with generous space above their heads, faces in the middle vertical band of the frame, lush green park, soft golden-hour glow, joyful healthy lifestyle mood. " +
      REAL + INDIAN + STYLE,
  },
  // ── Deal-accurate imagery: X-ray Chest PA (was showing a microscope!) ───────
  {
    file: "offer-xray.png",
    size: "1152x864",
    prompt:
      "A chest X-ray radiograph (PA view) displayed on a dark backlit radiology illuminator panel mounted on a clean clinic wall, the X-ray film clearly showing ribs, lungs and collar bones in classic blue-white tones, no people in frame, modern diagnostic imaging room, calm professional atmosphere. " +
      REAL + STYLE,
  },
  // ── Deal-accurate imagery: CT scan ───────────────────────────────────────────
  {
    file: "offer-ct.png",
    size: "1152x864",
    prompt:
      "Modern CT scanner machine in a bright pristine hospital imaging suite, large white gantry with a round bore, patient table, soft blue ambient lighting, no people in frame, premium medical technology photography. " +
      REAL + STYLE,
  },
  // ── Deal-accurate imagery: MRI ───────────────────────────────────────────────
  {
    file: "offer-mri.png",
    size: "1152x864",
    prompt:
      "A state-of-the-art 1.5 Tesla MRI machine in a modern imaging center, sleek white cylindrical magnet with a long bore, soft cool lighting, clean minimal room with an exam table, no people in frame, premium healthcare technology photography. " +
      REAL + STYLE,
  },
  // ── Deal-accurate imagery: Ultrasound ────────────────────────────────────────
  {
    file: "offer-ultrasound.png",
    size: "1152x864",
    prompt:
      "Modern ultrasound machine on a clinic room trolley, black-and-white grayscale sonogram image glowing on the monitor, curved ultrasound probe resting in its holder with gel, clean bright examination room in soft daylight, no people in frame. " +
      REAL + STYLE,
  },
  // ── Deal-accurate imagery: Cardiac (ECG + TMT + Echo) ───────────────────────
  {
    file: "offer-cardiac.png",
    size: "1152x864",
    prompt:
      "Close-up of a modern ECG cardiac monitor in a hospital showing a crisp green heartbeat waveform on a dark screen, a 12-lead ECG cable and electrode leads resting neatly beside it on a clean counter, soft clinical light, cardiology care concept, no people in frame. " +
      REAL + STYLE,
  },
];

let zai;
let idx = 0;
let done = 0;
const failed = [];

async function genOne(job) {
  const outPath = path.join(OUT, job.file);
  for (let attempt = 1; attempt <= 5; attempt++) {
    try {
      const res = await zai.images.generations.create({ prompt: job.prompt, size: job.size });
      const b64 = res?.data?.[0]?.base64;
      if (!b64) throw new Error("empty base64");
      const buf = Buffer.from(b64, "base64");
      if (buf.length < 20000) throw new Error("suspiciously small image");
      fs.writeFileSync(outPath, buf);
      done++;
      console.log(`OK [${done}/${JOBS.length}] ${job.file} (${Math.round(buf.length / 1024)} KB)`);
      return;
    } catch (e) {
      console.error(`FAIL ${job.file} attempt ${attempt}: ${e.message.slice(0, 140)}`);
      if (attempt === 5) {
        failed.push(job.file);
        done++;
      } else {
        // generous backoff — the image API rate-limits aggressively (429)
        await new Promise((r) => setTimeout(r, 8000 * attempt));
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
  const WORKERS = Number(process.env.WORKERS ?? "2");
  await Promise.all(Array.from({ length: WORKERS }, () => worker()));
  console.log(`\nDone in ${Math.round((Date.now() - t0) / 1000)}s. OK: ${JOBS.length - failed.length}, FAILED: ${failed.length}`);
  if (failed.length) {
    console.log("Failed files:", failed.join(", "));
    process.exitCode = 2;
  }
}

main();
