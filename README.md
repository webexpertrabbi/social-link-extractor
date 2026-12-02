# DS Social Link Extractor

**DevStack IT Solutions** — Chrome Manifest V3 extension.

## ইনস্টল

1. ZIP ফাইলটি Extract করুন (অথবা এই project folder ব্যবহার করুন)।
2. Chrome-এ `chrome://extensions` খুলুন, **Developer mode** চালু করুন।
3. **Load unpacked** ক্লিক করে `manifest.json` থাকা folder সিলেক্ট করুন।
4. Chrome toolbar-এ extension Pin করুন।

## ব্যবহার

নিজের অ্যাকাউন্টে লগইন করে নিচের যেকোনো Content পেজ খুলুন এবং **DS** extension icon-এ একবার ক্লিক করুন। সংগ্রহ শেষে প্রতি লাইনে একটি লিংক clipboard-এ কপি হবে। স্বয়ংক্রিয় কপি না হলে প্যানেলের **Copy links** চাপুন। **Save .txt**, **Stop**, এবং **Scan again**-ও আছে।

- **YouTube Studio → Content → Videos / Shorts / Live:** ভিডিও সারির ID থেকে `https://youtu.be/VIDEO_ID` তৈরি করে। এটি shareable URL; YouTube privacy বদলায় না।
- **Meta Business Suite → Content → Published posts:** `https://business.facebook.com/latest/posts/published_posts/`। Reel-এর **Copy Reel ID** দিয়ে `https://www.facebook.com/reel/ID` তৈরি করে। ভিডিও পোস্টে **Copy Post ID** থাকলে `https://www.facebook.com/permalink.php?story_fbid=POST_ID&id=PAGE_ID` তৈরি করে। অন্য content/insight ID দিয়ে লিংক বানায় না।
- **TikTok Studio → Posts:** `https://www.tiktok.com/tiktokstudio/content`। **Everyone / Friends / Followers** ভিডিও সংগ্রহ করে। **Only me**, পরিচিত draft/scheduled status এবং অজানা privacy বাদ দেয়। Friends/Followers লিংকের বিদ্যমান visibility অপরিবর্তিত থাকে।

স্ক্যানের সময় ট্যাব সামনে রাখুন; পেজ, অ্যাকাউন্ট বা ফিল্টার বদলাবেন না। বর্তমান ফিল্টার ও বর্তমান pagination page থেকে শুরু করে স্ক্রল ও শনাক্ত করা Next page অনুসরণ করে। পুরো তালিকা চাইলে প্রথম পেজ থেকে চালান। একাধিক tab/platform-এর ফল আলাদা।

## সীমাবদ্ধতা ও যাচাই

- এটি দৃশ্যমান পেজের DOM ব্যবহার করে; login/API token প্রয়োজন নেই। প্ল্যাটফর্মের UI বা ভাষা বদলালে selector পরিবর্তন লাগতে পারে। সরবরাহ করা ইংরেজি UI অনুযায়ী তৈরি।
- Facebook-এর তিন-ডট menu যদি নামবিহীন হয়, Reel সারির **Boost** বোতামের পাশের menu বোতামও খোঁজা হয়। Facebook-এর সরবরাহ করা নমুনায় শুধু খোলা মেনু ছিল, পুরো table row ছিল না; তাই live page-এ scan যাচাই প্রয়োজন। অশনাক্ত সারির সংখ্যা দেখানো হয়। সরাসরি **Copy Reel ID** মেনু খুলে extension চালালে সেই Reel-ও ধরা হয়।
- Facebook-এর সাধারণ Photo পোস্ট বাদ যায়; শুধু Reel/Video সারিতে **Copy Reel ID** বা **Copy Post ID** ব্যবহার করা হয়।
- Facebook auto scan কাজ না করলে প্যানেলের **Capture manually** চাপুন। পরের ৬০ সেকেন্ডে প্রতিটি Reel-এর `…` → **Copy Reel ID** চাপলে নতুন ID লিংক হিসেবে প্যানেলে জমবে। এটি Reel ID-এর জন্য; **Copy Post ID** ব্যবহার করবেন না। প্যানেলের Facebook scan সংখ্যাগুলো কোথায় auto scan থামছে তা বোঝায়।
- স্ক্রল স্থির হলে প্রায় ৪ সেকেন্ড পুনরায় অপেক্ষা করে; ধীর নেটওয়ার্ক, virtualized table, অশনাক্ত pagination বা ৮ মিনিট/৫০০ ধাপ সীমায় কিছু ফল বাদ পড়তে পারে। প্যানেলের ফলকে সাইটের মোট সংখ্যার সঙ্গে মিলিয়ে নিন। ফলকে নিশ্চিত পূর্ণ account export বলা হয় না।
- **Scan again** আগের ফল মুছে বর্তমান পেজ থেকে নতুন করে শুরু করে। প্যানেল বন্ধ বা পেজ refresh করলে ফল হারাবে; আগে Copy/Save করুন।
- সরবরাহ করা TikTok HTML এবং Facebook menu দিয়ে automated DOM tests আছে। Logged-in Chrome-এ তিনটি live platform-এর end-to-end পরীক্ষা করা হয়নি।

## Privacy ও permissions

ডেটা কোনো সার্ভারে পাঠানো হয় না; cookies, login token বা browsing history পড়া হয় না। `activeTab` ও `scripting` কেবল toolbar click-এর পরে বর্তমান পেজে কাজ করে; `clipboardWrite` ফল কপি করতে ব্যবহৃত। Facebook-এর **Copy Reel ID / Copy Post ID** command-এর সময় page copy function সাময়িকভাবে capture করে, সর্বোচ্চ ২.২ সেকেন্ডের মধ্যে আগের function ফিরিয়ে দেয়। `clipboardRead` শুধু ওই command-এর আগে ও পরে clipboard বদলেছে কি না দেখে fallback হিসেবে ID নেয়; আগের clipboard মানকে ফল হিসেবে ব্যবহার করে না। Chrome নতুন permission অনুমোদন চাইতে পারে।

Chrome API reference: https://developer.chrome.com/docs/extensions/reference/api/scripting

## Development

`npm install` → `npm test` → `npm run check`.

Runtime files: `manifest.json`, `background.js`, `extractors.js`, `content.js`, `icons/`. কোনো runtime npm dependency নেই।
