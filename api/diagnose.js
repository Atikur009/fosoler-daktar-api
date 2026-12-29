// ফসলের ডাক্তার — diagnosis API (Vercel serverless)
// Required env var: GEMINI_API_KEY  (free key from https://aistudio.google.com/apikey)
export default async function handler(req, res) {
  res.setHeader("Access-Control-Allow-Origin", "*");
  res.setHeader("Access-Control-Allow-Headers", "Content-Type");
  if (req.method === "OPTIONS") return res.status(200).end();
  if (req.method !== "POST") return res.status(405).json({ error: "POST only" });
  const key = process.env.GEMINI_API_KEY;
  if (!key) return res.status(503).json({ error: "সার্ভার এখনো চালু হয়নি" });
  const { crop, image, days } = req.body || {};
  if (!image) return res.status(400).json({ error: "ছবি পাওয়া যায়নি" });

  const prompt = `তুমি বাংলাদেশের অভিজ্ঞ উদ্ভিদ রোগ বিশেষজ্ঞ। ফসল: ${crop || "অজানা"}। ছবি দেখে রোগ শনাক্ত করো।
কঠোর নিয়ম:
- সবার আগে যাচাই করো: ছবির গাছ/পাতা কি সত্যিই ${crop || "নির্বাচিত"} ফসলের? ছবি অন্য ফসলের হলে বা ফসলের ছবিই না হলে শুধু এই JSON দাও: {"mismatch":true,"detected":"ছবিতে যা দেখা যাচ্ছে তার বাংলা নাম"} — কোনো রোগের পরামর্শ দেবে না।
- পাতা/গাছ সুস্থ হলে (রোগের কোনো লক্ষণ নেই, সবুজ সতেজ) শুধু এই JSON দাও: {"healthy":true,"note":"গাছটি সুস্থ আছে, রোগের লক্ষণ দেখা যাচ্ছে না"} — সুস্থ গাছে রোগ বানিয়ে বলবে না, কোনো ওষুধের পরামর্শ দেবে না।
- নিশ্চিত না হলে confidence "অনিশ্চিত" দাও এবং chemical null রাখো। ভুল পরামর্শ দেওয়ার চেয়ে অনিশ্চিত বলা ভালো।
- ভাইরাস রোগে কোনো স্প্রে রোগ সারায় না; chemical শুধু বাহক পোকা নিয়ন্ত্রণের জন্য, সেটা cause-এ স্পষ্ট লেখো।
- রাসায়নিক শুধু বাংলাদেশে অনুমোদিত, লেবেলের মাত্রা ও অপেক্ষাকাল (PHI দিন) সহ।
- একই রোগে প্রতিবার একই ওষুধ দাও, বদলাবে না। নির্দিষ্ট নিয়ম: সাদা মাছি/জাবপোকা বাহক হলে শুধু Imidacloprid (brands: "Imitaf, Confidor, Admire", dose "০.৫ মিলি প্রতি লিটার পানি", phi_days 7)। অন্য কোনো বাহক-ওষুধের নাম দেবে না।
- ফসল তুলতে বাকি দিন: ${days ?? "অজানা"}। দিন জানা থাকলে এবং PHI এর চেয়ে কম হলে chemical null রাখো। দিন অজানা হলে chemical দাও, phi_days সহ — ব্যবহারকারী নিজে হিসাব করবে।
শুধু এই JSON দাও, অন্য কিছু না:
{"disease":"রোগের পুরো বাংলা নাম, যেমন শিমের হলুদ মোজাইক ভাইরাস","confidence":"নিশ্চিত|সম্ভাব্য|অনিশ্চিত","cause":"কারণ এক-দুই লাইনে","natural":["ধাপ ১","ধাপ ২","ধাপ ৩"],"chemical":{"active":"মূল উপাদান","brands":"বাজারের পরিচিত নাম","dose":"লিটারপ্রতি মাত্রা","phi_days":7,"use":"এই ওষুধটা কী কাজ করে, সংক্ষেপে সহজ বাংলায় এক-দুই লাইন, যেমন: সাদা মাছি ও জাবপোকা মারে, ফলে ভাইরাস ছড়ানো বন্ধ হয়"},"fertilizer":"যদি এই অবস্থায় সার প্রয়োগের দরকার পড়ে তাহলে কোন সার কতটুকু (বিঘাপ্রতি) দিতে হবে সহজ বাংলায় এক-দুই লাইন, দরকার না পড়লে null" অথবা null}`;

  let r;
  for (let attempt = 0; attempt < 3; attempt++) {
    r = await fetch(
    `https://generativelanguage.googleapis.com/v1beta/models/gemini-3.5-flash-lite:generateContent?key=${key}`,
    {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        contents: [{ parts: [
          { text: prompt },
          { inline_data: { mime_type: "image/jpeg", data: image } },
        ]}],
        generationConfig: { response_mime_type: "application/json", temperature: 0 },
      }),
    }
  );
    if (r.ok) break;
    await new Promise(res2 => setTimeout(res2, 1500));
  }
  if (!r.ok) return res.status(502).json({ error: "ব্যস্ত" });
  const data = await r.json();
  const text = data?.candidates?.[0]?.content?.parts?.[0]?.text || "";
  try {
    return res.status(200).json(JSON.parse(text));
  } catch {
    return res.status(502).json({ error: "ফলাফল পড়া গেল না, আবার চেষ্টা করুন" });
  }
}
