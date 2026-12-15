# MediSave UI Redesign Spec — match upload/Medisave.png storyboard EXACTLY

Goal: rebuild the customer-facing UI so every screen looks like the attached 22-screen
storyboard (green medical theme, compact app layouts, real photography), while keeping
ALL existing functionality (APIs, auth, search, filters, checkout, vouchers, portals).

## 1. Design system (tokens)

| Token | Value | Usage |
|---|---|---|
| primary | `#12905F` (oklch ≈ 0.55 0.13 158) | CTAs, active states, links, selected day |
| ink (NEW) | `#132A21` very dark green-charcoal | dark pill buttons (Create Account / Apply Filters / Add to Calendar), headings |
| ink-2 | `#0F231A` | h1/h2 text |
| body gray | `#5F6F66` | secondary text |
| page bg | `#FFFFFF` | screens |
| field fill | `#F3F7F4` | inputs, search bars (borderless rounded-2xl) |
| mint tile | `#E7F4ED` | category icon tiles, soft badges |
| border | `#E4EBE6` | card borders (thin) |
| forest gradient | `linear-gradient(150deg,#1AA468 0%,#0E6B45 48%,#0A3F2B 100%)` | savings card, offers hero, splash pill |
| member-card gradient | `linear-gradient(165deg,#0E5A3C 0%,#093D29 55%,#062A1C 100%)` | digital card (screen 17) |
| star/rating | amber `#F5A623` | star icons only |
| success | primary green | Confirmed pill (mint bg #E2F4EA + green text) |
| destructive | red `#DC2626` | Logout row |
| radius | cards 16px (rounded-2xl), big cards 20-24px, pills/buttons FULL rounded-full | |
| shadows | soft: `0 8px 24px -12px rgba(6,44,28,.18)` | cards |
| font | keep Geist Sans; headings font-bold tracking-tight | |

Buttons: full pill. Primary = solid green white text, h-12/13. Ink = solid #132A21 white text.
Ghost = white bg, 1.5px border #E4EBE6, dark text. No gradients on buttons.

Dark-ink buttons (NOT green) exactly for: "Create Account", "Apply Filters", "Add to Calendar".
Green buttons for: "Next"→ NO, storyboard shows ink for Next? Screen 2 Next is dark ink; screens 6/11 green; screen 10 Book Appointment green; 17 Share Card white-on-dark.

## 2. Image inventory (all in /public/images — being regenerated now)

splash-woman.png (golden-hour serene woman), welcome-family.png (studio family),
onboard-patient.png (female doctor), onboard-provider.png (male doctor),
avatar-aaranya.png (young woman headshot), avatar-rahul.png (young man headshot),
doc-aanya.png (Dr. Aanya Rao portrait 768x1344), doc-mehta.png (senior male doctor),
clinic-apollo.png (clinic reception), doc-f2.png, doc-m2.png (variety),
promo-checkup.png (home banner), offer-diagnostic.png, offer-dental.png, offer-eye.png,
offer-package.png, prod-checkup.png, prod-hba1c.png, prod-thyroid.png, prod-strips.png,
prod-multivitamin.png, prod-vitamind.png, prod-medicine.png, map-city.png (pastel map),
family-walk.png (closing vertical).
Old files (cover-*.png, hero-family.png, footer-family.png, avatar-demo.png, map-soft.png)
may remain but must no longer be referenced by customer screens.

## 3. Screen-by-screen spec (storyboard order)

### S1 Splash (`components/site/splash.tsx`, exists — restyle)
White screen. Top 55%: centered BrandLogo (green heart) + "MediSave" extrabold (Medi in ink, Save in green) + tagline "Healthcare for a Brighter You". Bottom 45%: /images/splash-woman.png cover. Over photo bottom: dark-forest gradient scrim; left: script/serif italic white "Better Healthcare Brighter Tomorrows"; right: 48px white circle, green ArrowRight. Auto-dismiss ~2.6s / tap. Keep localStorage gate.

### S2 Welcome — NEW route `/welcome` (first-run, after splash; skip if signed-in)
White. Top: headline 3 lines "Quality Healthcare. Lower Costs." (ink, 3xl-4xl bold); sub "Discover, Book, Save. Live Better." gray. Middle: welcome-family.png rounded-3xl card. Bottom: full-width INK pill "Next" → `/signup`; dots (3, first green). Once per session (localStorage `ms.welcome.seen`); after Next set flag.

### S3 Choose Role — top section of AuthPage signup
Title "Choose Your Role" bold left. Two stacked white cards (border, rounded-2xl, h~132px, pressable): left text ("I'm a Patient" bold + "Find care & save" gray) right photo (onboard-patient.png / onboard-provider.png, rounded-xl, ~96px wide, cover). Selected = green border + mint bg. Patient → CUSTOMER, Provider → AGENCY.

### S4 Sign Up — AuthPage signup step (customer)
Title "Create Account" 2xl bold; sub "Join MediSave to access trusted healthcare offers". Fields (filled #F3F7F4, rounded-2xl, h-12, no border, label-as-placeholder): Full Name, Mobile Number, Email (Optional). INK pill full-width "Create Account" → step OTP. Divider "or continue with" (hairlines). 3 outline circles (Apple, Google, Mail icons — decorative, toast "coming soon"). Footer: "Already have an account? Sign In" link → /signin. AGENCY path keeps existing extra fields (clinic name etc.) restyled identically.

### S5 OTP Verification — existing OTP step restyled
Title "Verify Your Number"; sub "We've sent a 6-digit code to +91 •••••"; 6 InputOTP slots (rounded-2xl, w-12 h-14, green caret); below: "Didn't receive code? Resend in 28s" (link green, countdown live — keep existing logic). Verify → creates account (existing POST) → S6. Keep demo hint.

### S6 Profile Setup — post-signup customer step (NEW step in AuthPage wizard; persists to profile)
Title "Complete Your Profile"; centered avatar (avatar-aaranya.png, 88px circle, ring) w/ small camera badge; fields: Name (prefill), Age (number), Gender (select: Female/Male/Other), City (select from boot cities, default Hyderabad). Green pill "Continue" → PATCH profile → home. Age/gender/city: store on CustomerProfile (add columns if missing).

### S7 Home (`/`) — REBUILD top to app layout (marketing sections move BELOW, all kept)
Header (white, no border): row1 BrandLogo sm + "MediSave" wordmark; row2: MapPin green + city name (from store/BRAND) bold + spacer + bell icon w/ unread dot → /account/notifications (or menu). Search: tap → /search (focused), pill filled #F3F7F4 h-12 w/ gray placeholder "Search doctors, tests, hospitals…". Category grid: 4 cols; tiles mint rounded-2xl h-16 icon + 11px label: Doctors, Hospitals, Diagnostics, Dental, Eye Care, Pharmacy, Physio, Wellness, More (→ /search; More → /search). Each → /search?category=slug. Promo banner: rounded-3xl h~150 relative, promo-checkup.png cover, forest gradient scrim from left, white text: "Full Body Health Checkup" bold + "Upto 40% Off" bigger + tiny sub + white circle arrow right-bottom → /search?category=diagnostics. Then "Deals near you" section heading + horizontal snap carousel of OfferCards (existing shared OfferCard restyled: white card, rounded-2xl, image top rounded-xl, title 14 semibold, agency gray 12, ★ rating amber, price row: ₹price bold ink + ₹mrp strike gray + green pill "N% OFF"). Then existing sections in order: how-it-works, trust, testimonials, partner banner, FAQ, disclaimer (restyled to tokens; compact paddings). Bottom nav (below).

### S8 Search Results (`/search`) — restyle results as provider cards
Sticky header white: back arrow (navigate -1) + search pill (existing q input). Chip row (horizontal scroll): All | Doctors | Hospitals | Tests (maps to tabs/categories; active = ink bg white text pill, inactive mint bg green text). Counts line "150+ Results" small gray. Result cards (offers tab): white rounded-2xl border p-3 flex gap-3: LEFT img 72px rounded-xl (imagery), middle: name semibold 15, specialty/category gray 13, ★4.8 (320) amber + "· 1.2 km", badges row: "Available Today" mint pill + "20% OFF" solid green pill white text, RIGHT column: ₹price bold + ₹mrp strike. Agencies tab: same anatomy w/ agency name + category + rating + "Verified" BadgeCheck. Preserve ALL filters/sort/query wiring + saved toggle hearts (top-right of card).

### S9 Filters — filters panel restyled as storyboard screen (bottom sheet full-height on mobile / side panel desktop)
Header row: "Filters" 2xl bold + "Reset" green text right. Section "Distance": value pill + RangeSlider 0-20 km (green track/thumb) → maxKm. Section "Categories": checkbox rows rounded-lg green check (Doctors, Hospitals, Diagnostics, Dental, Eye Care, Pharmacy — from categories). Keep ALSO existing advanced controls (min discount chips, price range, rating, pay-at-agency toggle, verified toggle) grouped under "More filters" collapsed — nothing removed. Footer sticky: INK pill "Apply Filters" (applies + closes).

### S10 Provider Details (`/agency/:slug`) — rebuild hero
Hero: doc/clinic image full-bleed h-72 cover (imagery by slug), forest scrim bottom, back white circle top-left, heart circle top-right (saved toggle). White sheet rounded-t-3xl -mt-6: name 2xl bold, credentials line (about first sentence or category) gray, ★ rating amber "(N reviews)". Stat row 3 cells (icon+label small gray, value semibold): "10+ Years"→"Verified Partner", locality name, "x km". Tabs (About | Services | Reviews) — green active underline; content: About = agency about paragraph; Services = existing services list (name, dur, price-from); Reviews = existing reviews list + ReviewDialog (if booked). Sticky bottom bar (material-heavy): green pill "Book Offer Now" left + right column "from ₹X" bold ink + green mini pill "N% OFF" (best offer). All existing data/actions preserved.

### S11 Book (`/checkout/:offerId`) — restyle as calendar booking
Keep EXACT existing checkout logic (payment method pay online / at agency, coupon, breakdown, consent). Visual: step 1 date: month calendar grid (current month default, disabled past days, green selected circle), "Select Time" chip grid 30-min slots 9:00-17:30 (stored in booking meta as today's slot selection — existing field if any, else booking.notes). Then payment section + breakdown + green pill "Confirm Booking". Success → /booking-success/:ref.

### S12 Confirmation (`/booking-success/:ref`) — restyle
Centered: 96px mint circle ring + green Check; "Appointment Booked!" 2xl bold; sub "Your {offer} at {agency} is confirmed." Details white card rounded-2xl rows: CalendarDays green + "Wed, 12 Mar 2025" + time; MapPin + "{agency}, {locality}". Keep voucher code + QR (prominent card), INK pill "Add to Calendar" (existing ics action), Ghost pill "View Details" → /booking/:ref. Existing payment/status logic untouched.

### S13 Diagnostics = `/search?category=diagnostics` variant
Header: back + "Diagnostics" title; chips: Popular | Health Packages | Near Me (Popular=default sort recommended; Health Packages → minDiscount? just keyword "package" search; Near Me → sort nearest). List rows: 56px mint tile img (prod-*.png), name semibold, agency gray, ★(n) amber, price row ₹price bold + ₹mrp strike + "N% OFF" green pill right. Uses existing offer data.

### S14 Pharmacy = `/search?category=pharmacy` variant
Same anatomy; header search pill "Search medicines…"; chips Popular | Diabetes | Wellness (keyword presets). Product rows w/ prod-strips/multivitamin/vitamind/medicine imagery (imagery map by offer slug keyword).

### S15 Offers = NEW view on `/search` (`?view=offers`) + home link
Header back + "Offers". Hero: forest gradient rounded-3xl "Save More" / "Live Healthier" white bold + HeartPulse watermark. Stacked photo cards (offer-*.png right-half cover, white text on ink/forest scrim): "Upto 50% Off — on selected diagnostic tests" → /search?category=diagnostics&sort=discount; "20% Off — on dental cleaning" → dental; "25% Off — eye checkup & vision test" → eye-care; wide card "Exclusive Health Packages — for a healthier you" → hospitals/keyword package. Each card pressable.

### S16 Map View — existing `view=map` restyled
Header: back + "Providers Near You" + segmented pill toggle [Map|List] (active white on green track). Map: map-city.png cover + locality pins (existing localityPin) as green MapPin dots (active = bigger + white ring); bottom floating card-soft: thumb + name + locality + ★(n) + ₹from + "N% OFF" pill; tap pin switches card; card tap → agency. List state → S8 list. Keep everything client-side as now.

### S17 Digital Card (`/account/card`) — rebuild to full-bleed member card screen
Screen bg member-card gradient (fills viewport section). Top: white BrandLogo + "MediSave" white + chip "MEMBER" (white/15 pill 10px). Center: white rounded-2xl p-4 QR (existing VoucherQr / member QR of primary live voucher or profile code) shadow. "Aaranya Sharma" white semibold; "Member since {month year}" white/60 12px. Helper line white/80 13px center "Show this QR at partner clinics to avail MediSave discounts." White pill "Share Card" green text (existing share action). Keep live vouchers list below in dark-translucent cards.

### S18 My Bookings (`/account/bookings`) — restyle
Title "My Bookings" 2xl. Segmented pill toggle Upcoming | Past (gray track, active white shadow). Cards: photo 56px rounded-xl + name semibold + "12 Mar 2025 · 3:30 PM" gray 13 + agency gray 12 + right status pill (Confirmed mint/green; Completed neutral; Cancelled red-soft). Existing tabs/actions (cancel, review, voucher) preserved → tap → /booking/:ref.

### S19 My Savings (`/account/savings`) — restyle
Title "My Savings". Hero forest gradient rounded-3xl p-5: "Total Savings" white/80 13, "₹4,250" 3xl extrabold white, "Keep going! 🎉" white/80 (PartyPopper icon). Section "Savings History": rows in card-soft list: 40px mint circle icon + label semibold + date gray 12 + right "+₹300" green bold. Data from existing savings derivation (bookings).

### S20 My Family (`/account/family`) — NEW feature + screen
Title "My Family". Rows card-soft: avatar 48px (photo for primary = user avatar; initials pastel circles for others: orange A, violet R, sky A) + name semibold + role gray (Primary Member / Spouse / Son / Daughter / Parent). Dashed border rounded-2xl "+ Add Family Member" (green + circle) → inline form (name, relation select) → POST. FamilyMember model (id, userId, name, relation, createdAt) + API GET/POST/DELETE /api/customer/family (role-guard CUSTOMER). Member card (S17) may show "+N family" chip. Empty state friendly.

### S21 Profile & Settings (`/account/profile`) — restyle
Center: avatar 88px (avatar-aaranya fallback initials) + name 2xl bold + phone gray. Menu card list (rows icon 20 green in mint squircle + label 15 + chevron gray): Edit Profile (inline existing form), My Addresses (existing), Notifications (existing prefs/toggles), Help & Support (→ /account/support), Settings (city + consent toggles — existing). Keep ALL existing profile fields/actions (email consents etc.).

### S22 Menu (`/account/menu`) — restyle list
Full list rows (icon mint squircle + label + chevron): Home, Find Care, Offers, My Bookings, My Savings, MediSave Card, My Family, Saved Offers (existing saved), Help & Support, Settings; divider; "Logout" red row (LogOut icon red) → existing signOut → home. Keep section header w/ mini profile chip.

### Bottom tab bar (replaces MobileTabBar inside phone app routes)
White material-heavy, 5 tabs: Home(House), Explore(Compass → /search), Bookings(CalendarCheck2 → /account/bookings), Savings(PiggyBank → /account/savings), Profile(User → /account/profile or /signin). Active: green icon+11px label; inactive gray. Hidden on portals (as now).

### Desktop stage aside (`phone-stage.tsx`) — closing storyboard card
Replace aside content: rounded-3xl overflow-hidden photo card family-walk.png h-~560 with forest scrim; top-left white serif italic "Healthy People Brighter Tomorrows"; feature checklist (HeartHandshake Accessible Care, IndianRupee Affordable Healthcare, ShieldCheck Trusted Providers, Users Healthier Communities) white rows in translucent chips; bottom white pill "Join MediSave →" → /signup. Under phone: caption strip "Discover · Book · Save · Live Better" small gray centered.

## 4. Seed / data alignment (re-seed from scratch)
- BRAND.serviceCity → "Hyderabad". Seed city Hyderabad (localities: Banjara Hills, Jubilee Hills, Madhapur, Gachibowli, Secunderabad, Kukatpally, Hitec City, Begumpet). Keep Bangalore too (city landing demos) but default city = Hyderabad.
- Categories: ensure slugs doctors + wellness exist (icons stethoscope / heart-pulse) → 10 categories total so Home grid = 8 tiles + More.
- New agencies (APPROVED, verified, rated): "Apollo Clinic" slug apollo-clinic (clinics, Banjara Hills, ★4.6, about general physician care, services incl. General Physician Consultation ₹490 mrp ₹612→ display 20% OFF); "Dr. Aanya Rao — Diabetes Clinic" slug dr-aanya-rao (clinics/doctors, Banjara Hills, ★4.8, MBBS MD Internal Medicine, diabetologist, 10+ yrs in about; service: Diabetes Consultation ₹490 (mrp ₹612, 20%); offers: Diabetes Specialist Consultation); "Dr. K.S. Mehta — Endocrinology Centre" slug dr-ks-mehta (doctors, Jubilee Hills, ★4.7, service Endocrinologist Consultation, offer ₹560 mrp ₹700 20%); map agency images via imagery map.
- Flagship offers: Full Body Health Checkup ₹3349 (mrp ₹5582, 40% OFF, LifeLine-style diagnostics agency renamed? keep agencies, attach to apollo? attach to "PrimeScan" or new "HealthPlus Diagnostics" Banjara Hills ★4.6); HbA1c Test ₹399 (mrp ₹570, 30%); Thyroid Profile ₹799 (mrp ₹998, 20%); pharmacy: Accu-Chek Test Strips (50 strips) ₹699 (₹776, 10%), Multivitamin (60 tabs) ₹299 (₹352, 15%), Vitamin D3 (60 caps) ₹399 (₹499, 20%) at MediPlus-equivalent Hyderabad pharmacy agency.
- Demo customer: aaranya@medisave.example pw Customer#123 name "Aaranya Sharma" phone +919876543210; CustomerProfile city Hyderabad, age 28, gender FEMALE, avatar /images/avatar-aaranya.png (add avatarUrl col if absent); FamilyMember rows Rahul Sharma (Spouse), Aarav Sharma (Son); confirmed bookings at dr-aanya-rao ( Diabetes Consultation) + HealthPlus (Full Body Checkup); PAST/completed bookings w/ savings amounts summing EXACTLY ₹4,250: Doctor Consultation ₹300 (12 Mar), Health Checkup ₹750 (5 Mar), Medicines ₹150 (1 Mar), Eye Checkup ₹800, Dental Cleaning ₹1,250, Lab Tests ₹1,000 → total 4250.
- Keep ALL existing seed content otherwise (users, coupons, tickets, CMS, automations) + existing demo creds displayed on auth page.

## 5. Functionality preservation checklist (DO NOT BREAK)
Auth (roles, OTP demo, sessions) · search API params (q, city, category, verified, sort, min/max price, minDiscount, minRating, payAtAgency) · offers/agencies tabs · saved items toggle · agency detail (services, reviews, ReviewDialog) · checkout (pay online/at agency, coupons, consent, breakdown) · booking success + ICS add-to-calendar · booking detail + voucher QR + cancel · account sections (bookings, saved, savings, card, profile, support) · notifications badge · partner portal (all sections) · admin portal (all sections) · city landings · legal pages · SEO (JsonLd, titles) · a11y (labels, focus rings, reduced-motion) · keyboard/focus traps in sheets.

## 6. QA gate (agent must run)
- bun run lint ✓, bun run build ✓ (or npm equivalents), dev server 200 on /
- Screenshot at 390x844: /, /search, /search?view=map, /agency/dr-aanya-rao, /signup, /account/menu (signed in as aaranya) — compare against spec sections.
- Phone (390px) no horizontal overflow; desktop shows phone stage + new aside.
