# ফসলের ডাক্তার API
Diagnosis backend for the Fosoler Daktar app.
Deploy on Vercel (free), then set env var `GEMINI_API_KEY`
(free key: https://aistudio.google.com/apikey) and redeploy.
Endpoint: POST /api/diagnose  {crop, image(base64 jpeg), days}
