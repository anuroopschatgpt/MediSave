/** One-off: regenerate splash-woman.png with explicit no-text constraint. */
import ZAI from "z-ai-web-dev-sdk";
import fs from "fs";

const prompt =
  "Cinematic photograph of a beautiful young Indian woman seen from behind at a three-quarter angle, long dark flowing hair blowing gently in the breeze, eyes closed with a serene happy smile, wearing a clean white t-shirt, golden sunset light glowing on her face, she lifts her face toward a bright blue sky with soft white clouds, lush green trees below with a distant modern city skyline, golden hour rim light, uplifting hopeful mood, " +
  "premium healthcare brand photography, ultra realistic, extremely high detail, 8k quality, soft natural lighting, clean minimal composition, professional color grading with soft teal-green and white tones, sharp focus, " +
  "absolutely no text, no words, no letters, no typography, no logos, no watermarks, no captions, no labels, pure image only";

const zai = await ZAI.create();
for (let attempt = 1; attempt <= 4; attempt++) {
  try {
    const res = await zai.images.generations.create({ prompt, size: "768x1344" });
    const b64 = res?.data?.[0]?.base64;
    if (!b64) throw new Error("empty");
    const buf = Buffer.from(b64, "base64");
    if (buf.length < 20000) throw new Error("too small");
    fs.writeFileSync("/home/z/my-project/public/images/splash-woman.png", buf);
    console.log(`splash-woman.png regenerated (${Math.round(buf.length / 1024)} KB)`);
    process.exit(0);
  } catch (e) {
    console.error(`attempt ${attempt}: ${e.message ?? e}`);
    await new Promise((r) => setTimeout(r, 2000 * attempt));
  }
}
process.exit(2);
