// MediSave — hyperrealistic 8K image set (anti-AI-look, Indian context, apple-clean)
// Regenerates every existing asset with photographic realism + adds new assets
// (prod-xray, unique agency covers, extra avatars). Same filenames = zero code break.
import ZAI from 'z-ai-web-dev-sdk';
import fs from 'fs';
import path from 'path';

const OUT = '/home/z/my-project/public/images';
if (!fs.existsSync(OUT)) fs.mkdirSync(OUT, { recursive: true });

// Anti-AI-look: real camera language, natural skin, candid, film grain, true colors
const PEOPLE = 'hyperrealistic candid editorial photograph, shot on a professional full-frame DSLR with an 85mm prime lens at f2.0, natural realistic skin texture with visible pores and fine facial hair, natural facial asymmetry, authentic candid moment, soft diffused daylight, subtle film grain, true-to-life muted colors, shallow depth of field, ultra sharp focus on eyes, photorealistic, ultra detailed, 8k quality';
const PLACE = 'hyperrealistic architectural interior photograph, shot on a full-frame DSLR with a 24mm lens, realistic materials and textures, soft natural window light, subtle film grain, true-to-life colors, photorealistic, ultra detailed, 8k quality';
const PRODUCT = 'high-end studio product photography, softbox lighting on a pure white seamless background, realistic materials, subtle natural shadows and reflections, sharp focus, photorealistic, ultra detailed, 8k quality';

