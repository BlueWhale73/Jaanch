# Jaanch 2.0 – किसान का साथी

Crop doctor, pesticide pack check, safe dose, and weather and pest alerts for farmers in **Jhunjhunu, Rajasthan**.
Hindi first, 22 Indian languages, voice. Made by **Project Continuum** (Karthik Tenneti, V. S. Siddharth), BITS Pilani, under KRITI.

Live: https://jaanch-eight.vercel.app

---

## What is in the app

| Screen | What it does | Needs |
|---|---|---|
| 🩺 Crop doctor | Pick the signs you see (works offline), or take a photo / speak (AI) → likely pest or disease → first steps without chemicals → when spraying is needed → which chemical to ask for | Photo/voice: Gemini key |
| 📦 Check the pack | Photo of the label → read on the phone (Tesseract) → 16 label checks (Insecticides Rules 1971, Rule 19) → **three answers: Is the label lawful? Is it safe? Does it suit our area and my crop?** | Nothing |
| 💧 Safe dose | ml or grams per 10/15/16/20 L pump, total for your bigha/acre/hectare, waiting days before harvest, safety gear, shareable dose slip for shops | Nothing |
| 🔔 Alerts | Spray window today, heavy rain/flood, frost, heat, storms, pest risk by crop + weather, soil moisture | Internet (Open-Meteo, free) |
| ☠️ Harmful chemicals | Banned, restricted and very poisonous list, how to get rid of old stock | Nothing |
| 🗂️ My records | Saved checks, problem rate, download as Excel (CSV), share on WhatsApp | Nothing |
| 🌐 Language and voice | Hindi and English built in. 20 more languages translated by Bhashini and kept on the phone. 🔊 Listen on every screen. 🎤 Speak instead of typing | Bhashini keys |

Works offline after the first visit (service worker). Add to home screen from the browser menu.

---

## Folder

```
index.html            app shell
css/app.css           teal + mauve design
js/i18n.js            languages, translation, voice in/out
js/rules.js           the 16 label checks + three answers + dose maths
js/vision.js          colour-band reader (no internet)
js/weather.js         alerts from Open-Meteo
js/core.js            state, router, header, nav
js/views.js           every screen
data/local.json       Jhunjhunu crops, towns, symptoms
data/problems.json    26 pests/diseases with Hindi (SEED – needs expert check)
data/register.json    39 products, ban list, safety gear (SEED – needs expert check)
api/*.js              server functions on Vercel (keys stay here)
sw.js                 offline support
```

---

## Put it live (GitHub + Vercel)

### 1. Put the code on GitHub
1. Go to https://github.com/new → name it `jaanch` → **Private** is fine → *Create repository*.
2. On the new page click **uploading an existing file**.
3. Open this folder in File Explorer, select **everything inside it** (not the folder itself) and drag it into the browser. Wait for all files to show. Click **Commit changes**.

(Or use GitHub Desktop: *File → Add local repository* → choose this folder → *Publish repository*.)

### 2. Connect the existing Vercel project
1. https://vercel.com → project **jaanch** → **Settings → Git** → **Connect Git Repository** → choose `jaanch`.
2. **Settings → Build and Deployment**: Framework Preset = **Other**. Build command: empty. Output directory: empty (or `.`).
3. Every time you change a file on GitHub, Vercel puts it live in about a minute. Your old version stays in **Deployments** – you can roll back any time.

### 3. Add the keys (Vercel → Settings → Environment Variables)

| Name | Where to get it | Switches on |
|---|---|---|
| `GEMINI_API_KEY` | https://aistudio.google.com/apikey (free) | AI photo / voice diagnosis |
| `BHASHINI_USER_ID` and `BHASHINI_ULCA_API_KEY` | Register at https://bhashini.gov.in → after approval, *My profile → API key* | 22-language translation, voice out, voice in |
| *(or)* `BHASHINI_INFERENCE_API_KEY` | Bhashini developer dashboard | Same, other login type |

After adding keys: **Deployments → … → Redeploy**. Check **More → App services** in the app: each item should say ✓ On.

Never put keys in GitHub. `.env.example` lists the names only.

---

## Before showing it to farmers
- `data/problems.json` and `data/register.json` are marked **SEED**. Get a KVK Jhunjhunu / PAU expert to check every dose, active ingredient and ban status. Then change `"status": "SEED"` to `"VERIFIED"` and remove the "seed data" badges.
- Bigha is taken as ¼ hectare (pakka bigha). Confirm the local size.
- Test label reading on 20–30 real packs from Pilani shops.

## Privacy
Pack photos never leave the phone. Crop photos for the AI check go to Google Gemini through `/api/diagnose` and are not stored. Text for translation and voice goes to Bhashini. Records stay on the phone.
