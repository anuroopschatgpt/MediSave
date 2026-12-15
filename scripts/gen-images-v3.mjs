/**
 * MediSave imagery v3 — Apple-era refresh.
 * - Replace every image that showed non-Indian models (splash lady, dental offer,
 *   apollo reception, lifeline lab, healthplus blood-draw, wellmove physio, harmony lobby)
 * - Onboarding pair regenerated on EXACT solid card tints so the sign-up cards read
 *   crisp (no washed scrim) and blend seamlessly like the reference
 * - New: Ananya female avatar, tall family-walk for the desktop closing card,
 *   join-hero for the home "Join MediSave" banner
 * NEW generations only — never copies references.
 */
import ZAI from "z-ai-web-dev-sdk";
import fs from "fs";
import path from "path";

const OUT = "/home/z/my-project/public/images";
fs.mkdirSync(OUT, { recursive: true });

const STYLE =
  "premium healthcare brand photography, ultra realistic, extremely high detail, 8k quality, " +
  "soft natural lighting, clean minimal composition, professional color grading, sharp focus, no text, no watermark";

const INDIAN =
  "The people are Indian with warm brown skin tones and authentic Indian features. ";

const JOBS = [
  // ── Splash (medisave5 lines): sky → Indian lady → green hills ──────────────
  {
    file: "splash-hero.png",
    size: "768x1344",
    prompt:
      "Vertical cinematic lifestyle photo composed in three clean horizontal bands. TOP 35 percent: bright clear blue sky with soft white clouds only, completely empty sky with generous negative space. MIDDLE: a beautiful young Indian woman seen in profile at a three-quarter angle, long dark brown-black flowing hair blowing gently in the breeze, eyes closed with a serene blissful smile, face lifted toward warm golden sunlight, wearing a clean white t-shirt, arms stretched wide open in a freeing gesture, golden-hour rim light glowing on her hair. BOTTOM 25 percent: lush rolling green park hills with sunlit trees and a soft hazy modern Bangalore city skyline far below, warm golden light. Uplifting hopeful premium wellness mood, " +
      INDIAN + STYLE,
  },
  // ── Dental offer tile: Indian woman's smile with dental mirror ─────────────
  {
    file: "offer-dental.png",
    size: "1344x768",
    prompt:
      "Close-up beauty photograph of a happy young Indian woman with a perfect bright white smile, holding a slim silver dental mirror instrument near her teeth, long dark hair, flawless warm brown skin, soft mint-green studio background, dental care advertising style, " +
      INDIAN + STYLE,
  },
  // ── Apollo clinic: Indian receptionist at bright clinic front desk ─────────
  {
    file: "agency-apollo-clinic.png",
    size: "1152x864",
    prompt:
      "Bright modern Indian clinic reception, a friendly Indian female receptionist in a crisp white coat standing behind a curved white front desk with a computer, smiling softly, teal-green accent wall with subtle lotus logo behind her, potted indoor plants, large sunny window, premium clean healthcare interior, " +
      INDIAN + STYLE,
  },
  // ── Lifeline diagnostics: Indian lab technician ─────────────────────────────
  {
    file: "agency-lifeline-diagnostics.png",
    size: "1152x864",
    prompt:
      "Modern diagnostics laboratory in India, an Indian female lab technician in a white lab coat examining a blood sample test tube with focused attention, automated analyzer machines and racks of blood tubes on clean benches, bright clinical daylight, " +
      INDIAN + STYLE,
  },
  // ── Healthplus diagnostics: Indian patient + phlebotomist ───────────────────
  {
    file: "agency-healthplus-diagnostics.png",
    size: "1152x864",
    prompt:
      "Indian diagnostic clinic blood collection room, a gloved Indian female phlebotomist in light blue scrubs gently drawing a blood sample from a relaxed smiling young Indian male patient seated in a comfortable chair, bright pale blue walls, modern lab equipment in background, caring professional mood, " +
      INDIAN + STYLE,
  },
  // ── Wellmove physiotherapy: Indian physiotherapist + patient ────────────────
  {
    file: "agency-wellmove-physiotherapy.png",
    size: "1152x864",
    prompt:
      "Bright physiotherapy studio in India, an Indian female physiotherapist in light blue scrubs guiding a young Indian male patient through a resistance band shoulder exercise, exercise balls and therapy equipment in soft-focus background, encouraging professional mood, " +
      INDIAN + STYLE,
  },
  // ── Harmony hospital lobby: Indian staff & visitors ─────────────────────────
  {
    file: "agency-harmony-multispeciality-hospital.png",
    size: "1152x864",
    prompt:
      "Spacious modern multispeciality hospital lobby in Bangalore with floor-to-ceiling windows, Indian nurses in blue scrubs and Indian doctors in white coats walking and talking near a curved wooden reception desk, warm welcoming healthcare atmosphere, " +
      INDIAN + STYLE,
  },
  // ── Onboarding pair on EXACT card tints (sign-up cards, reference medisave3)
  {
    file: "onboard-patient.png",
    size: "864x1152",
    prompt:
      "Photograph of a cheerful young Indian woman with long dark open hair, wearing an elegant white floral printed kurti with a brown bag strap across her shoulder, holding a smartphone with both hands and smiling warmly at the camera, framed from the waist up and positioned on the RIGHT half of the frame, the entire background is one solid flat EXTREMELY PALE pastel mint green color (hex E9F8F0, very light, almost white, low saturation) with no gradient and no objects, crisp studio lighting, healthcare app onboarding style, " +
      INDIAN + STYLE,
  },
  {
    file: "onboard-provider.png",
    size: "864x1152",
    prompt:
      "Photograph of a confident handsome Indian male doctor in his early 30s with short black hair and a warm genuine smile, wearing a crisp white coat over blue scrubs with a stethoscope around his neck, arms crossed, wristwatch visible, framed from the waist up and positioned on the RIGHT half of the frame, the entire background is one solid flat EXTREMELY PALE pastel baby blue color (hex EAF2FC, very light, almost white, low saturation) with no gradient and no objects, crisp studio lighting, healthcare app onboarding style, " +
      INDIAN + STYLE,
  },
  // ── Ananya (female reviewer) avatar ─────────────────────────────────────────
  {
    file: "avatar-ananya.png",
    size: "1024x1024",
    prompt:
      "Head-and-shoulders portrait of a cheerful Indian woman in her late 20s named Ananya, long dark hair loosely open, warm friendly smile looking at camera, wearing a casual teal top, plain soft pastel green studio background, natural even lighting, customer profile photo style, " +
      INDIAN + STYLE,
  },
  // ── Tall family walk (desktop closing card — full bodies, no crop) ──────────
  {
    file: "family-walk-tall.png",
    size: "768x1344",
    prompt:
      "Vertical photograph of a happy Indian family of three — young father in a light blue shirt, mother in an elegant white dress, small daughter in a pink dress between them holding both parents' hands — walking away down a sunlit tree-lined park path, full bodies visible from head to feet with comfortable space above their heads, lush green park with soft golden morning light through the trees, joyful healthy lifestyle mood, " +
      INDIAN + STYLE,
  },
  // ── Join MediSave home banner (bright Apple-style hero) ─────────────────────
  {
    file: "join-hero.png",
    size: "1152x864",
    prompt:
      "Bright airy lifestyle photograph of a smiling young Indian couple in their early 30s sitting relaxed on a light sofa at home, the woman holding a smartphone with a generic blank screen, both dressed in fresh casual clothes, soft white and pale grey minimal living room with a green plant, high-key clean premium advertising photography. Absolutely no text, no letters, no words, no logos anywhere in the image, " +
      INDIAN + STYLE,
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
  if (fs.existsSync(outPath) && process.env.SKIP_EXISTING === "1") {
    console.log(`↷ skip existing ${job.file}`);
    return;
  }
  for (let attempt = 1; attempt <= 5; attempt++) {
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
      console.error(`✗ ${job.file} attempt ${attempt}: ${e.message.slice(0, 140)}`);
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
  const WORKERS = Number(process.env.WORKERS ?? "1");
  const jobs = JOBS.filter((j) => !forceList.length || forceList.includes(j.file));
  await Promise.all(Array.from({ length: WORKERS }, () => worker()));
  console.log(`\nDone in ${Math.round((Date.now() - t0) / 1000)}s. OK: ${jobs.length - failed.length}, FAILED: ${failed.length}`);
  if (failed.length) {
    console.log("Failed files:", failed.join(", "));
    process.exitCode = 2;
  }
}

main();