const JOBS = [
  // ── Splash (medisave5) + onboarding (medisave2/3) ────────────────────────────
  { f: 'splash-woman.png', s: '768x1344', p: 'Beautiful young Indian woman with long dark wind-blown hair, eyes closed, face tilted up joyfully toward warm golden sunset light, arms relaxed outstretched, white t-shirt, lush green city park behind her with soft golden bokeh and distant buildings, serene peaceful moment, backlit sun flare through hair' },
  { f: 'welcome-family.png', s: '1344x768', p: 'Happy Indian family — handsome young father in light blue shirt, beautiful mother in cream kurta with long dark hair, smiling young daughter in pale blue top — standing close together outdoors in a bright green park with soft white sky, genuine warm smiles looking at camera, premium healthcare brand lifestyle photo' },
  { f: 'onboard-patient.png', s: '864x1152', p: 'Beautiful young Indian woman in her late 20s with long dark wavy hair, wearing an elegant printed kurti, holding a smartphone with both hands and smiling warmly while looking at camera, standing against a soft mint-green studio wall, three-quarter portrait with full head and shoulders visible' },
  { f: 'onboard-provider.png', s: '864x1152', p: 'Handsome confident Indian male doctor in his early 30s with short dark hair and neat beard, wearing a crisp white medical coat over blue scrubs with a stethoscope around his neck, arms crossed, warm genuine smile, standing against a soft light-blue studio wall, three-quarter portrait with full head visible' },

  // ── Customer avatars (Indian, gender-correct) ───────────────────────────────
  { f: 'avatar-aaranya.png', s: '1024x1024', p: 'Headshot portrait of a cheerful young Indian woman in her early 20s, long dark hair over one shoulder, warm genuine smile, wearing a teal kurta, soft pale grey studio background' },
  { f: 'avatar-rahul.png', s: '1024x1024', p: 'Headshot portrait of a smiling young Indian man in his mid 20s, short dark hair, light trimmed beard, wearing a casual navy blue shirt, soft pale grey studio background' },
  { f: 'avatar-female2.png', s: '1024x1024', p: 'Headshot portrait of a graceful Indian woman in her mid 30s, shoulder-length dark hair, subtle smile, small earrings, wearing a mustard yellow blouse, soft pale grey studio background' },
  { f: 'avatar-male2.png', s: '1024x1024', p: 'Headshot portrait of a friendly Indian man in his early 30s, short black hair, clean shaven, wearing a dark green casual shirt, soft pale grey studio background' },
  { f: 'avatar-female3.png', s: '1024x1024', p: 'Headshot portrait of a professional Indian woman doctor in her mid 40s, hair in a neat bun, confident kind smile, white coat over a saree, soft pale grey studio background' },

  // ── Doctor portraits (agency heroes / reviewers) ────────────────────────────
  { f: 'doc-aanya.png', s: '768x1344', p: 'Beautiful female Indian doctor in her early 30s with hair in a low bun, white medical coat over teal scrubs, stethoscope around neck, confident warm smile, standing in a bright modern clinic with soft daylight and green plants softly blurred behind her, waist-up portrait with full head visible' },
  { f: 'doc-mehta.png', s: '1024x1024', p: 'Distinguished senior Indian male doctor in his late 50s with greying hair and rimless glasses, white medical coat, stethoscope, kind assured smile, bright clinic corridor softly blurred behind' },
  { f: 'doc-f1.png', s: '1024x1024', p: 'Professional female Indian physician in her 40s wearing a white coat over an elegant silk saree, stethoscope, warm smile, bright modern clinic softly blurred behind' },
  { f: 'doc-f2.png', s: '1024x1024', p: 'Young female Indian doctor in her late 20s with open dark hair, white coat, stethoscope, gentle friendly smile, holding a clipboard, bright clinic room softly blurred behind' },
  { f: 'doc-f3.png', s: '1024x1024', p: 'Female Indian pediatrician in her 30s with a warm motherly smile, white coat over a pastel pink saree, stethoscope with a colorful cover, bright clinic softly blurred behind' },
  { f: 'doc-m1.png', s: '1024x1024', p: 'Indian male consultant physician in his late 40s with salt-and-pepper hair and neat moustache, white coat, stethoscope, calm confident expression, clinic office softly blurred behind' },
  { f: 'doc-m2.png', s: '1024x1024', p: 'Young male Indian doctor in his early 30s with friendly grin and short curly hair, white coat rolled up sleeves, stethoscope, modern bright clinic softly blurred behind' },
  { f: 'doc-m3.png', s: '1024x1024', p: 'Indian male surgeon in his mid 30s wearing surgical scrubs with a white coat, stethoscope, short beard, arms folded, hospital corridor softly blurred behind' },

  // ── Unique agency covers (every agency a different real place) ──────────────
  { f: 'clinic-apollo.png', s: '1024x1024', p: 'Modern upscale Indian clinic reception, curved white front desk with a smiling Indian female receptionist in a navy uniform greeting a patient, indoor plants, warm wood accents, soft daylight' },
  { f: 'agency-healthplus.png', s: '1024x1024', p: 'Clean modern diagnostics laboratory sample-collection counter in India, friendly Indian female phlebotomist in white coat applying a tourniquet on a seated young male patient arm, bright clinical lighting' },
  { f: 'agency-lifeline.png', s: '1024x1024', p: 'Modern pathology laboratory in India, focused Indian lab technician in white coat examining a rack of blood sample tubes, microscopes and analysers softly blurred behind, cool clinical daylight' },
  { f: 'agency-sunrise.png', s: '1024x1024', p: 'Modern dental operatory room, Indian dentist in white coat with loupes smiling beside a reclined dental chair, overhead dental light, clean mint and white interior, no patient' },
  { f: 'agency-clearsight.png', s: '1024x1024', p: 'Eye care clinic exam room, Indian optometrist woman in white coat conducting a slit-lamp eye examination on a middle-aged Indian male patient, clean modern interior, soft daylight' },
  { f: 'agency-mediplus.png', s: '1024x1024', p: 'Bright modern Indian pharmacy interior, Indian male pharmacist in white coat arranging medicine boxes on tidy shelves, well-organized shelves of packaged medicines softly blurred' },
  { f: 'agency-wellmove.png', s: '1024x1024', p: 'Physiotherapy studio in India, male Indian physiotherapist guiding a young Indian woman through a shoulder band exercise on a treatment table, bright airy studio with plants' },
  { f: 'agency-serenecare.png', s: '1024x1024', p: 'Compassionate Indian female home-nurse in a light blue uniform gently holding hands of a smiling elderly Indian woman sitting in an armchair in a warm sunlit living room' },
  { f: 'agency-harmony.png', s: '1024x1024', p: 'Modern multispeciality hospital atrium lobby in India with a curved reception desk, subtle teal accents, indoor trees, a few visitors walking softly blurred, bright daylight from a skylight' },
  { f: 'agency-radiant.png', s: '1024x1024', p: 'Dermatology consultation room, Indian female dermatologist in white coat with a dermatoscope discussing skincare with a young Indian woman patient, clean modern clinic interior' },
  { f: 'agency-primescan.png', s: '1024x1024', p: 'Advanced MRI scan room in a modern Indian imaging centre, sleek white MRI machine with its bed, soft ambient cove lighting, radiology technician adjusting the console glass window in background' },

  // ── Deal / offer cards (hyperreal product & clinical photography) ───────────
  { f: 'offer-diagnostic.png', s: '1344x768', p: 'Pathology blood test concept: rack of blood sample tubes with green and lavender caps beside a modern laboratory analyser, crisp clinical white counter, soft daylight' },
  { f: 'offer-dental.png', s: '1344x768', p: 'Dental care concept: perfect natural smile of a young Indian woman, dentist gloved hand holding a dental mirror near her teeth, modern dental clinic softly blurred behind' },
  { f: 'offer-eye.png', s: '1344x768', p: 'Eye examination concept: sleek modern phoropter eye-testing instrument in sharp focus with a young Indian woman patient seated behind it at the eye chart, clean optical clinic' },
  { f: 'offer-package.png', s: '1344x768', p: 'Premium full-body health checkup package flat lay: stethoscope arranged in a heart shape around a clipboard with a medical report, green apple and water bottle on a clean white counter, top-down studio composition' },
  { f: 'promo-checkup.png', s: '1344x768', p: 'Friendly Indian female doctor in white coat handing a printed health report to a smiling young Indian woman across a consultation desk, bright modern clinic with plants, warm genuine moment' },

  // ── Product tiles ────────────────────────────────────────────────────────────
  { f: 'prod-checkup.png', s: '1024x1024', p: 'Health checkup kit: stethoscope with a chest piece, digital thermometer and a clipboard with blank medical report sheet, arranged neatly' },
  { f: 'prod-hba1c.png', s: '1024x1024', p: 'Diabetes HbA1c test concept: compact white glucose meter with a single blood sample tube with lavender cap and a few test strips' },
  { f: 'prod-thyroid.png', s: '1024x1024', p: 'Candid documentary photo inside a small Indian pathology lab: three plastic blood collection tubes with plain blue and yellow caps standing in a simple white rack on a laminate counter, an empty grey wall softly out of focus behind, cool fluorescent tube light with weak morning window light, no paper, no labels, no text anywhere in the scene, no machines, unretouched candid photograph, hyperrealistic, indistinguishable from a real photograph, no people, no hands' },
  { f: 'prod-strips.png', s: '1024x1024', p: 'Compact box of glucose test strips in white and teal packaging with completely blank unprintable surfaces, a single foil strip pack leaning against it' },
  { f: 'prod-multivitamin.png', s: '1024x1024', p: 'White supplement bottle of multivitamin tablets with a green cap and completely blank label, fresh orange slices beside it' },
  { f: 'prod-vitamind.png', s: '1024x1024', p: 'Vitamin D3 supplement bottle with a sunny yellow cap and completely blank label, soft warm sunlight and a small shadow play beside it' },
  { f: 'prod-medicine.png', s: '1024x1024', p: 'Blister strips of white round tablets fanned out beside an amber glass pharmacy bottle with completely blank label' },
  { f: 'prod-xray.png', s: '1024x1024', p: 'Medical imaging concept: a chest X-ray radiograph film (PA view) clipped on a glowing white viewing lightbox, dark radiology room corner, the translucent ribcage film sharply in focus' },

  // ── Banners (heads fully visible!) ──────────────────────────────────────────
  { f: 'footer-family.png', s: '1344x768', p: 'Joyful Indian family of four — father in a light shirt, mother in an elegant kurta, young son and daughter — walking hand-in-hand toward the camera on a sunlit green park lawn, generous headroom above their heads, full bodies visible, golden evening backlight through the trees' },
  { f: 'family-walk.png', s: '864x1152', p: 'Happy Indian family of four walking away hand in hand down a sunlit green park path, father mother young son and daughter, warm golden-hour backlight through the trees, generous headroom, vertical composition' },
];

async function main() {
  const zai = await ZAI.create();
  let ok = 0, fail = 0;
  const failed = [];
  for (const job of JOBS) {
    const out = path.join(OUT, job.f);
    const style = PEOPLE;
    let done = false;
    for (let attempt = 1; attempt <= 3 && !done; attempt++) {
      try {
        const r = await zai.images.generations.create({ prompt: `${job.p}, ${style}`, size: job.s });
        const b64 = r?.data?.[0]?.base64;
        if (!b64) throw new Error('empty base64');
        fs.writeFileSync(out, Buffer.from(b64, 'base64'));
        console.log(`OK ${job.f} (${job.s}, ${(fs.statSync(out).size / 1024).toFixed(0)} KB)`);
        done = true; ok++;
      } catch (e) {
        console.warn(`FAIL ${job.f} attempt ${attempt}: ${e.message}`);
        if (attempt < 3) await new Promise(res => setTimeout(res, 1500 * attempt));
        else { fail++; failed.push(job.f); }
      }
    }
  }
  console.log(`DONE ok=${ok} fail=${fail}${failed.length ? ' -> ' + failed.join(',') : ''}`);
}

main().catch(e => { console.error('FATAL', e); process.exit(1); });
