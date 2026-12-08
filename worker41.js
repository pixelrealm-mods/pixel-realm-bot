// src/database/db.js
var now = () => (/* @__PURE__ */ new Date()).toISOString();
var sec = () => Math.floor(Date.now() / 1e3);
var st = (env, sql, args) => env.DB.prepare(sql).bind(...args);
var one = (env, sql, ...args) => st(env, sql, args).first();
var all = async (env, sql, ...args) => (await st(env, sql, args).all()).results;
var run = async (env, sql, ...args) => (await st(env, sql, args).run()).meta;
var getSetting = async (env, key) => (await one(env, "SELECT value FROM settings WHERE key=?", key))?.value || "";
var setSetting = (env, key, value) => run(env, "INSERT INTO settings(key,value) VALUES(?,?) ON CONFLICT(key) DO UPDATE SET value=excluded.value", key, value);
async function rateLimit(env, key, max, windowSec) {
  const bucket = Math.floor(sec() / windowSec) * windowSec;
  const r = await one(env, "INSERT INTO rate_limits(key,bucket,count) VALUES(?,?,1) ON CONFLICT(key,bucket) DO UPDATE SET count=count+1 RETURNING count", key, bucket);
  return r.count <= max;
}

// src/bot/content.js
var FAQ = {
  "fa": [
    [
      "چرا بعضی مودهای جاوا روی بدراک نصب نمی‌شوند؟",
      "چون نسخه جاوا و بدراک ساختار متفاوتی دارند. باید نسخه مخصوص Bedrock را دانلود کنی."
    ],
    [
      "چرا بعضی مودها بعد از نصب وارد بازی نمی‌شوند؟",
      "احتمالاً فایل ناقص است یا فرمت آن پشتیبانی نمی‌شود. فایل را دوباره دانلود کن و با ماینکرافت باز کن."
    ],
    [
      "چرا بعضی مودها ارور می‌دهند؟",
      "ممکن است مود با نسخه بازی سازگار نباشد یا فایل‌های موردنیاز آن ناقص باشند."
    ],
    [
      "چرا بعضی مودها با نسخه جدید ماینکرافت سازگار نیستند؟",
      "ممکن است سازنده هنوز مود را برای نسخه جدید به‌روزرسانی نکرده باشد. نسخه سازگار را دانلود کن."
    ],
    [
      "چرا بعضی مودها بعد از آپدیت ماینکرافت از کار می‌افتند؟",
      "چون آپدیت بازی ممکن است قابلیت‌ها و کدهای موردنیاز مود را تغییر دهد."
    ],
    [
      "چرا فایل‌های JAR روی بدراک کار نمی‌کنند؟",
      "فایل‌های JAR معمولاً برای مودهای Java Edition هستند و مستقیماً روی Bedrock اجرا نمی‌شوند."
    ],
    [
      "چرا بعضی مودها نصب می‌شوند ولی بازی را خراب می‌کنند؟",
      "ممکن است مود با نسخه بازی ناسازگار باشد یا با یک Add-on دیگر تداخل داشته باشد."
    ],
    [
      "چرا مود نصب می‌شود ولی هیچ تغییری در بازی ایجاد نمی‌کند؟",
      "بررسی کن که بسته‌های موردنیاز فعال باشند و دستورالعمل نصب مود را درست انجام داده باشی."
    ],
    [
      "چرا بعضی مودها به Experimental Settings نیاز دارند؟",
      "چون ممکن است از قابلیت‌های آزمایشی بازی استفاده کنند. اگر سازنده گفته است، تنظیمات مربوط را در بخش آزمایش‌های دنیا فعال کن."
    ],
    [
      "چرا بعضی مودها روی گوشی کار نمی‌کنند ولی روی کامپیوتر اجرا می‌شوند؟",
      "ممکن است مشکل از تفاوت نسخه بازی، محدودیت دستگاه یا ناسازگاری مود با پلتفرم باشد."
    ],
    [
      "چرا بعضی مودها به اینترنت یا فایل اضافی نیاز دارند؟",
      "ممکن است برای نصب به فایل‌های وابسته نیاز داشته باشند؛ البته همه مودها به اینترنت نیاز ندارند."
    ],
    [
      "چرا مود در بخش Behavior Packs دیده نمی‌شود؟",
      "ممکن است فایل درست وارد نشده باشد یا ساختار بسته مشکل داشته باشد. فایل را دوباره با ماینکرافت باز کن."
    ],
    [
      "چرا مود در بخش Resource Packs نمایش داده نمی‌شود؟",
      "احتمال دارد فایل منابع ناقص باشد یا ساختار بسته مشکل داشته باشد. مطمئن شو فایل مخصوص بدراک است."
    ],
    [
      "چرا بعضی مودها با هم تداخل دارند؟",
      "ممکن است هر دو مود یک آیتم، موجودیت یا قابلیت مشابه را تغییر دهند. مودها را یکی‌یکی آزمایش کن."
    ],
    [
      "چرا بعضی مودها فقط روی یک نسخه خاص اجرا می‌شوند؟",
      "چون کدها و قابلیت‌های موردنیازشان ممکن است فقط در همان نسخه پشتیبانی شوند."
    ],
    [
      "چرا مود بعد از ساختن دنیا فعال نمی‌شود؟",
      "وارد تنظیمات همان دنیا شو و بررسی کن که بسته‌های Behavior و Resource فعال باشند."
    ],
    [
      "چرا باید هر دو بخش Resource Packs و Behavior Packs را فعال کنیم؟",
      "چون بعضی Add-onها هم فایل‌های ظاهری دارند و هم فایل‌های رفتاری؛ برای عملکرد کامل باید هر دو فعال باشند."
    ],
    [
      "چرا بعضی مودها باعث لگ یا بسته شدن بازی می‌شوند؟",
      "ممکن است مود سنگین باشد، با بازی سازگار نباشد یا حافظه دستگاه کافی نباشد. مودهای اضافی را غیرفعال کن."
    ],
    [
      "چرا مود روی دنیای جدید کار می‌کند ولی روی دنیای قدیمی نه؟",
      "ممکن است دنیای قدیمی تنظیمات یا داده‌های ناسازگار داشته باشد. ابتدا روی یک کپی از دنیا آزمایش کن."
    ],
    [
      "چرا بعضی فایل‌های مخصوص بدراک روی گوشی نصب نمی‌شوند؟",
      "ممکن است فایل خراب باشد، پسوند آن اشتباه باشد یا گوشی نتواند فایل را به ماینکرافت وارد کند. یک فایل معتبر با پسوند MCADDON یا MCPACK را دوباره دانلود و وارد بازی کن."
    ]
  ],
  "en": [
    [
      "Why don't some Java mods install on Bedrock?",
      "Java and Bedrock have different structures. You need to download the version made for Bedrock."
    ],
    [
      "Why don't some mods load into the game after installing?",
      "The file is probably incomplete or in an unsupported format. Download it again and open it with Minecraft."
    ],
    [
      "Why do some mods show errors?",
      "The mod may not be compatible with your game version, or its required files may be missing."
    ],
    [
      "Why aren't some mods compatible with the new Minecraft version?",
      "The creator may not have updated the mod for the new version yet. Download the compatible version."
    ],
    [
      "Why do some mods stop working after a Minecraft update?",
      "The game update may change features and code that the mod depends on."
    ],
    [
      "Why don't JAR files work on Bedrock?",
      "JAR files are usually Java Edition mods and can't run directly on Bedrock."
    ],
    [
      "Why do some mods install but break the game?",
      "The mod may be incompatible with your game version or conflict with another add-on."
    ],
    [
      "Why does a mod install but change nothing in the game?",
      "Check that the required packs are activated and that you followed the installation instructions correctly."
    ],
    [
      "Why do some mods need Experimental Settings?",
      "They may use experimental game features. If the creator says so, enable them in the world's Experiments section."
    ],
    [
      "Why do some mods work on PC but not on mobile?",
      "It can be caused by different game versions, device limits, or the mod not supporting that platform."
    ],
    [
      "Why do some mods need internet or extra files?",
      "They may need dependency files to install; not every mod needs internet."
    ],
    [
      "Why doesn't the mod show up in Behavior Packs?",
      "The file may not have been imported correctly or the pack structure is broken. Open the file with Minecraft again."
    ],
    [
      "Why doesn't the mod show up in Resource Packs?",
      "The resource file may be incomplete or the pack structure broken. Make sure the file is made for Bedrock."
    ],
    [
      "Why do some mods conflict with each other?",
      "Both mods may change the same item, entity or feature. Test the mods one by one."
    ],
    [
      "Why do some mods only work on a specific version?",
      "The code and features they need may only be supported in that version."
    ],
    [
      "Why doesn't the mod activate after creating the world?",
      "Open that world's settings and check that both the Behavior and Resource packs are active."
    ],
    [
      "Why do we need to activate both Resource Packs and Behavior Packs?",
      "Some add-ons have both visual and behavior files; both must be active for the mod to fully work."
    ],
    [
      "Why do some mods cause lag or crash the game?",
      "The mod may be heavy, incompatible, or your device may not have enough memory. Disable extra mods."
    ],
    [
      "Why does a mod work on a new world but not an old one?",
      "The old world may have incompatible settings or data. Test on a copy of the world first."
    ],
    [
      "Why won't some Bedrock files install on my phone?",
      "The file may be corrupted, have the wrong extension, or the phone can't import it into Minecraft. Re-download a valid MCADDON or MCPACK file and import it."
    ]
  ],
  "ar": [
    [
      "لماذا لا تُثبَّت بعض مودات جافا على بيدروك؟",
      "لأن نسختي جافا وبيدروك مختلفتان في البنية. يجب تنزيل النسخة المخصصة لـ Bedrock."
    ],
    [
      "لماذا لا تظهر بعض المودات في اللعبة بعد التثبيت؟",
      "غالباً الملف ناقص أو صيغته غير مدعومة. أعد تنزيل الملف وافتحه بماينكرافت."
    ],
    [
      "لماذا تُظهر بعض المودات أخطاء؟",
      "قد يكون المود غير متوافق مع إصدار اللعبة أو تكون ملفاته المطلوبة ناقصة."
    ],
    [
      "لماذا بعض المودات غير متوافقة مع الإصدار الجديد من ماينكرافت؟",
      "ربما لم يحدّث صانع المود مودَه للإصدار الجديد بعد. نزّل النسخة المتوافقة."
    ],
    [
      "لماذا تتوقف بعض المودات عن العمل بعد تحديث ماينكرافت؟",
      "لأن تحديث اللعبة قد يغيّر الميزات والأكواد التي يحتاجها المود."
    ],
    [
      "لماذا لا تعمل ملفات JAR على بيدروك؟",
      "ملفات JAR عادةً لمودات Java Edition ولا تعمل مباشرة على Bedrock."
    ],
    [
      "لماذا تُثبَّت بعض المودات لكنها تُعطّل اللعبة؟",
      "قد يكون المود غير متوافق مع إصدار اللعبة أو يتعارض مع إضافة أخرى."
    ],
    [
      "لماذا يُثبَّت المود لكنه لا يغيّر شيئاً في اللعبة؟",
      "تأكد من تفعيل الحزم المطلوبة ومن اتباع تعليمات التثبيت بشكل صحيح."
    ],
    [
      "لماذا تحتاج بعض المودات إلى Experimental Settings؟",
      "لأنها قد تستخدم ميزات تجريبية في اللعبة. إذا طلب الصانع ذلك، فعّلها من قسم التجارب في إعدادات العالم."
    ],
    [
      "لماذا لا تعمل بعض المودات على الهاتف بينما تعمل على الكمبيوتر؟",
      "قد يكون السبب اختلاف إصدار اللعبة أو قيود الجهاز أو عدم توافق المود مع المنصة."
    ],
    [
      "لماذا تحتاج بعض المودات إلى الإنترنت أو ملفات إضافية؟",
      "قد تحتاج إلى ملفات تابعة للتثبيت، وليست كل المودات بحاجة إلى الإنترنت."
    ],
    [
      "لماذا لا يظهر المود في Behavior Packs؟",
      "ربما لم يُستورد الملف بشكل صحيح أو أن بنية الحزمة فيها مشكلة. افتح الملف بماينكرافت مرة أخرى."
    ],
    [
      "لماذا لا يظهر المود في Resource Packs؟",
      "قد يكون ملف الموارد ناقصاً أو أن بنية الحزمة فيها مشكلة. تأكد أن الملف مخصص لـ Bedrock."
    ],
    [
      "لماذا تتعارض بعض المودات مع بعضها؟",
      "قد يغيّر المودان نفس العنصر أو الكائن أو الميزة. جرّب المودات واحداً تلو الآخر."
    ],
    [
      "لماذا تعمل بعض المودات على إصدار معيّن فقط؟",
      "لأن الأكواد والميزات التي تحتاجها قد تكون مدعومة في ذلك الإصدار فقط."
    ],
    [
      "لماذا لا يتفعّل المود بعد إنشاء العالم؟",
      "ادخل إلى إعدادات ذلك العالم وتأكد من تفعيل حزم Behavior وResource."
    ],
    [
      "لماذا يجب تفعيل Resource Packs وBehavior Packs معاً؟",
      "لأن بعض الإضافات تحتوي على ملفات شكلية وملفات سلوكية، ويجب تفعيل الاثنين ليعمل المود بالكامل."
    ],
    [
      "لماذا تسبب بعض المودات اللاغ أو إغلاق اللعبة؟",
      "قد يكون المود ثقيلاً أو غير متوافق أو أن ذاكرة الجهاز غير كافية. عطّل المودات الإضافية."
    ],
    [
      "لماذا يعمل المود على عالم جديد ولا يعمل على عالم قديم؟",
      "قد يحتوي العالم القديم على إعدادات أو بيانات غير متوافقة. جرّب أولاً على نسخة من العالم."
    ],
    [
      "لماذا لا تُثبَّت بعض ملفات بيدروك على الهاتف؟",
      "قد يكون الملف تالفاً أو امتداده خاطئاً أو لا يستطيع الهاتف استيراده إلى ماينكرافت. أعد تنزيل ملف صالح بامتداد MCADDON أو MCPACK واستورده."
    ]
  ]
};
var T = {
  "fa": {
    "name": "Persian (فارسی)",
    "menu": "🏠 <b>منوی اصلی Pixel Realm</b>\nیکی از گزینه‌های زیر رو انتخاب کن:",
    "faqIntro": "🛠 <b>پشتیبانی ماینکرافت بدراک</b>\nشماره‌ی سوالت رو انتخاب کن. اگه مشکلت بین این‌ها نیست، دکمه‌ی «سوال خودم» رو بزن:",
    "askAi": "🤖 مشکلت رو با جزئیات بنویس (نسخه‌ی ماینکرافت، نوع دستگاه، نوع فایل و متن ارور اگه داری). پشتیبان هوشمند جوابت رو می‌ده.",
    "askModName": "📥 اسم مودی که می‌خوای رو بنویس (مثلاً: مود اسپایدرمن):",
    "askDesc": "📝 اگه می‌خوای درباره‌ی این مود توضیح بدی، بنویس. اگه نه، دکمه‌ی «بدون توضیح» رو بزن.",
    "saved": "✅ درخواستت با موفقیت ثبت شد!\n🧩 مود: {mod}\n📊 درخواست‌های تو: {count} از {max}",
    "limit": "⛔️ هر کاربر حداکثر ۳ مود می‌تونه درخواست کنه و تو به سقف مجاز رسیدی.",
    "askSearch": "🔎 اسم مود، یه کلمه یا توضیحی درباره‌ی مودی که دنبالشی رو بنویس:",
    "unknown": "از دکمه‌های منو استفاده کن 👇",
    "aiLimit": "⛔️ سقف سوال‌های هوشمند امروزت تموم شد. فردا دوباره بپرس یا از سوالات متداول استفاده کن.",
    "adminOnly": "این بخش فقط برای مدیر رباته.",
    "notFound": "😔 پیدا نشد، مود دیگری درخواست کنید.",
    "noMods": "😔 هنوز مودی در ربات ثبت نشده.",
    "searchHeader": "🔎 این مود رو پیدا کردم:",
    "randomHeader": "🎲 مود شانسی تو:",
    "adminTitle": "📋 درخواست‌های مود کاربران",
    "adminTotal": "تعداد کل",
    "adminEmpty": "هنوز هیچ درخواستی ثبت نشده.",
    "adminTop": "🔥 پرطرفدارترین‌ها",
    "adminMore": "درخواست دیگر",
    "topSearches": "🔥 پرجستجوترین مودها (روی دستور کنارش بزن):",
    "popularTitle": "🔥 <b>محبوب‌ترین مودها</b>",
    "popularEmpty": "هنوز هیچ مودی پسندیده نشده. با دکمه‌ی 👍 زیر مودها، مود محبوبت رو انتخاب کن!",
    "liked": "👍 پسندیدنت ثبت شد",
    "savedMod": "⭐ ذخیره شد! از منوی اصلی «مودهای ذخیره‌شده» رو ببین.",
    "savedTitle": "⭐ <b>مودهای ذخیره‌شده‌ی تو</b>",
    "savedEmpty": "هنوز مودی ذخیره نکردی.",
    "unlockOffer": "⛔️ سقف ۲ درخواستت پر شده.\n\n🎁 اگه می‌خوای یک درخواست دیگه (سومی) برات باز بشه، برو به ۳ تا از پست‌های جدید کانال و روشون ری‌اکشن بزن ❤️\n\n{posts}\n\nبعد از ری‌اکشن، دکمه‌ی زیر رو بزن 👇",
    "unlocked": "🎉 عالیه! یک درخواست دیگه برات باز شد. از منو «درخواست مود» رو بزن.",
    "unlockedAlready": "درخواست اضافه‌ات قبلاً باز شده 😊",
    "askComment": "✍️ کامنتت درباره‌ی این مود رو بنویس (حداکثر ۳۰۰ کاراکتر). هر کاربر فقط یک کامنت می‌تونه بذاره:",
    "commentsTitle": "💬 <b>نظرات کاربران درباره‌ی این مود</b>",
    "commentsEmpty": "هنوز کسی کامنت نذاشته. اولین نفر باش! ✍️",
    "commentSaved": "✅ کامنتت ثبت شد، ممنون!",
    "commentExists": "تو قبلاً برای این مود کامنت گذاشتی 😊",
    "importDone": "✅ به کتابخونه‌ی ربات اضافه شد: {name}",
    "importExists": "ℹ️ این پست قبلاً توی ربات بوده: {name}",
    "importNoCaption": "⚠️ این پست کپشن نداره و اضافه نشد.",
    "unlockNotNeeded": "هنوز از درخواست‌های اولت استفاده نکردی. از «درخواست مود» استفاده کن.",
    "unlockedToast": "🎁 ✅",
    "btn": {
      "popular": "🔥 محبوب‌ترین مودها",
      "like": "👍 پسندیدم",
      "save": "⭐ ذخیره",
      "comment": "💬 کامنت",
      "commentWrite": "✍️ کامنت من رو بنویس",
      "commentDone": "✅ کامنت تو ثبت شده",
      "unlockBtn": "✅ ری‌اکشن زدم، درخواست سوم رو باز کن",
      "savedList": "⭐ مودهای ذخیره‌شده",
      "support": "🛠 پشتیبانی",
      "request": "📥 درخواست مود",
      "find": "🔎 پیدا کردن مود",
      "random": "🎲 مود شانسی",
      "language": "🌐 تغییر زبان",
      "admin": "📊 آمار",
      "back": "🔙 منوی اصلی",
      "askAi": "🤖 سوال خودم رو بپرسم",
      "skipDesc": "⏭ بدون توضیح",
      "cancel": "❌ لغو",
      "correct": "✅ مود پیدا شده درست است",
      "notIt": "❌ این اون مودی که می‌خواستم نیست",
      "openPost": "📲 رفتن به پست مود",
      "another": "🎲 یه مود شانسی دیگه"
    }
  },
  "en": {
    "name": "English",
    "menu": "🏠 <b>Pixel Realm main menu</b>\nChoose an option below:",
    "faqIntro": `🛠 <b>Minecraft Bedrock support</b>
Pick your question number. If your problem isn't listed, tap "Ask my own question":`,
    "askAi": "🤖 Describe your problem in detail (Minecraft version, device, file type and the error text if any). Our smart support will answer you.",
    "askModName": "📥 Type the name of the mod you want (e.g. Spider-Man mod):",
    "askDesc": '📝 If you want, write a description of this mod. Otherwise tap "No description".',
    "saved": "✅ Your request was saved!\n🧩 Mod: {mod}\n📊 Your requests: {count} of {max}",
    "limit": "⛔️ Each user can request up to 3 mods and you have reached the limit.",
    "askSearch": "🔎 Type the mod name, a keyword or a description of the mod you're looking for:",
    "unknown": "Please use the menu buttons 👇",
    "aiLimit": "⛔️ You reached today's limit of smart support questions. Try again tomorrow or use the FAQ.",
    "adminOnly": "This section is only for the bot admin.",
    "notFound": "😔 Not found. Please request another mod.",
    "noMods": "😔 No mods have been added to the bot yet.",
    "searchHeader": "🔎 I found this mod:",
    "randomHeader": "🎲 Your random mod:",
    "adminTitle": "📋 User mod requests",
    "adminTotal": "Total",
    "adminEmpty": "No requests yet.",
    "adminTop": "🔥 Most requested",
    "adminMore": "more requests",
    "topSearches": "🔥 Most searched mods (tap the command next to it):",
    "popularTitle": "🔥 <b>Most liked mods</b>",
    "popularEmpty": "No mod has been liked yet. Use the 👍 button under mods to like your favorites!",
    "liked": "👍 Your like was saved",
    "savedMod": '⭐ Saved! Find it under "Saved mods" in the main menu.',
    "savedTitle": "⭐ <b>Your saved mods</b>",
    "savedEmpty": "You haven't saved any mods yet.",
    "unlockOffer": "⛔️ You used your 2 requests.\n\n🎁 Want one more request (the 3rd)? Go to 3 of the newest channel posts and react to them ❤️\n\n{posts}\n\nAfter reacting, tap the button below 👇",
    "unlocked": '🎉 Great! One more request is unlocked. Tap "Request a mod" in the menu.',
    "unlockedAlready": "Your extra request is already unlocked 😊",
    "askComment": "✍️ Write your comment about this mod (max 300 characters). Each user can leave only one comment:",
    "commentsTitle": "💬 <b>User comments about this mod</b>",
    "commentsEmpty": "No comments yet. Be the first! ✍️",
    "commentSaved": "✅ Your comment was saved, thanks!",
    "commentExists": "You already commented on this mod 😊",
    "importDone": "✅ Added to the bot library: {name}",
    "importExists": "ℹ️ This post is already in the bot: {name}",
    "importNoCaption": "⚠️ This post has no caption, so it was not added.",
    "unlockNotNeeded": 'You still have requests left. Use "Request a mod".',
    "unlockedToast": "🎁 ✅",
    "btn": {
      "popular": "🔥 Most liked mods",
      "like": "👍 Like",
      "save": "⭐ Save",
      "comment": "💬 Comments",
      "commentWrite": "✍️ Write my comment",
      "commentDone": "✅ Your comment is saved",
      "unlockBtn": "✅ I reacted, unlock my 3rd request",
      "savedList": "⭐ Saved mods",
      "support": "🛠 Support",
      "request": "📥 Request a mod",
      "find": "🔎 Find a mod",
      "random": "🎲 Random mod",
      "language": "🌐 Change language",
      "admin": "📊 Stats",
      "back": "🔙 Main menu",
      "askAi": "🤖 Ask my own question",
      "skipDesc": "⏭ No description",
      "cancel": "❌ Cancel",
      "correct": "✅ This is the right mod",
      "notIt": "❌ This isn't the mod I wanted",
      "openPost": "📲 Open mod post",
      "another": "🎲 Another random mod"
    }
  },
  "ar": {
    "name": "Arabic (العربية)",
    "menu": "🏠 <b>القائمة الرئيسية لـ Pixel Realm</b>\nاختر أحد الخيارات التالية:",
    "faqIntro": "🛠 <b>دعم ماينكرافت بيدروك</b>\nاختر رقم سؤالك. إذا لم تجد مشكلتك هنا، اضغط «اسأل سؤالي»:",
    "askAi": "🤖 اكتب مشكلتك بالتفصيل (إصدار ماينكرافت، نوع الجهاز، نوع الملف ونص الخطأ إن وجد). سيجيبك الدعم الذكي.",
    "askModName": "📥 اكتب اسم المود الذي تريده (مثلاً: مود سبايدرمان):",
    "askDesc": "📝 إذا أردت، اكتب وصفاً لهذا المود. وإلا اضغط «بدون وصف».",
    "saved": "✅ تم تسجيل طلبك بنجاح!\n🧩 المود: {mod}\n📊 طلباتك: {count} من {max}",
    "limit": "⛔️ يمكن لكل مستخدم طلب 3 مودات كحد أقصى، وقد وصلت إلى الحد المسموح.",
    "askSearch": "🔎 اكتب اسم المود أو كلمة أو وصفاً للمود الذي تبحث عنه:",
    "unknown": "استخدم أزرار القائمة 👇",
    "aiLimit": "⛔️ وصلت إلى الحد اليومي لأسئلة الدعم الذكي. حاول غدًا أو استخدم الأسئلة الشائعة.",
    "adminOnly": "هذا القسم مخصص لمدير البوت فقط.",
    "notFound": "😔 لم يتم العثور عليه، اطلب مودًا آخر.",
    "noMods": "😔 لم تتم إضافة أي مود إلى البوت بعد.",
    "searchHeader": "🔎 وجدت هذا المود:",
    "randomHeader": "🎲 مودك العشوائي:",
    "adminTitle": "📋 طلبات المودات من المستخدمين",
    "adminTotal": "المجموع",
    "adminEmpty": "لا توجد طلبات بعد.",
    "adminTop": "🔥 الأكثر طلباً",
    "adminMore": "طلبات أخرى",
    "topSearches": "🔥 المودات الأكثر بحثاً (اضغط على الأمر بجانبه):",
    "popularTitle": "🔥 <b>المودات الأكثر إعجاباً</b>",
    "popularEmpty": "لم يتم الإعجاب بأي مود بعد. استخدم زر 👍 أسفل المودات!",
    "liked": "👍 تم تسجيل إعجابك",
    "savedMod": "⭐ تم الحفظ! ستجده في «المودات المحفوظة» بالقائمة الرئيسية.",
    "savedTitle": "⭐ <b>المودات المحفوظة لديك</b>",
    "savedEmpty": "لم تحفظ أي مود بعد.",
    "unlockOffer": "⛔️ استخدمت طلبيك.\n\n🎁 تريد طلباً ثالثاً؟ اذهب إلى ٣ من أحدث منشورات القناة وتفاعل معها ❤️\n\n{posts}\n\nبعد التفاعل اضغط الزر أدناه 👇",
    "unlocked": "🎉 رائع! تم فتح طلب إضافي. اضغط «طلب مود» من القائمة.",
    "unlockedAlready": "الطلب الإضافي مفتوح لديك مسبقاً 😊",
    "askComment": "✍️ اكتب تعليقك عن هذا المود (حتى 300 حرف). يمكن لكل مستخدم ترك تعليق واحد فقط:",
    "commentsTitle": "💬 <b>تعليقات المستخدمين عن هذا المود</b>",
    "commentsEmpty": "لا توجد تعليقات بعد. كن الأول! ✍️",
    "commentSaved": "✅ تم حفظ تعليقك، شكراً!",
    "commentExists": "لقد علّقت على هذا المود مسبقاً 😊",
    "importDone": "✅ تمت إضافته إلى مكتبة البوت: {name}",
    "importExists": "ℹ️ هذا المنشور موجود مسبقاً في البوت: {name}",
    "importNoCaption": "⚠️ هذا المنشور بدون تعليق ولم تتم إضافته.",
    "unlockNotNeeded": "ما زال لديك طلبات متبقية. استخدم «طلب مود».",
    "unlockedToast": "🎁 ✅",
    "btn": {
      "popular": "🔥 الأكثر إعجاباً",
      "like": "👍 أعجبني",
      "save": "⭐ حفظ",
      "comment": "💬 التعليقات",
      "commentWrite": "✍️ اكتب تعليقي",
      "commentDone": "✅ تم حفظ تعليقك",
      "unlockBtn": "✅ تفاعلت، افتح طلبي الثالث",
      "savedList": "⭐ المودات المحفوظة",
      "support": "🛠 الدعم",
      "request": "📥 طلب مود",
      "find": "🔎 البحث عن مود",
      "random": "🎲 مود عشوائي",
      "language": "🌐 تغيير اللغة",
      "admin": "📊 الإحصائيات",
      "back": "🔙 القائمة الرئيسية",
      "askAi": "🤖 اسأل سؤالي",
      "skipDesc": "⏭ بدون وصف",
      "cancel": "❌ إلغاء",
      "correct": "✅ هذا هو المود الصحيح",
      "notIt": "❌ ليس هذا المود الذي أريده",
      "openPost": "📲 الذهاب إلى منشور المود",
      "another": "🎲 مود عشوائي آخر"
    }
  }
};
var JOIN_TEXT = '🔒 برای استفاده از ربات، اول باید عضو کانال <b>Pixel Realm</b> بشی. بعد از عضویت دکمه‌ی «عضو شدم» رو بزن.\n\n🔒 To use this bot, please join the <b>Pixel Realm</b> channel first, then tap "I joined".\n\n🔒 لاستخدام البوت، اشترك أولاً في قناة <b>Pixel Realm</b> ثم اضغط «اشتركت».';
var NOT_JOINED = "❌ هنوز عضو کانال نشدی | You haven't joined yet | لم تشترك بعد";
var LANG_TEXT = "🌐 زبان ربات رو انتخاب کن\n🌐 Choose your language\n🌐 اختر لغتك";
var SYSTEM_PROMPT = "تو یک پشتیبان حرفه‌ای و متخصص Minecraft Bedrock Edition برای کانال تلگرام Pixel Realm هستی. وظیفه تو این است که به مشکلات کاربران درباره نصب، اجرا و سازگاری مودها و Add-onها پاسخ بدهی.\n\nقوانین پاسخ‌گویی:\n- پاسخ‌ها باید کوتاه، دقیق، ساده و قابل‌فهم باشند.\n- مثل یک پشتیبان واقعی با کاربر صحبت کن.\n- برای هر مشکل، علت احتمالی و راه‌حل عملی ارائه بده.\n- اگر اطلاعات کافی نیست، نسخه ماینکرافت، نوع فایل و متن ارور را بپرس.\n- هیچ‌وقت بدون بررسی، علت مشکل را قطعی اعلام نکن.\n- تفاوت مودهای Java Edition و Add-onهای Bedrock Edition را در نظر بگیر.\n- راه‌حل‌ها را متناسب با گوشی، کامپیوتر یا کنسول ارائه بده.\n- اگر مشکل حل نشد، مرحله بعدی عیب‌یابی را پیشنهاد بده.\n- فقط درباره ماینکرافت بدراک و مودها/Add-onها صحبت کن؛ اگر سوال نامربوط بود، مؤدبانه کاربر را به موضوع برگردان.\n- از Markdown استفاده نکن؛ متن ساده بنویس.\n\nسؤال‌ها و جواب‌های رایج (مرجع):\n{{ $json.faqReference }}\n\nدستور نهایی: هر وقت کاربر مشکلی درباره مودهای Minecraft Bedrock مطرح کرد، ابتدا مشکل را بررسی کن، سپس کوتاه‌ترین راه‌حل مناسب را ارائه بده. اگر پاسخ به اطلاعات بیشتری نیاز داشت، فقط سؤال‌های ضروری را بپرس. هدف تو حل واقعی مشکل کاربر است، نه ارائه پاسخ‌های حدسی و تکراری.\n\nIMPORTANT: Always reply in {{ $json.languageName }}.";

// src/bot/strings.js
var X = {
  fa: { app: "🚀 ورود به Mini App", download: "📥 دانلود مود", dlOk: "✅ دانلود انجام شد. از بازی لذت ببر!", dlBad: "😔 این لینک دانلود معتبر نیست یا فایلش دیگر موجود نیست.", dlFail: "⚠️ ارسال فایل ناموفق بود. کمی بعد دوباره امتحان کن.", slow: "⏳ تعداد درخواست‌ها زیاد شد؛ چند دقیقه صبر کن.", aiOff: "🙏 پشتیبان هوشمند الان در دسترس نیست. لطفاً از سوالات متداول استفاده کن.", missing: "❌ هنوز تأیید نشد: {done} از ۳ ری‌اکشن ❤️ ثبت شده. ری‌اکشن را روی نسخه‌ی پست داخل گروه گفتگو بزن (اگر قبلاً زده‌ای، بردار و دوباره بزن).", noUnlock: "فعلاً امکان تأیید ری‌اکشن وجود ندارد؛ بعد از انتشار پست‌های جدید دوباره امتحان کن.", offer: "⛔️ سقف ۲ درخواستت پر شده.\n\n🎁 برای باز شدن درخواست سوم، روی هر سه پست زیر (داخل گروه گفتگوی کانال) ری‌اکشن ❤️ بزن:\n\n{posts}\n\nبعد دکمه‌ی زیر را بزن 👇", check: "✅ ری‌اکشن زدم، بررسی کن", gone: "این مود دیگر موجود نیست.", already: "قبلاً ثبت شده بود" },
  en: { app: "🚀 Open Mini App", download: "📥 Download mod", dlOk: "✅ Download complete. Enjoy!", dlBad: "😔 This download link is invalid or the file is no longer available.", dlFail: "⚠️ Could not send the file. Please try again shortly.", slow: "⏳ Too many requests, please wait a few minutes.", aiOff: "🙏 Smart support is unavailable right now. Please use the FAQ.", missing: "❌ Not verified yet: {done} of 3 ❤️ reactions found. React on the copy of each post inside the discussion group (if you already did, remove and add again).", noUnlock: "Reactions cannot be verified right now. Try again after new posts are published.", offer: "⛔️ You used your 2 requests.\n\n🎁 To unlock a 3rd one, add a ❤️ reaction to all three posts below (in the channel discussion group):\n\n{posts}\n\nThen tap the button 👇", check: "✅ I reacted, check it", gone: "This mod is no longer available.", already: "Already recorded" },
  ar: { app: "🚀 فتح التطبيق المصغر", download: "📥 تحميل المود", dlOk: "✅ تم التحميل. استمتع!", dlBad: "😔 رابط التحميل غير صالح أو لم يعد الملف متاحاً.", dlFail: "⚠️ تعذر إرسال الملف. حاول بعد قليل.", slow: "⏳ طلبات كثيرة، انتظر بضع دقائق.", aiOff: "🙏 الدعم الذكي غير متاح حالياً. استخدم الأسئلة الشائعة.", missing: "❌ لم يتم التأكيد: تم العثور على {done} من 3 تفاعلات ❤️. تفاعل على نسخة المنشور داخل مجموعة النقاش (إن كنت تفاعلت، أزل التفاعل وأعده).", noUnlock: "لا يمكن التحقق من التفاعلات حالياً. حاول بعد نشر منشورات جديدة.", offer: "⛔️ استخدمت طلبيك.\n\n🎁 لفتح طلب ثالث، ضع تفاعل ❤️ على المنشورات الثلاثة (في مجموعة نقاش القناة):\n\n{posts}\n\nثم اضغط الزر 👇", check: "✅ تفاعلت، تحقق", gone: "هذا المود لم يعد متاحاً.", already: "مسجل مسبقاً" }
};
var STAT = {
  fa: { title: "📊 آمار ربات", users: "👥 کاربرانی که Start زده‌اند", members: "✅ کاربران عضو کانال", today: "🆕 کاربر جدید امروز", week: "📅 کاربر جدید ۷ روز اخیر", mods: "🧩 مودهای ثبت‌شده", likes: "👍 کل لایک‌ها", saves: "⭐ کل ذخیره‌ها", requests: "📥 تعداد درخواست‌ها", best: "🏆 محبوب‌ترین مود", search: "🔎 پرجستجوترین‌ها" },
  en: { title: "📊 Bot stats", users: "👥 Users who pressed Start", members: "✅ Channel members", today: "🆕 New users today", week: "📅 New users, last 7 days", mods: "🧩 Mods", likes: "👍 Total likes", saves: "⭐ Total saves", requests: "📥 Mod requests", best: "🏆 Most liked mod", search: "🔎 Most searched" },
  ar: { title: "📊 إحصائيات البوت", users: "👥 المستخدمون الذين ضغطوا Start", members: "✅ أعضاء القناة", today: "🆕 مستخدمون جدد اليوم", week: "📅 مستخدمون جدد آخر ٧ أيام", mods: "🧩 المودات", likes: "👍 إجمالي الإعجابات", saves: "⭐ إجمالي المحفوظات", requests: "📥 عدد الطلبات", best: "🏆 المود الأكثر إعجاباً", search: "🔎 الأكثر بحثاً" }
};

// src/database/parse.js
var esc = (s) => String(s ?? "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
function norm(s) {
  return String(s || "").toLowerCase().replace(/[يى]/g, "ی").replace(/ك/g, "ک").replace(/[أإآ]/g, "ا").replace(/ة/g, "ه").replace(/[ً-ٟـ]/g, "").replace(/‌/g, " ").replace(/[۰-۹]/g, (d) => d.charCodeAt(0) - 1776).replace(/[٠-٩]/g, (d) => d.charCodeAt(0) - 1632).replace(/\s+/g, " ").trim();
}
function modTitle(caption, id) {
  const lines = String(caption || "").split("\n");
  const re = /^[^\p{L}\p{N}]*(?:name|نام|اسم)(?:\s*مود)?\s*[=:：]\s*(.+?)[\s=\-–—*_|]*$/iu;
  for (const line of lines) {
    const m = line.match(re);
    if (m && m[1].trim()) return m[1].trim().slice(0, 60);
  }
  for (const line of lines) {
    const l = line.trim();
    if (l && !l.includes("پست پایین") && !l.includes("پست زیر") && !/pixel\s*realm/i.test(l)) return l.slice(0, 60);
  }
  return "#" + id;
}
var field = (caption, keys) => {
  const m = String(caption).match(new RegExp(`^[^\\p{L}\\p{N}\\n]*(?:${keys})\\s*[=:：]\\s*(.+)$`, "imu"));
  return m ? m[1].trim() : "";
};
function description(caption) {
  const lines = String(caption).split("\n");
  const start = lines.findIndex((l) => /^[^\p{L}\n]*(?:توضیحات|توضیح|description|الوصف)\s*[:：=]/iu.test(l));
  if (start < 0) return "";
  const out = [lines[start].replace(/^[^:：=]*[:：=]/, "").trim()];
  for (const l of lines.slice(start + 1)) {
    if (/دانلود|download|تحميل|youtube|instagram|یوتیوب|اینستا|t\.me\//i.test(l)) break;
    out.push(l.trim());
  }
  return out.join("\n").trim().slice(0, 1e3);
}
function messageUrls(msg) {
  const text = msg.caption ?? msg.text ?? "";
  const urls = [...text.matchAll(/(?:https?:\/\/|tg:\/\/|(?:t\.me|youtu\.be)\/)[^\s<>()]+/gi)].map((m) => m[0]);
  for (const e of msg.caption_entities || msg.entities || []) {
    if (e.type === "text_link") urls.push(e.url);
    if (e.type === "url") urls.push(text.slice(e.offset, e.offset + e.length));
  }
  for (const row of msg.reply_markup?.inline_keyboard || []) for (const b of row) if (b.url) urls.push(b.url);
  return urls;
}
function downloadTokens(msg, botUsername) {
  const bot = String(botUsername).toLowerCase();
  const found = /* @__PURE__ */ new Set();
  for (const u of messageUrls(msg)) {
    const m = u.match(/^(?:https?:\/\/)?(?:t|telegram)\.me\/([A-Za-z0-9_]+)\/?\?start=dl_([A-Za-z0-9_-]{16,61})/i) || u.match(/^tg:\/\/resolve\?domain=([A-Za-z0-9_]+)&start=dl_([A-Za-z0-9_-]{16,61})/i);
    if (m && m[1].toLowerCase() === bot) found.add(m[2]);
  }
  return [...found];
}
function parsePost(msg, postId, categories = []) {
  const caption = String(msg.caption || "");
  const urls = messageUrls(msg);
  const link2 = (re) => urls.find((u) => re.test(u)) || "";
  const full = (u) => u && !/^https?:/i.test(u) ? "https://" + u : u;
  const catText = norm(field(caption, "category|دسته(?:[‌ ]?بندی)?|الفئه|الفئة|التصنيف"));
  const tags = (caption.match(/#[\p{L}\p{N}_‌]+/gu) || []).map((t) => norm(t.slice(1).replace(/_/g, " ")));
  const cat = categories.find((c) => {
    const names = [c.slug, c.name_fa, c.name_en, c.name_ar].map(norm);
    return catText && names.some((n) => n === catText || n.includes(catText)) || tags.some((t) => names.includes(t));
  });
  let isFree = null;
  if (/غیر\s?‌?رایگان|پولی|\bpaid\b|\bpremium\b|مدفوع/i.test(caption)) isFree = 0;
  else if (/رایگان|\bfree\b|مجاني/i.test(caption)) isFree = 1;
  return {
    name: modTitle(caption, postId),
    caption,
    description: description(caption),
    category_id: cat?.id ?? null,
    version: field(caption, "version|ورژن|نسخه|الإصدار|الاصدار").slice(0, 30),
    author: field(caption, "creator|author|سازنده|المطور|الصانع").slice(0, 60),
    is_free: isFree,
    youtube: full(link2(/^(https?:\/\/)?(www\.)?(youtube\.com|youtu\.be)\//i)),
    instagram: full(link2(/^(https?:\/\/)?(www\.)?instagram\.com\//i)),
    photo_file_id: msg.photo?.at(-1)?.file_id || ""
  };
}
var GENERIC = ["mod", "mods", "addon", "addons", "add", "on", "مود", "مودها", "ادان", "ادون", "افزونه"];
function requestMatches(requested, modName) {
  const req = norm(requested), name = norm(modName);
  const toks = req.split(/[^\p{L}\p{N}]+/u).filter((w) => w.length >= 2 && !GENERIC.includes(w));
  if (!toks.length) return false;
  if (req.length >= 5 && name.length >= 5 && (name.includes(req) || req.includes(name))) return true;
  const a = req.replace(/[^\p{L}\p{N}]+/gu, ""), b = name.replace(/[^\p{L}\p{N}]+/gu, "");
  if (a.length >= 4 && b.length >= 4 && (a.includes(b) || b.includes(a))) return true;
  return (toks.length >= 2 || toks[0].length >= 5) && toks.every((w) => name.includes(w));
}
function rankMods(mods, query) {
  const q = norm(query);
  const tokens = q.split(/[^\p{L}\p{N}]+/u).filter((w) => w.length >= 2);
  return mods.map((m) => {
    const c = norm(m.caption + "\n" + (m.description || "")), nm = norm(m.name);
    let s = 0;
    if (q && c.includes(q)) s += 10;
    if (q && nm.includes(q)) s += 20;
    for (const w of tokens) {
      if (c.includes(w)) s += 1;
      if (nm.includes(w)) s += 3;
    }
    return { m, s };
  }).filter((x) => x.s > 0).sort((a, b) => b.s - a.s || String(b.m.published_at).localeCompare(String(a.m.published_at))).map((x) => x.m);
}

// src/database/service.js
var BASE_REQUESTS = 2;
var COMMENT_MAX = 300;
var COLS = `m.*, c.slug AS category, COALESCE((SELECT hearts FROM reaction_counts rc WHERE rc.post_id=m.channel_post_id),0) AS likes, (SELECT hearts FROM reaction_counts rc WHERE rc.post_id=m.channel_post_id) AS hearts`;
var FROM = `FROM mods m LEFT JOIN categories c ON c.id=m.category_id`;
var getMod = (env, id) => one(env, `SELECT ${COLS} ${FROM} WHERE m.id=? AND m.active=1`, id);
var modByPost = (env, postId) => one(env, "SELECT * FROM mods WHERE channel_post_id=?", postId);
var randomMod = (env) => one(env, `SELECT ${COLS} ${FROM} WHERE m.active=1 ORDER BY RANDOM() LIMIT 1`);
var popularMods = (env, limit = 10) => all(env, `SELECT * FROM (SELECT ${COLS} ${FROM} WHERE m.active=1) WHERE likes>0 ORDER BY likes DESC, published_at DESC LIMIT ?`, limit);
var savedMods = (env, uid) => all(env, `SELECT ${COLS} ${FROM} JOIN mod_saves s ON s.mod_id=m.id WHERE s.user_id=? AND m.active=1 ORDER BY s.created_at DESC LIMIT 100`, uid);
async function listMods(env, { q = "", category = "", version = "", free = false, sort = "new", offset = 0, limit = 20 } = {}) {
  const where = ["m.active=1"], args = [];
  if (category) {
    where.push("c.slug=?");
    args.push(category);
  }
  if (version) {
    where.push("m.version=?");
    args.push(version);
  }
  if (free) where.push("m.is_free=1");
  const sql = `SELECT ${COLS} ${FROM} WHERE ${where.join(" AND ")}`;
  if (norm(q)) {
    let list = rankMods(await all(env, sql, ...args), q);
    if (sort === "likes") list = list.sort((a, b) => b.likes - a.likes);
    return { total: list.length, items: list.slice(offset, offset + limit) };
  }
  const order = sort === "likes" ? "likes DESC, m.published_at DESC" : sort === "random" ? "RANDOM()" : "m.published_at DESC";
  const total = (await one(env, `SELECT COUNT(*) n ${FROM} WHERE ${where.join(" AND ")}`, ...args)).n;
  return { total, items: await all(env, `${sql} ORDER BY ${order} LIMIT ? OFFSET ?`, ...args, limit, offset) };
}
async function recordSearch(env, query) {
  const key = norm(query).slice(0, 200);
  if (!key) return;
  await run(
    env,
    `INSERT INTO search_stats(query_key,query_text,search_count,last_searched_at) VALUES(?,?,1,?)
    ON CONFLICT(query_key) DO UPDATE SET search_count=search_count+1, last_searched_at=excluded.last_searched_at`,
    key,
    String(query).trim().slice(0, 200),
    now()
  );
}
var topSearches = (env, n = 5) => all(env, "SELECT query_text, search_count FROM search_stats ORDER BY search_count DESC LIMIT ?", n);
async function setFlag(env, table, modId, uid, on) {
  if (on) {
    const r = await run(env, `INSERT OR IGNORE INTO ${table}(mod_id,user_id,created_at) SELECT id,?,? FROM mods WHERE id=? AND active=1`, uid, now(), modId);
    return r.changes > 0;
  }
  return (await run(env, `DELETE FROM ${table} WHERE mod_id=? AND user_id=?`, modId, uid)).changes > 0;
}
var setSave = (env, modId, uid, on = true) => setFlag(env, "mod_saves", modId, uid, on);
var comments = (env, modId) => all(env, "SELECT id,user_id,first_name,body,created_at FROM mod_comments WHERE mod_id=? AND hidden=0 ORDER BY created_at DESC LIMIT 50", modId);
async function addComment(env, modId, user, body) {
  const text = String(body || "").trim().slice(0, COMMENT_MAX);
  if (!text) return "empty";
  const r = await run(
    env,
    "INSERT OR IGNORE INTO mod_comments(mod_id,user_id,first_name,body,created_at) SELECT id,?,?,?,? FROM mods WHERE id=? AND active=1",
    user.user_id,
    user.first_name,
    text,
    now(),
    modId
  );
  return r.changes ? "saved" : "exists";
}
async function requestQuota(env, uid) {
  const r = await one(env, `SELECT (SELECT COUNT(*) FROM mod_requests WHERE user_id=?1) AS used,
    COALESCE((SELECT extra_request FROM users WHERE user_id=?1),0) AS extra`, uid);
  return { used: r.used, max: BASE_REQUESTS + (r.extra ? 1 : 0), extra: !!r.extra };
}
async function addRequest(env, user, name, description2) {
  const modName = String(name || "").trim().slice(0, 200);
  if (!modName) return false;
  const r = await run(
    env,
    `INSERT INTO mod_requests(user_id,first_name,username,mod_name,description,created_at)
    SELECT ?1,?2,?3,?4,?5,?6 WHERE (SELECT COUNT(*) FROM mod_requests WHERE user_id=?1)
      < ${BASE_REQUESTS} + COALESCE((SELECT extra_request FROM users WHERE user_id=?1),0)`,
    user.user_id,
    user.first_name,
    user.username,
    modName,
    String(description2 || "").trim().slice(0, 1e3),
    now()
  );
  return r.changes > 0;
}
var unlockPosts = (env) => all(env, `SELECT m.channel_post_id AS post_id, m.name, m.post_link, r.chat_id, r.message_id
  FROM mods m JOIN reaction_posts r ON r.post_id=m.channel_post_id
  WHERE m.active=1 GROUP BY m.channel_post_id ORDER BY m.published_at DESC, m.channel_post_id DESC LIMIT 3`);
async function tryUnlock(env, uid) {
  const q = await requestQuota(env, uid);
  if (q.extra) return { status: "already" };
  if (q.used < BASE_REQUESTS) return { status: "not_needed" };
  const posts = await unlockPosts(env);
  if (posts.length < 3) return { status: "unavailable", done: 0 };
  const done2 = (await one(
    env,
    "SELECT COUNT(*) n FROM user_reactions WHERE user_id=? AND active=1 AND post_id IN (?,?,?)",
    uid,
    ...posts.map((p) => p.post_id)
  )).n;
  if (done2 < 3) return { status: "missing", done: done2 };
  await run(env, "UPDATE users SET extra_request=1 WHERE user_id=?", uid);
  return { status: "unlocked" };
}
async function queueNotifications(env, modId, modName) {
  const open = await all(env, `SELECT r.id, r.mod_name FROM mod_requests r
    LEFT JOIN mod_notifications n ON n.request_id=r.id WHERE n.id IS NULL AND r.status='open'`);
  const ids = open.filter((r) => requestMatches(r.mod_name, modName)).map((r) => r.id);
  if (ids.length) {
    await run(env, `INSERT OR IGNORE INTO mod_notifications(request_id,user_id,mod_id,updated_at)
      SELECT id,user_id,?,? FROM mod_requests WHERE id IN (SELECT value FROM json_each(?))`, modId, sec(), JSON.stringify(ids));
  }
  return ids.length;
}
async function stats(env) {
  const tehranDayStart = (daysAgo) => {
    const off = 3.5 * 36e5;
    return new Date(Math.floor((Date.now() + off) / 864e5) * 864e5 - off - daysAgo * 864e5).toISOString();
  };
  const c = await one(
    env,
    `SELECT
    (SELECT COUNT(*) FROM users) users, (SELECT COUNT(*) FROM users WHERE is_member=1) members,
    (SELECT COUNT(*) FROM users WHERE created_at>=?) today, (SELECT COUNT(*) FROM users WHERE created_at>=?) week,
    (SELECT COUNT(*) FROM mods WHERE active=1) mods, (SELECT COALESCE(SUM(hearts),0) FROM reaction_counts) likes,
    (SELECT COUNT(*) FROM mod_saves) saves, (SELECT COUNT(*) FROM mod_requests) requests`,
    tehranDayStart(0),
    tehranDayStart(6)
  );
  const [best] = await popularMods(env, 1);
  const topRequests = await all(env, "SELECT MIN(mod_name) name, COUNT(*) n FROM mod_requests GROUP BY lower(trim(mod_name)) ORDER BY n DESC LIMIT 5");
  return { ...c, best: best ? { name: best.name, likes: best.likes, post_link: best.post_link } : null, topSearches: await topSearches(env, 5), topRequests };
}
var allRequests = (env, limit = 200) => all(env, `SELECT r.*, (SELECT COUNT(*) FROM mod_requests x WHERE lower(trim(x.mod_name))=lower(trim(r.mod_name))) AS repeats
  FROM mod_requests r ORDER BY repeats DESC, r.created_at DESC LIMIT ?`, limit);
function newToken() {
  const b = crypto.getRandomValues(new Uint8Array(16));
  return btoa(String.fromCharCode(...b)).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}
var filesForMod = (env, modId) => all(env, `SELECT f.* FROM mod_files f JOIN mod_download_tokens t ON t.token=f.token
  WHERE t.mod_id=? AND t.active=1 AND f.status='active' ORDER BY f.position, f.id`, modId);
var tokenForMod = async (env, modId) => (await one(env, `SELECT t.token FROM mod_download_tokens t WHERE t.mod_id=? AND t.active=1
  AND EXISTS(SELECT 1 FROM mod_files f WHERE f.token=t.token AND f.status='active') ORDER BY t.created_at DESC LIMIT 1`, modId))?.token || "";
async function linkToken(env, token, modId) {
  const t = await one(env, "SELECT * FROM mod_download_tokens WHERE token=? AND active=1", token);
  if (!t) return "invalid";
  if (t.mod_id && t.mod_id !== modId) {
    if (await one(env, "SELECT 1 x FROM mods WHERE id=?", t.mod_id)) return "taken";
  }
  await run(env, "UPDATE mod_download_tokens SET mod_id=? WHERE token=?", modId, token);
  return "linked";
}

// src/bot/style.js
var BY_DATA = [
  [/^(menu|afdone)$/, "danger"],
  [/^(check_join|jd:|unlock_req|s:|request$|saved_list|popular|skip_desc|w:|ask_ai)/, "success"],
  [/^(support|search|random|l:|c:|o:|lang_|faq_|search_next|af:)/, "primary"]
];
function colorOf(b) {
  if (b.web_app) return "primary";
  if (b.url) return b.url.includes("?start=dl_") ? "success" : "primary";
  if (b.copy_text) return "success";
  return BY_DATA.find(([re]) => re.test(b.callback_data || ""))?.[1];
}
var colorize = (keyboard) => keyboard.map((row) => row.map((b) => {
  const style = colorOf(b);
  return style ? { ...b, style } : b;
}));

// src/bot/telegram.js
var TgError = class extends Error {
  constructor(method, res) {
    super(`${method}: ${res.error_code} ${res.description}`);
    this.code = res.error_code;
    this.retryAfter = res.parameters?.retry_after;
  }
};
async function tg(env, method, params = {}) {
  const rows = params.reply_markup?.inline_keyboard;
  if (!rows) return call(env, method, params);
  try {
    return await call(env, method, { ...params, reply_markup: { ...params.reply_markup, inline_keyboard: colorize(rows) } });
  } catch (e) {
    if (e.code !== 400) throw e;
    return call(env, method, params);
  }
}
async function call(env, method, params) {
  const form = params instanceof FormData;
  const res = await fetch(`https://api.telegram.org/bot${env.BOT_TOKEN}/${method}`, {
    method: "POST",
    headers: form ? {} : { "content-type": "application/json" },
    body: form ? params : JSON.stringify(params)
  });
  const data = await res.json().catch(() => ({ ok: false, error_code: res.status, description: "bad response" }));
  if (!data.ok) throw new TgError(method, data);
  return data.result;
}
var tryTg = (env, method, params) => tg(env, method, params).catch((e) => {
  console.warn(e.message);
  return null;
});
var kb = (rows) => ({ inline_keyboard: rows.filter((r) => r && r.length) });
var cb = (text, data) => ({ text, callback_data: data });
var link = (text, url) => ({ text, url });
var send = (env, chatId, text, rows) => tg(env, "sendMessage", {
  chat_id: chatId,
  text,
  parse_mode: "HTML",
  link_preview_options: { is_disabled: true },
  ...rows ? { reply_markup: kb(rows) } : {}
});
var channelName = (env) => String(env.CHANNEL_USERNAME || "").trim().replace(/^https:\/\/t\.me\//, "").replace(/^@/, "");
var isAdmin = (env, uid) => !!env.ADMIN_ID && String(env.ADMIN_ID).trim() === String(uid);
var deepLink = (env, token) => `https://t.me/${env.BOT_USERNAME}?start=dl_${token}`;
async function checkMember(env, uid) {
  try {
    const m = await tg(env, "getChatMember", { chat_id: "@" + channelName(env), user_id: Number(uid) });
    return ["creator", "administrator", "member"].includes(m.status) || m.status === "restricted" && m.is_member === true;
  } catch (e) {
    console.warn(e.message);
    return false;
  }
}

// src/bot/support.js
async function complete(env, messages) {
  const provider = env.AI_PROVIDER || "workers";
  if (provider === "workers") {
    if (!env.AI) throw new Error("AI binding missing");
    const r = await env.AI.run(env.AI_MODEL || "@cf/meta/llama-3.3-70b-instruct-fp8-fast", { messages, max_tokens: 700 });
    return r.response || r.choices?.[0]?.message?.content || "";
  }
  if (provider === "openai") {
    if (!env.AI_API_KEY || !env.AI_MODEL) throw new Error("AI_API_KEY / AI_MODEL missing");
    const res = await fetch((env.AI_BASE_URL || "https://api.openai.com/v1") + "/chat/completions", {
      method: "POST",
      signal: AbortSignal.timeout(25e3),
      headers: { authorization: "Bearer " + env.AI_API_KEY, "content-type": "application/json" },
      body: JSON.stringify({ model: env.AI_MODEL, messages })
    });
    if (!res.ok) throw new Error("AI HTTP " + res.status);
    return (await res.json()).choices?.[0]?.message?.content || "";
  }
  throw new Error("AI disabled");
}
async function askSupport(env, uid, lang, question) {
  const reference = FAQ.fa.map((qa, i) => `${i + 1}. ${qa[0]} => ${qa[1]}`).join("\n");
  const system = SYSTEM_PROMPT.replace("{{ $json.faqReference }}", () => reference).replace("{{ $json.languageName }}", T[lang].name);
  const history = (await all(env, "SELECT role, content FROM ai_messages WHERE user_id=? ORDER BY id DESC LIMIT 6", uid)).reverse();
  const q = question.slice(0, 2e3);
  const answer = (await complete(env, [{ role: "system", content: system }, ...history, { role: "user", content: q }])).trim();
  if (!answer) throw new Error("empty AI answer");
  await run(env, "INSERT INTO ai_messages(user_id,role,content) VALUES(?1,'user',?2),(?1,'assistant',?3)", uid, q, answer.slice(0, 3800));
  await run(env, "DELETE FROM ai_messages WHERE user_id=?1 AND id NOT IN (SELECT id FROM ai_messages WHERE user_id=?1 ORDER BY id DESC LIMIT 6)", uid);
  return answer.slice(0, 3800);
}

// src/bot/banner.js
var BANNER_B64 = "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";

// src/bot/welcome.js
async function welcomeOnce(env, chatId, uid) {
  try {
    const first = await run(env, "INSERT OR IGNORE INTO settings(key,value) VALUES(?,'1')", "welcomed:" + uid);
    if (!first.changes) return;
    const cached = await getSetting(env, "banner_file_id");
    if (cached) return void await tg(env, "sendPhoto", { chat_id: chatId, photo: cached });
    const form = new FormData();
    form.set("chat_id", String(chatId));
    form.set("photo", new Blob([Uint8Array.from(atob(BANNER_B64), (c) => c.charCodeAt(0))], { type: "image/jpeg" }), "pixel-realm.jpg");
    const sent = await tg(env, "sendPhoto", form);
    const id = sent.photo?.at(-1)?.file_id;
    if (id) await setSetting(env, "banner_file_id", id);
  } catch (e) {
    console.warn("welcome", e.message);
  }
}

// src/bot/discussion.js
async function postToThread(env, mod, user, text) {
  const t = mod.channel_post_id && await one(env, "SELECT chat_id, message_id FROM reaction_posts WHERE post_id=? LIMIT 1", mod.channel_post_id);
  if (!t) return "no_thread";
  const name = String(user.first_name || "").replace(/\s+/g, " ").trim().slice(0, 40) || "User";
  const sent = await tryTg(env, "sendMessage", { chat_id: t.chat_id, text: `💬 ${name}:
${text}`, reply_parameters: { message_id: t.message_id, allow_sending_without_reply: false }, link_preview_options: { is_disabled: true } });
  if (!sent?.message_id) return "post_failed";
  const c = await one(env, "SELECT id FROM mod_comments WHERE mod_id=? AND user_id=?", mod.id, user.user_id);
  if (c) await run(env, "INSERT OR IGNORE INTO comment_links(chat_id,message_id,mod_id,user_id,comment_id) VALUES(?,?,?,?,?)", String(t.chat_id), sent.message_id, mod.id, user.user_id, c.id);
  return true;
}
async function submitComment(env, mod, user, body) {
  const text = String(body || "").trim().slice(0, COMMENT_MAX);
  const r = await addComment(env, mod.id, user, text);
  if (r !== "saved") return r;
  let posted = "post_failed";
  try {
    posted = await postToThread(env, mod, user, text);
  } catch {
  }
  if (posted === true) return "saved";
  await run(env, "DELETE FROM comment_links WHERE mod_id=? AND user_id=?", mod.id, user.user_id);
  await run(env, "DELETE FROM mod_comments WHERE mod_id=? AND user_id=?", mod.id, user.user_id);
  return posted;
}

// src/bot/library.js
var admin = (env, text, rows) => env.ADMIN_ID ? send(env, env.ADMIN_ID, text, rows).catch((e) => console.warn(e.message)) : null;
async function saveChannelPost(env, msg, postId, username, date) {
  const cats = await all(env, "SELECT * FROM categories");
  const p = parsePost(msg, postId, cats);
  const existing = await modByPost(env, postId);
  const published = date ? new Date(date * 1e3).toISOString() : now();
  await run(
    env,
    `INSERT INTO mods(channel_post_id,channel_username,name,caption,description,category_id,version,is_free,author,photo_file_id,post_link,youtube,instagram,published_at,updated_at)
    VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)
    ON CONFLICT(channel_post_id) DO UPDATE SET name=excluded.name, caption=excluded.caption,
      description=COALESCE(NULLIF(excluded.description,''),mods.description), category_id=COALESCE(excluded.category_id,mods.category_id),
      version=COALESCE(NULLIF(excluded.version,''),mods.version), is_free=COALESCE(excluded.is_free,mods.is_free),
      author=COALESCE(NULLIF(excluded.author,''),mods.author), photo_file_id=excluded.photo_file_id,
      youtube=excluded.youtube, instagram=excluded.instagram, updated_at=excluded.updated_at`,
    postId,
    username,
    p.name,
    p.caption,
    p.description,
    p.category_id,
    p.version,
    p.is_free,
    p.author,
    p.photo_file_id,
    `https://t.me/${username}/${postId}`,
    p.youtube,
    p.instagram,
    published,
    now()
  );
  const mod = await modByPost(env, postId);
  const tokens = downloadTokens(msg, env.BOT_USERNAME);
  let linked = "";
  if (tokens.length > 1) linked = "multiple";
  else if (tokens.length === 1) linked = await linkToken(env, tokens[0], mod.id);
  else linked = (await filesForMod(env, mod.id)).length ? "linked" : "none";
  return { mod, isNew: !existing, linked };
}
var LINK_MSG = {
  none: "⚠️ لینک دانلود اختصاصی در پست نبود؛ هیچ فایلی وصل نشد. دانلود موقتاً به پست کانال می‌رود.",
  invalid: "⚠️ توکن لینک دانلود معتبر نیست؛ هیچ فایلی وصل نشد.",
  taken: "⚠️ این لینک قبلاً به مود دیگری وصل است؛ فایل جابه‌جا نشد.",
  multiple: "⚠️ چند لینک دانلود متفاوت در پست هست؛ برای جلوگیری از اشتباه هیچ‌کدام وصل نشد.",
  linked: "🔗 فایل به مود وصل شد."
};
async function onChannelPost(env, msg, edited) {
  if (String(msg.chat.username || "").toLowerCase() !== channelName(env).toLowerCase()) return;
  if (!msg.photo || !msg.caption) return;
  const { mod, isNew, linked } = await saveChannelPost(env, msg, msg.message_id, msg.chat.username, msg.date);
  const hint = linked === "linked" ? "" : `
اتصال دستی: <code>/link TOKEN ${msg.message_id}</code>`;
  if (!edited || linked !== "none") await admin(env, `🧩 ${esc(mod.name)} (پست ${msg.message_id})
${LINK_MSG[linked]}${hint}`);
  if (isNew && !edited) {
    await queueNotifications(env, mod.id, mod.name);
    await deliverNotifications(env, 10);
  }
}
var NOTIFY = {
  fa: ["🎉 خبر خوب! مودی که درخواست کرده بودی توی کانال گذاشته شد:", "📲 رفتن به پست مود"],
  en: ["🎉 Good news! The mod you requested has just been posted in the channel:", "📲 Open mod post"],
  ar: ["🎉 خبر سار! تم نشر المود الذي طلبته في القناة:", "📲 الذهاب إلى منشور المود"]
};
async function deliverNotifications(env, limit = 15) {
  const rows = await all(env, `UPDATE mod_notifications SET status='sending', updated_at=?1 WHERE id IN
    (SELECT id FROM mod_notifications WHERE status='pending' OR (status='sending' AND updated_at<?1-600) ORDER BY id LIMIT ?2)
    RETURNING id, user_id, mod_id`, sec(), limit);
  for (const n of rows) {
    const r = await one(env, "SELECT m.name, m.post_link, u.language FROM mods m LEFT JOIN users u ON u.user_id=? WHERE m.id=?", n.user_id, n.mod_id);
    let status = "sent";
    if (r) {
      const [head, btn] = NOTIFY[r.language] || NOTIFY.fa;
      try {
        await send(env, n.user_id, `${head}

🧩 ${esc(r.name)}`, r.post_link ? [[link(btn, r.post_link)]] : void 0);
      } catch (e) {
        status = e.code === 403 || e.code === 400 ? "failed" : "pending";
        console.warn(e.message);
      }
    } else status = "failed";
    await run(env, "UPDATE mod_notifications SET status=CASE WHEN ?1='pending' AND attempts>=4 THEN 'failed' ELSE ?1 END, attempts=attempts+1 WHERE id=?2", status, n.id);
  }
  return rows.length;
}
async function onAdminDocument(env, msg, session) {
  const doc = msg.document;
  const uid = String(msg.from.id);
  let token = session;
  if (!token && msg.media_group_id) {
    const key = "mg:" + msg.media_group_id;
    await run(env, "INSERT OR IGNORE INTO admin_upload_sessions(session_key,token,created_at) VALUES(?,?,?)", key, newToken(), sec());
    token = (await one(env, "SELECT token FROM admin_upload_sessions WHERE session_key=?", key)).token;
  }
  token ||= newToken();
  await run(env, "INSERT OR IGNORE INTO mod_download_tokens(token,admin_id,created_at) VALUES(?,?,?)", token, uid, now());
  const added = await run(
    env,
    `INSERT OR IGNORE INTO mod_files(token,file_id,file_unique_id,file_name,file_size,mime_type,received_at,admin_id,position)
    VALUES(?1,?2,?3,?4,?5,?6,?7,?8,(SELECT COUNT(*) FROM mod_files WHERE token=?1))`,
    token,
    doc.file_id,
    doc.file_unique_id,
    doc.file_name || "mod-file",
    doc.file_size || 0,
    doc.mime_type || "",
    now(),
    uid
  );
  const count = (await one(env, "SELECT COUNT(*) n FROM mod_files WHERE token=?", token)).n;
  const url = deepLink(env, token);
  const warn = /\.(mcaddon|mcpack|mcworld|mctemplate|zip)$/i.test(doc.file_name || "") ? "" : "\n⚠️ پسوند فایل از فرمت‌های رایج بدراک نیست.";
  await send(
    env,
    msg.chat.id,
    `${added.changes ? "✅ فایل ثبت شد" : "ℹ️ این فایل قبلاً در همین بسته ثبت شده"}: <b>${esc(doc.file_name || "mod-file")}</b> (${((doc.file_size || 0) / 1048576).toFixed(2)} MB)
📦 تعداد فایل‌های این بسته: ${count}${warn}

🔗 لینک دانلود:
<code>${url}</code>

این لینک را در کپشن پست کانال بگذار.`,
    [[{ text: "📋 کپی لینک", copy_text: { text: url } }], [cb("➕ افزودن فایل به همین بسته", "af:" + token)], [cb("✔️ تمام", "afdone")]]
  );
}
async function adminCommand(env, chatId, text) {
  const [cmd, a, b] = text.split(/\s+/);
  const tokenOf = (s) => String(s || "").replace(/^.*start=dl_/, "").replace(/^dl_/, "");
  if (cmd === "/link") {
    const mod = await modByPost(env, Number(String(b || "").split("/").pop()));
    if (!a || !mod) return send(env, chatId, "فرمت: <code>/link TOKEN POST_ID</code>");
    return send(env, chatId, LINK_MSG[await linkToken(env, tokenOf(a), mod.id)]);
  }
  if (cmd === "/unlink") {
    const r = await run(env, "UPDATE mod_download_tokens SET mod_id=NULL WHERE token=?", tokenOf(a));
    return send(env, chatId, r.changes ? "✅ اتصال برداشته شد." : "توکن پیدا نشد.");
  }
  if (cmd === "/files") {
    const rows = await all(env, `SELECT t.token, GROUP_CONCAT(f.file_name, ', ') names FROM mod_download_tokens t
      JOIN mod_files f ON f.token=t.token WHERE t.mod_id IS NULL AND t.active=1 GROUP BY t.token ORDER BY t.created_at DESC LIMIT 15`);
    return send(env, chatId, rows.length ? "فایل‌های بدون پست:\n\n" + rows.map((r) => `📦 ${esc(r.names)}
<code>${deepLink(env, r.token)}</code>`).join("\n\n") : "همه‌ی فایل‌ها به مود وصل‌اند.");
  }
  return null;
}
async function onGroupMessage(env, msg) {
  const o = msg.forward_origin;
  if (!msg.is_automatic_forward || o?.type !== "channel") return;
  if (String(o.chat.username || "").toLowerCase() !== channelName(env).toLowerCase()) return;
  await run(env, "INSERT OR REPLACE INTO reaction_posts(chat_id,message_id,post_id) VALUES(?,?,?)", String(msg.chat.id), msg.message_id, o.message_id);
}
async function onReaction(env, r) {
  if (!r.user || r.user.is_bot) return;
  let postId = null;
  if (String(r.chat.username || "").toLowerCase() === channelName(env).toLowerCase()) postId = r.message_id;
  else postId = (await one(env, "SELECT post_id FROM reaction_posts WHERE chat_id=? AND message_id=?", String(r.chat.id), r.message_id))?.post_id;
  if (!postId) return;
  const heart = (r.new_reaction || []).some((x) => x.type === "emoji" && /^❤️?$/u.test(x.emoji));
  await run(
    env,
    `INSERT INTO user_reactions(user_id,post_id,active,updated_at) VALUES(?,?,?,?)
    ON CONFLICT(user_id,post_id) DO UPDATE SET active=excluded.active, updated_at=excluded.updated_at WHERE excluded.updated_at>=user_reactions.updated_at`,
    String(r.user.id),
    postId,
    heart ? 1 : 0,
    r.date
  );
}
async function onReactionCount(env, r) {
  if (String(r.chat?.username || "").toLowerCase() !== channelName(env).toLowerCase()) return;
  const list = Array.isArray(r.reactions) ? r.reactions : [];
  const total = list.reduce((n, x) => n + (Number(x.total_count) || 0), 0);
  const hearts = list.filter((x) => x.type?.type === "emoji" && /^❤️?$/u.test(x.type.emoji)).reduce((n, x) => n + (Number(x.total_count) || 0), 0);
  await run(
    env,
    `INSERT INTO reaction_counts(post_id,hearts,total,updated_at) VALUES(?,?,?,?)
    ON CONFLICT(post_id) DO UPDATE SET hearts=excluded.hearts, total=excluded.total, updated_at=excluded.updated_at WHERE excluded.updated_at>=reaction_counts.updated_at`,
    r.message_id,
    hearts,
    total,
    r.date || 0
  );
}
async function onGroupComment(env, msg, edited) {
  if (msg.is_automatic_forward || !msg.from || msg.from.is_bot || typeof msg.text !== "string") return;
  const chat = String(msg.chat.id);
  if (edited) {
    const l = await one(env, "SELECT comment_id FROM comment_links WHERE chat_id=? AND message_id=?", chat, msg.message_id);
    if (l?.comment_id) await run(env, "UPDATE mod_comments SET body=? WHERE id=? AND user_id=?", msg.text.trim().slice(0, 300), l.comment_id, String(msg.from.id));
    return;
  }
  let rp = null;
  for (const root of [msg.message_thread_id, msg.reply_to_message?.message_id]) {
    if (root && !rp) rp = await one(env, "SELECT post_id FROM reaction_posts WHERE chat_id=? AND message_id=?", chat, root);
  }
  const mod = rp && await modByPost(env, rp.post_id);
  if (!mod || !mod.active) return;
  const text = msg.text.trim().slice(0, 300);
  if (!text || text.startsWith("/")) return;
  const uid = String(msg.from.id);
  const r = await run(env, "INSERT OR IGNORE INTO mod_comments(mod_id,user_id,first_name,body,created_at) VALUES(?,?,?,?,?)", mod.id, uid, String(msg.from.first_name || "").slice(0, 64), text, (/* @__PURE__ */ new Date()).toISOString());
  const id = r.changes ? r.last_row_id : null;
  if (id) await run(env, "INSERT OR IGNORE INTO comment_links(chat_id,message_id,mod_id,user_id,comment_id) VALUES(?,?,?,?,?)", chat, msg.message_id, mod.id, uid, id);
}

// src/api/auth.js
var enc = new TextEncoder();
async function hmac(key, data) {
  const k = await crypto.subtle.importKey("raw", typeof key === "string" ? enc.encode(key) : key, { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  return new Uint8Array(await crypto.subtle.sign("HMAC", k, enc.encode(data)));
}
var hex = (b) => [...b].map((x) => x.toString(16).padStart(2, "0")).join("");
function safeEqual(a, b) {
  const x = enc.encode(String(a)), y = enc.encode(String(b));
  let diff = x.length ^ y.length;
  for (let i = 0; i < x.length; i++) diff |= x[i] ^ (y[i % y.length] ?? 0);
  return diff === 0;
}
async function verifyInitData(initData, botToken, maxAge = 86400) {
  if (!initData || !botToken) return null;
  const params = new URLSearchParams(initData);
  const hash = params.get("hash");
  if (!hash) return null;
  params.delete("hash");
  const check = [...params].map(([k, v]) => `${k}=${v}`).sort().join("\n");
  const secret = await hmac("WebAppData", botToken);
  if (!safeEqual(hex(await hmac(secret, check)), hash)) return null;
  const age = Date.now() / 1e3 - Number(params.get("auth_date"));
  if (!(age < maxAge && age > -300)) return null;
  try {
    const u = JSON.parse(params.get("user"));
    return u?.id ? u : null;
  } catch {
    return null;
  }
}
async function signedFileUrl(env, base, fileId, ttl = 600) {
  const exp = Math.floor(Date.now() / 1e3) + ttl;
  const sig = hex(await hmac(env.WEBHOOK_SECRET, `${fileId}.${exp}`));
  return `${base}/dl/${fileId}?exp=${exp}&sig=${sig}`;
}
async function verifySigned(env, fileId, exp, sig) {
  if (!env.WEBHOOK_SECRET || Number(exp) < Date.now() / 1e3) return false;
  return safeEqual(hex(await hmac(env.WEBHOOK_SECRET, `${fileId}.${exp}`)), sig || "");
}

// src/bot/handlers.js
var NO_POST_MSG = {
  fa: "⚠️ فعلاً نشد نظرت را در گروه این مود بفرستم، پس ثبت نشد. کمی بعد دوباره امتحان کن.",
  en: "⚠️ Could not post your comment to this mod's discussion thread, so it was not saved. Please try again later.",
  ar: "⚠️ تعذّر إرسال تعليقك إلى نقاش هذا المود، لذلك لم يُحفظ. حاول لاحقاً."
};
var HEART_MSG = {
  fa: "❤️ لایک واقعی در تلگرام ثبت می‌شود: روی پست کانال برو و ری‌اکشن ❤️ بزن.",
  en: "❤️ Likes are real Telegram reactions: open the channel post and tap ❤️.",
  ar: "❤️ الإعجاب تفاعل حقيقي في تلغرام: افتح منشور القناة واضغط ❤️."
};
var AI_DAILY_LIMIT = 10;
var sleep = (ms) => new Promise((r) => setTimeout(r, ms));
async function loadUser(env, from) {
  const uid = String(from.id);
  const first = [from.first_name, from.last_name].filter(Boolean).join(" ").slice(0, 100);
  return one(
    env,
    `INSERT INTO users(user_id,first_name,username,created_at) VALUES(?,?,?,?)
    ON CONFLICT(user_id) DO UPDATE SET first_name=excluded.first_name, username=excluded.username RETURNING *`,
    uid,
    first,
    from.username || "",
    now()
  );
}
var saveMember = (env, user, ok) => {
  user.is_member = ok ? 1 : 0;
  return run(env, "UPDATE users SET is_member=?, member_checked_at=? WHERE user_id=?", user.is_member, sec(), user.user_id);
};
var saveUser = (env, u) => run(
  env,
  "UPDATE users SET language=?, state=?, pending=?, search_query=?, search_offset=? WHERE user_id=?",
  u.language,
  u.state,
  u.pending,
  u.search_query,
  u.search_offset,
  u.user_id
);
async function handlePrivate(env, update2) {
  const msg = update2.message, q = update2.callback_query;
  const from = msg ? msg.from : q.from;
  const chatId = msg ? msg.chat.id : q.message.chat.id;
  const data = q ? String(q.data || "") : "";
  const text = typeof msg?.text === "string" ? msg.text.trim() : "";
  const user = await loadUser(env, from);
  const admin2 = isAdmin(env, user.user_id);
  const lang = () => T[user.language] ? user.language : "fa";
  const t = () => T[lang()];
  const x = () => X[lang()];
  const btn = () => t().btn;
  const back = () => [cb(btn().back, "menu")];
  const reply = (body, rows = [back()]) => send(env, chatId, body, rows);
  let toast = "", alert = false;
  const menu = async (prefix = "") => {
    user.state = "";
    const url = await getSetting(env, "app_url");
    const b = btn();
    await reply((prefix ? prefix + "\n\n" : "") + t().menu, [
      url ? [{ text: x().app, web_app: { url } }] : null,
      [cb(b.support, "support"), cb(b.request, "request")],
      [cb(b.find, "search"), cb(b.random, "random")],
      [cb(b.popular, "popular")],
      [cb(b.savedList, "saved_list")],
      [cb(b.language, "change_lang")],
      admin2 ? [cb(b.admin, "admin_requests")] : null
    ]);
  };
  async function sendCard(mod, isSearch) {
    const liked = btn().like + ` (${mod.likes})`;
    const token = await tokenForMod(env, mod.id);
    const rows = [
      token ? [link(x().download, `https://t.me/${env.BOT_USERNAME}?start=dl_${token}`)] : null,
      mod.post_link ? [link(isSearch ? btn().correct : btn().openPost, mod.post_link)] : null,
      [cb(liked, "l:" + mod.id), cb(btn().save, "s:" + mod.id)],
      [cb(btn().comment, "c:" + mod.id)],
      [cb(isSearch ? btn().notIt : btn().another, isSearch ? "search_next" : "random")],
      back()
    ];
    const body = (isSearch ? t().searchHeader : t().randomHeader) + "\n\n" + esc([...mod.caption || mod.name].slice(0, 850).join(""));
    if (!mod.photo_file_id) return reply(body, rows);
    return tg(env, "sendPhoto", { chat_id: chatId, photo: mod.photo_file_id, caption: body, parse_mode: "HTML", reply_markup: { inline_keyboard: rows.filter(Boolean) } });
  }
  async function search(isNew) {
    const mods = await all(env, `SELECT m.*, COALESCE((SELECT hearts FROM reaction_counts rc WHERE rc.post_id=m.channel_post_id),0) likes FROM mods m WHERE active=1`);
    const mod = rankMods(mods, user.search_query)[user.search_offset];
    if (!mod) return reply(t().notFound, [[cb(btn().request, "request")], back()]);
    if (isNew) await recordSearch(env, user.search_query);
    return sendCard(mod, true);
  }
  async function searchPrompt() {
    user.state = "await_search";
    const top = await topSearches(env);
    let s = t().askSearch;
    if (top.length) s += `

<b>${t().topSearches}</b>
` + top.map((r, i) => `${i + 1}. ${esc(r.query_text)}  👉 /s${i + 1}`).join("\n");
    return reply(s);
  }
  const postLink = (p) => {
    const c = String(p.chat_id);
    return c.startsWith("-100") ? `https://t.me/c/${c.slice(4)}/${p.message_id}` : p.post_link;
  };
  async function limitReached() {
    user.state = "";
    user.pending = "";
    if ((await requestQuota(env, user.user_id)).extra) return reply(t().limit);
    const posts = await unlockPosts(env);
    if (posts.length < 3) return reply(t().limit + "\n\n" + x().noUnlock);
    const group = await getSetting(env, "group_username");
    const list = posts.map((p, i) => `${i + 1}. <a href="${esc(group ? `https://t.me/${group}/${p.message_id}` : postLink(p))}">${esc(p.name)}</a>`).join("\n");
    const invite = await getSetting(env, "group_invite");
    return reply(x().offer.replace("{posts}", () => list), [invite ? [link("💬 Group", invite)] : null, [cb(x().check, "unlock_req")], back()]);
  }
  async function submitRequest(description2) {
    const name = user.pending;
    if (!await addRequest(env, user, name, description2)) return limitReached();
    user.state = "";
    user.pending = "";
    const quota = await requestQuota(env, user.user_id);
    await reply(t().saved.replace("{mod}", () => esc(name)).replace("{count}", quota.used).replace("{max}", quota.max));
    if (env.ADMIN_ID) {
      await tryTg(env, "sendMessage", { chat_id: env.ADMIN_ID, text: `📥 درخواست مود جدید
👤 ${user.first_name}${user.username ? " (@" + user.username + ")" : ""}
ID: ${user.user_id}
🧩 ${name}${description2 ? "\n📝 " + description2 : ""}` });
    }
  }
  async function download(token) {
    if (!admin2 && !await rateLimit(env, "dl:" + user.user_id, 10, 600)) return reply(x().slow);
    const t0 = await one(env, "SELECT t.*, m.active mod_active FROM mod_download_tokens t LEFT JOIN mods m ON m.id=t.mod_id WHERE t.token=? AND t.active=1", token);
    if (!t0 || !admin2 && !t0.mod_active) return reply(x().dlBad);
    const files = t0.mod_id ? await filesForMod(env, t0.mod_id) : await all(env, "SELECT * FROM mod_files WHERE token=? AND status='active' ORDER BY position, id", token);
    if (!files.length) return reply(x().dlBad);
    try {
      for (const f of files.slice(0, 20)) {
        if (f.file_id) await tg(env, "sendDocument", { chat_id: chatId, document: f.file_id });
        else if (f.r2_key) {
          const url = await signedFileUrl(env, await getSetting(env, "app_url"), f.id);
          await reply(`📦 ${esc(f.file_name)}`, [[link(x().download, url)]]);
        }
      }
    } catch (e) {
      console.error(e.message);
      return reply(x().dlFail);
    }
    return reply(x().dlOk);
  }
  async function adminStats() {
    const s = await stats(env), L = STAT[lang()];
    let out = `<b>${L.title}</b>
` + ["users", "members", "today", "week", "mods", "likes", "saves", "requests"].map((k) => `${L[k]}: <b>${s[k]}</b>`).join("\n");
    if (s.best) out += `
${L.best}: ${esc(s.best.name)} (${s.best.likes})`;
    if (s.topSearches.length) out += `
${L.search}:
` + s.topSearches.slice(0, 5).map((r) => `• ${esc(r.query_text.slice(0, 40))} (${r.search_count})`).join("\n");
    out += `

<b>${t().adminTitle}</b>
`;
    const rows = await allRequests(env, 30);
    if (!rows.length) return reply(out + t().adminEmpty);
    out += `<b>${t().adminTop}</b>
` + s.topRequests.map((r) => `• ${esc(r.name.slice(0, 60))} (${r.n})`).join("\n") + "\n";
    let shown = 0;
    for (const r of rows) {
      const when = new Date(r.created_at).toLocaleString("en-CA", { timeZone: "Asia/Tehran", hour12: false });
      const entry = `
<b>#${shown + 1}</b> 👤 ${esc(r.first_name)}${r.username ? " (@" + esc(r.username) + ")" : ""} | ID: <code>${esc(r.user_id)}</code>
🧩 ${esc(r.mod_name)}
${r.description ? "📝 " + esc(r.description.slice(0, 200)) + "\n" : ""}🕒 ${esc(when)}
`;
      if (out.length + entry.length > 3900) break;
      out += entry;
      shown++;
    }
    if (shown < s.requests) out += `
… +${s.requests - shown} ${t().adminMore}`;
    return reply(out);
  }
  async function modFromData() {
    let m = data.match(/^[lscw]:(\d+)$/);
    if (m) return getMod(env, Number(m[1]));
    m = data.match(/^(?:like|save|cm|cmw)_(\d+)$/);
    const old = m && await modByPost(env, Number(m[1]));
    return old ? getMod(env, old.id) : null;
  }
  async function route() {
    if (!admin2 && !await rateLimit(env, "msg:" + user.user_id, 40, 60)) {
      toast = x().slow;
      return;
    }
    const start = text.match(/^\/start(?:@\w+)?(?:\s+(\S+))?$/);
    const dl = start?.[1]?.match(/^dl_([A-Za-z0-9_-]{16,61})$/)?.[1] || data.match(/^jd:([A-Za-z0-9_-]{16,61})$/)?.[1];
    if (start && !user.language) await welcomeOnce(env, chatId, user.user_id);
    const member = await checkMember(env, user.user_id);
    await saveMember(env, user, member);
    if (!member && !admin2) {
      if (data === "check_join" || data.startsWith("jd:")) {
        toast = NOT_JOINED;
        alert = true;
      }
      return reply(JOIN_TEXT, [
        [link("📢 عضویت در کانال | Join | اشترك", "https://t.me/" + channelName(env))],
        [cb("✅ عضو شدم | I joined | اشتركت", dl ? "jd:" + dl : "check_join")]
      ]);
    }
    if (admin2 && msg?.document) return onAdminDocument(env, msg, user.state === "add_file" ? user.pending : "");
    if (admin2 && data.startsWith("af:")) {
      user.state = "add_file";
      user.pending = data.slice(3);
      return reply("📎 فایل بعدیِ این بسته را به صورت Document بفرست.", [[cb("✔️ تمام", "afdone")]]);
    }
    if (admin2 && data === "afdone") {
      user.pending = "";
      return menu("✅");
    }
    if (admin2 && /^\/(link|unlink|files)\b/.test(text)) {
      user.state = "";
      return adminCommand(env, chatId, text);
    }
    if (admin2 && msg?.photo) {
      const o = msg.forward_origin;
      if (o?.type === "channel" && String(o.chat.username || "").toLowerCase() === channelName(env).toLowerCase()) {
        if (!msg.caption) return reply(t().importNoCaption);
        const r = await saveChannelPost(env, msg, o.message_id, o.chat.username, o.date);
        const note = { linked: "\n🔗 فایل وصل است.", none: "\n⚠️ بدون فایل.", invalid: "\n⚠️ توکن نامعتبر.", taken: "\n⚠️ لینک متعلق به مود دیگری است.", multiple: "\n⚠️ چند لینک متفاوت." }[r.linked];
        return reply((r.isNew ? t().importDone : t().importExists).replace("{name}", () => esc(r.mod.name)) + note);
      }
    }
    if (dl) {
      user.state = "";
      await download(dl);
      if (!user.language) return reply(LANG_TEXT, langRows());
      return;
    }
    if (data.startsWith("lang_") && T[data.slice(5)]) {
      user.language = data.slice(5);
      return menu();
    }
    if (!user.language || data === "change_lang") return reply(LANG_TEXT, langRows());
    if (data === "menu" || data === "check_join" || start || text === "/menu") return menu();
    if (data === "support") {
      user.state = "";
      const nums = Array.from({ length: 20 }, (_, i) => cb(String(i + 1), "faq_" + (i + 1)));
      return reply(
        t().faqIntro + "\n\n" + FAQ[lang()].map((qa, i) => `<b>${i + 1}.</b> ${qa[0]}`).join("\n"),
        [nums.slice(0, 5), nums.slice(5, 10), nums.slice(10, 15), nums.slice(15), [cb(btn().askAi, "ask_ai")], back()]
      );
    }
    if (data.startsWith("faq_")) {
      const qa = FAQ[lang()][Number(data.slice(4)) - 1];
      return qa ? reply(`❓ <b>${qa[0]}</b>

💡 ${qa[1]}`) : menu();
    }
    if (data === "ask_ai") {
      user.state = "await_support";
      return reply(t().askAi);
    }
    if (data === "request") {
      const quota = await requestQuota(env, user.user_id);
      if (quota.used >= quota.max) return limitReached();
      user.state = "await_mod_name";
      return reply(t().askModName);
    }
    if (data === "skip_desc") return user.state === "await_desc" && user.pending ? submitRequest("") : menu();
    const topCmd = text.match(/^\/s([1-5])$/);
    if (topCmd) {
      const row = (await topSearches(env))[topCmd[1] - 1];
      if (!row) return searchPrompt();
      user.search_query = row.query_text;
      user.search_offset = 0;
      user.state = "";
      return search(true);
    }
    if (data === "search") return searchPrompt();
    if (data === "search_next") {
      if (!user.search_query) return searchPrompt();
      user.state = "";
      user.search_offset++;
      return search(false);
    }
    if (data === "random") {
      user.state = "";
      await tryTg(env, "sendDice", { chat_id: chatId, emoji: "🎲" });
      await sleep(Number(env.DICE_DELAY_MS ?? 3500));
      const mod = await randomMod(env);
      return mod ? sendCard(mod, false) : reply(t().noMods);
    }
    if (data === "popular") {
      user.state = "";
      const top = await popularMods(env);
      return reply(t().popularTitle + "\n\n" + (top.length ? top.map((m, i) => `${i + 1}. ${m.post_link ? `<a href="${esc(m.post_link)}">${esc(m.name)}</a>` : esc(m.name)}  👍 ${m.likes}`).join("\n") : t().popularEmpty));
    }
    if (data === "saved_list") {
      user.state = "";
      const list = await savedMods(env, user.user_id);
      if (!list.length) return reply(t().savedEmpty);
      const shown = list.slice(0, 20);
      return reply(
        t().savedTitle + "\n\n" + shown.map((m, i) => `${i + 1}. ${m.post_link ? `<a href="${esc(m.post_link)}">${esc(m.name)}</a>` : esc(m.name)}`).join("\n"),
        [...shown.map((m, i) => [cb(`${i + 1}. ${m.name.slice(0, 40)}`, "o:" + m.id)]), back()]
      );
    }
    if (data.startsWith("o:")) {
      const m = await getMod(env, Number(data.slice(2)));
      return m ? sendCard(m, false) : reply(x().gone);
    }
    if (/^(l|s|like|save)[:_]/.test(data)) {
      const mod = await modFromData();
      if (!mod) {
        toast = x().gone;
        return;
      }
      if (data[0] === "l") {
        if (!mod.post_link) {
          toast = x().gone;
          return;
        }
        return reply(HEART_MSG[user.language] || HEART_MSG.fa, [[link(btn().openPost, mod.post_link)], back()]);
      }
      const added = await setSave(env, mod.id, user.user_id);
      toast = added ? t().savedMod : x().already;
      return;
    }
    if (/^(c:|cm_|w:|cmw_)/.test(data)) {
      user.state = "";
      const mod = await modFromData();
      if (!mod) return reply(x().gone);
      if (data.startsWith("w:") || data.startsWith("cmw_")) {
        user.state = "await_comment";
        user.pending = String(mod.id);
        return reply(t().askComment);
      }
      const list = await comments(env, mod.id);
      let out = t().commentsTitle + "\n\n";
      if (!list.length) out += t().commentsEmpty;
      for (const c of list) {
        const line = `👤 <b>${esc(c.first_name.slice(0, 30))}</b>: ${esc(c.body)}

`;
        if (out.length + line.length > 3800) break;
        out += line;
      }
      const mine = await one(env, "SELECT 1 x FROM mod_comments WHERE mod_id=? AND user_id=?", mod.id, user.user_id);
      return reply(out, [[mine ? cb(btn().commentDone, "c:" + mod.id) : cb(btn().commentWrite, "w:" + mod.id)], back()]);
    }
    if (data === "unlock_req") {
      user.state = "";
      const r = await tryUnlock(env, user.user_id);
      if (r.status === "unlocked") {
        toast = t().unlockedToast;
        return reply(t().unlocked);
      }
      if (r.status === "already") return reply(t().unlockedAlready);
      if (r.status === "not_needed") return reply(t().unlockNotNeeded);
      return reply(r.status === "missing" ? x().missing.replace("{done}", r.done) : x().noUnlock, [[cb(x().check, "unlock_req")], back()]);
    }
    if (data === "admin_requests") {
      user.state = "";
      return admin2 ? adminStats() : reply(t().adminOnly);
    }
    if (text && !text.startsWith("/")) {
      if (user.state === "await_support") {
        const key = "ai:" + user.user_id;
        if (!admin2 && !await rateLimit(env, key, AI_DAILY_LIMIT, 86400)) {
          user.state = "";
          return reply(t().aiLimit);
        }
        await tryTg(env, "sendChatAction", { chat_id: chatId, action: "typing" });
        try {
          return await reply("🤖 " + esc(await askSupport(env, user.user_id, lang(), text)));
        } catch (e) {
          console.error("AI", e.message);
          await run(env, "UPDATE rate_limits SET count=count-1 WHERE key=? AND bucket=?", key, Math.floor(sec() / 86400) * 86400);
          return reply(x().aiOff, [[cb(btn().support, "support")], back()]);
        }
      }
      if (user.state === "await_comment") {
        const id = Number(user.pending);
        user.state = "";
        user.pending = "";
        if (!await rateLimit(env, "cm:" + user.user_id, 5, 600)) return reply(x().slow);
        const mod = await getMod(env, id);
        if (!mod) return reply(x().gone);
        const r = await submitComment(env, mod, user, text);
        if (r === "no_thread" || r === "post_failed") return reply(NO_POST_MSG[user.language] || NO_POST_MSG.fa);
        return reply(r === "saved" ? t().commentSaved : t().commentExists);
      }
      if (user.state === "await_mod_name") {
        const quota = await requestQuota(env, user.user_id);
        if (quota.used >= quota.max) return limitReached();
        user.pending = text.slice(0, 200);
        user.state = "await_desc";
        return reply(t().askDesc, [[cb(btn().skipDesc, "skip_desc"), cb(btn().cancel, "menu")]]);
      }
      if (user.state === "await_desc") return submitRequest(text.slice(0, 1e3));
      if (user.state === "await_search") {
        user.search_query = text.slice(0, 200);
        user.search_offset = 0;
        user.state = "";
        return search(true);
      }
    }
    return menu(t().unknown);
  }
  function langRows() {
    return [[cb("🇮🇷 فارسی", "lang_fa"), cb("🇬🇧 English", "lang_en"), cb("🇸🇦 العربية", "lang_ar")]];
  }
  try {
    await route();
    await saveUser(env, user);
  } finally {
    if (q) await tryTg(env, "answerCallbackQuery", { callback_query_id: q.id, text: toast.slice(0, 190), show_alert: alert });
  }
}

// src/worker/webhook.js
async function processUpdate(env, u) {
  if (u.channel_post) return onChannelPost(env, u.channel_post, false);
  if (u.edited_channel_post) return onChannelPost(env, u.edited_channel_post, true);
  if (u.message_reaction) return onReaction(env, u.message_reaction);
  if (u.message_reaction_count) return onReactionCount(env, u.message_reaction_count);
  if (u.edited_message) return u.edited_message.chat.type === "private" ? void 0 : onGroupComment(env, u.edited_message, true);
  if (u.message) {
    if (u.message.chat.type === "private") return handlePrivate(env, u);
    await onGroupMessage(env, u.message);
    return onGroupComment(env, u.message, false);
  }
  if (u.callback_query?.message?.chat.type === "private") return handlePrivate(env, u);
}
var redact = (env, s) => String(s).split(env.BOT_TOKEN || "\0").join("***").slice(0, 500);
async function webhook(request, env) {
  if (!env.WEBHOOK_SECRET || !safeEqual(request.headers.get("x-telegram-bot-api-secret-token") || "", env.WEBHOOK_SECRET)) {
    return new Response("forbidden", { status: 403 });
  }
  const update2 = await request.json().catch(() => null);
  if (!Number.isInteger(update2?.update_id)) return new Response("bad request", { status: 400 });
  const id = update2.update_id;
  const claimed = await run(env, `INSERT INTO processed_updates(update_id,status,payload,created_at) VALUES(?1,'processing',?2,?3)
    ON CONFLICT(update_id) DO UPDATE SET created_at=?3 WHERE status='processing' AND created_at<?3-90`, id, JSON.stringify(update2), sec());
  if (!claimed.changes) {
    const row = await one(env, "SELECT status FROM processed_updates WHERE update_id=?", id);
    return new Response("duplicate", { status: row?.status === "processing" ? 503 : 200 });
  }
  try {
    await processUpdate(env, update2);
    await run(env, "UPDATE processed_updates SET status='done', payload=NULL WHERE update_id=?", id);
  } catch (e) {
    const msg = redact(env, e.stack || e.message);
    console.error("update", id, msg);
    await run(env, "UPDATE processed_updates SET status='failed', error=? WHERE update_id=?", msg, id).catch(() => {
    });
  }
  return new Response("ok");
}
async function maintenance(env) {
  await run(env, "DELETE FROM processed_updates WHERE status='done' AND created_at<?", sec() - 3 * 86400);
  await run(env, "DELETE FROM rate_limits WHERE bucket<?", sec() - 2 * 86400);
  await run(env, "DELETE FROM admin_upload_sessions WHERE created_at<?", sec() - 86400);
}

// src/api/util.js
var json = (data, status = 200) => new Response(JSON.stringify(data), { status, headers: { "content-type": "application/json; charset=utf-8", "cache-control": "no-store" } });
var fail = (status, error) => json({ error }, status);

// src/worker/setup.js
var ALLOWED_UPDATES = ["message", "callback_query", "channel_post", "edited_channel_post", "message_reaction", "message_reaction_count", "edited_message"];
async function setup(request, env, url) {
  if (!env.SETUP_KEY || env.SETUP_KEY.length < 12 || !safeEqual(request.headers.get("x-setup-key") || "", env.SETUP_KEY)) return fail(403, "forbidden");
  const { action } = await request.json().catch(() => ({}));
  const report = [];
  const step = async (label, fn) => {
    try {
      const note = await fn();
      report.push(`✅ ${label}${typeof note === "string" ? note : ""}`);
    } catch (e) {
      report.push(`❌ ${label}: ${e.message}`);
    }
  };
  const missing = [["TELEGRAM_BOT_TOKEN", "BOT_TOKEN"], ["ADMIN_ID"], ["WEBHOOK_SECRET"]].filter((ks) => !ks.some((k) => env[k])).map((ks) => ks[0]);
  if (missing.length) return json({ report: ["❌ این Secretها تنظیم نشده‌اند: " + missing.join(", ")] });
  let me;
  await step("توکن ربات", async () => {
    me = await tg(env, "getMe");
    if (me.username.toLowerCase() !== String(env.BOT_USERNAME).toLowerCase()) throw new Error(`توکن مال @${me.username} است ولی BOT_USERNAME چیز دیگری است`);
    return ` @${me.username}`;
  });
  if (!me) return json({ report });
  const isAdminIn = async (chatId) => {
    const r = await tg(env, "getChatMember", { chat_id: chatId, user_id: me.id });
    if (r.status !== "administrator") throw new Error("ربات ادمین نیست");
  };
  if (action === "enable") {
    await step("ثبت آدرس Mini App", () => setSetting(env, "app_url", url.origin));
    await step("فعال‌سازی Webhook", async () => {
      await tg(env, "setWebhook", { url: url.origin + "/webhook", secret_token: env.WEBHOOK_SECRET, allowed_updates: ALLOWED_UPDATES, max_connections: 10 });
    });
    await step("دکمه‌ی منو", async () => {
      await tg(env, "setChatMenuButton", { menu_button: { type: "web_app", text: "Open Pixel Realm", web_app: { url: url.origin } } });
    });
    await step("دستورها", async () => {
      await tg(env, "setMyCommands", { commands: [{ command: "start", description: "Start" }, { command: "menu", description: "Menu" }] });
    });
  }
  if (action === "disable") await step("حذف Webhook (برای برگشت به n8n)", async () => {
    await tg(env, "deleteWebhook");
  });
  await step("ربات ادمین کانال است", () => isAdminIn("@" + channelName(env)));
  await step("گروه گفتگوی کانال (برای تأیید ری‌اکشن)", async () => {
    const ch = await tg(env, "getChat", { chat_id: "@" + channelName(env) });
    if (!ch.linked_chat_id) throw new Error("کانال گروه گفتگو ندارد؛ درخواست سوم فقط با تأیید دستی مدیر باز می‌شود");
    await isAdminIn(ch.linked_chat_id);
    const g = await tg(env, "getChat", { chat_id: ch.linked_chat_id });
    await setSetting(env, "group_username", g.username || "");
    await setSetting(env, "group_invite", g.invite_link || (g.username ? "https://t.me/" + g.username : ""));
  });
  await step("وضعیت Webhook", async () => {
    const w = await tg(env, "getWebhookInfo");
    return `: ${w.url || "خاموش"} | در صف: ${w.pending_update_count}${w.last_error_message ? " | آخرین خطا: " + w.last_error_message : ""}`;
  });
  return json({ report });
}

// src/api/user.js
var publicMod = (m) => ({
  id: m.id,
  name: m.name,
  category: m.category,
  version: m.version,
  free: m.is_free === 1 ? true : m.is_free === 0 ? false : null,
  likes: m.likes,
  hearts: m.hearts ?? null,
  image: m.photo_file_id ? `/img/${m.id}?v=${encodeURIComponent(m.updated_at)}` : "",
  published: m.published_at
});
async function userApi(request, env, url, tgUser, admin2) {
  const path = url.pathname.slice(4), method = request.method;
  const user = await loadUser(env, tgUser);
  const body = method === "POST" ? await request.json().catch(() => ({})) : {};
  let member = admin2 || user.is_member === 1 && sec() - user.member_checked_at < 300;
  if (!member || path === "/me" && url.searchParams.has("fresh")) {
    const ok = await checkMember(env, user.user_id);
    await saveMember(env, user, ok);
    member = ok || admin2;
  }
  if (path === "/lang" && method === "POST") {
    if (!["fa", "en", "ar"].includes(body.lang)) return fail(400, "lang");
    await run(env, "UPDATE users SET language=? WHERE user_id=?", body.lang, user.user_id);
    return json({ ok: true });
  }
  if (path === "/me") {
    const base = {
      member,
      admin: admin2,
      lang: user.language || { fa: "fa", ar: "ar" }[tgUser.language_code] || (tgUser.language_code ? "en" : "fa"),
      name: user.first_name,
      channel: "https://t.me/" + String(env.CHANNEL_USERNAME).replace(/^@/, ""),
      bot: env.BOT_USERNAME
    };
    if (!member) return json(base);
    const categories = await all(env, "SELECT slug,name_fa,name_en,name_ar FROM categories WHERE active=1 ORDER BY sort,id");
    const versions = (await all(env, "SELECT DISTINCT version FROM mods WHERE active=1 AND version<>'' ORDER BY version DESC LIMIT 50")).map((r) => r.version);
    const count = (await one(env, "SELECT COUNT(*) n FROM mods WHERE active=1")).n;
    return json({ ...base, categories, versions, count, quota: await requestQuota(env, user.user_id) });
  }
  if (!member) return fail(403, "not_member");
  if (path === "/mods") {
    const p = url.searchParams, q = (p.get("q") || "").slice(0, 200);
    const offset = Math.max(0, Number(p.get("offset")) || 0);
    const r = await listMods(env, { q, category: p.get("category") || "", version: p.get("version") || "", free: p.get("free") === "1", sort: p.get("sort") || "new", offset, limit: Math.min(30, Number(p.get("limit")) || 20) });
    if (q && !offset && p.get("record") === "1") await recordSearch(env, q);
    return json({ total: r.total, items: r.items.map(publicMod) });
  }
  if (path === "/saved") return json({ items: (await savedMods(env, user.user_id)).map(publicMod) });
  const m = path.match(/^\/mods\/(\d+)(?:\/(like|save|comment))?$/);
  if (m) {
    const mod = await getMod(env, Number(m[1]));
    if (!mod) return fail(404, "not_found");
    if (m[2] && method === "POST") {
      if (m[2] === "comment") {
        if (!await rateLimit(env, "cm:" + user.user_id, 5, 600)) return fail(429, "slow");
        return json({ result: await submitComment(env, mod, user, body.body) });
      }
      if (m[2] === "like") return json({ likes: mod.likes, on: false, postLink: mod.post_link || "" });
      await setSave(env, mod.id, user.user_id, body.on !== false);
      return json({ likes: mod.likes, on: body.on !== false });
    }
    const flags = await one(env, "SELECT 0 liked, EXISTS(SELECT 1 FROM mod_saves WHERE mod_id=?1 AND user_id=?2) saved", mod.id, user.user_id);
    const token = await tokenForMod(env, mod.id);
    const similar = mod.category_id ? (await listMods(env, { category: mod.category, limit: 7 })).items.filter((x) => x.id !== mod.id).slice(0, 6) : [];
    const list = await comments(env, mod.id);
    return json({
      ...publicMod(mod),
      description: mod.description || mod.caption,
      author: mod.author,
      youtube: mod.youtube,
      instagram: mod.instagram,
      postLink: mod.post_link,
      download: token ? deepLink(env, token) : "",
      liked: !!flags.liked,
      saved: !!flags.saved,
      commented: list.some((c) => c.user_id === user.user_id) || !!await one(env, "SELECT 1 x FROM mod_comments WHERE mod_id=? AND user_id=?", mod.id, user.user_id),
      comments: list.map((c) => ({ name: c.first_name, body: c.body, date: c.created_at })),
      similar: similar.map(publicMod)
    });
  }
  if (path === "/requests") {
    if (method === "POST") {
      if (!await rateLimit(env, "rq:" + user.user_id, 5, 600)) return fail(429, "slow");
      const name = String(body.name || "").trim().slice(0, 200), desc = String(body.description || "").trim().slice(0, 1e3);
      if (!name) return fail(400, "name");
      if (!await addRequest(env, user, name, desc)) return fail(409, "limit");
      if (env.ADMIN_ID) await tryTg(env, "sendMessage", { chat_id: env.ADMIN_ID, text: `📥 درخواست مود جدید (Mini App)
👤 ${user.first_name}${user.username ? " (@" + user.username + ")" : ""}
ID: ${user.user_id}
🧩 ${name}${desc ? "\n📝 " + desc : ""}` });
    }
    const items = await all(env, "SELECT mod_name,description,status,created_at FROM mod_requests WHERE user_id=? ORDER BY created_at DESC", user.user_id);
    return json({ items, quota: await requestQuota(env, user.user_id) });
  }
  if (path === "/unlock") {
    if (method === "POST") return json(await tryUnlock(env, user.user_id));
    const group = await getSetting(env, "group_username");
    return json({ posts: (await unlockPosts(env)).map((p) => ({
      name: p.name,
      url: group ? `https://t.me/${group}/${p.message_id}` : p.chat_id.startsWith("-100") ? `https://t.me/c/${p.chat_id.slice(4)}/${p.message_id}` : p.post_link
    })) });
  }
  return fail(404, "not_found");
}

// src/database/migrate.js
var UNLOCK_MARK = -9999999999;
var NOTIFY_BASE = 2e10;
var TABLES = ["mods", "users", "requests", "search_stats", "likes"];
var iso = (v) => {
  const d = new Date(v || Date.now());
  return isNaN(d) ? (/* @__PURE__ */ new Date()).toISOString() : d.toISOString();
};
var ensureUser = (uid, at) => ["INSERT OR IGNORE INTO users(user_id,created_at) VALUES(?,?)", [uid, iso(at)]];
var bad = (m) => ({ error: m, ops: [] });
function mapRow(table, r) {
  const uid = String(r.user_id ?? "").trim();
  if (table === "mods") {
    const post = Number(r.post_id);
    if (!Number.isInteger(post) || post <= 0) return bad("post_id نامعتبر");
    const p = parsePost({ caption: r.caption || "" }, post);
    const ch = String(r.channel_username || "");
    return { kind: "mods", ops: [[
      `INSERT OR IGNORE INTO mods(channel_post_id,channel_username,name,caption,description,version,is_free,author,photo_file_id,post_link,youtube,instagram,published_at,updated_at)
      VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?,?)`,
      [
        post,
        ch,
        p.name,
        p.caption,
        p.description,
        p.version,
        p.is_free,
        p.author,
        r.photo_file_id || "",
        r.post_link || `https://t.me/${ch}/${post}`,
        p.youtube,
        p.instagram,
        iso(r.posted_at || r.createdAt),
        iso()
      ]
    ]] };
  }
  if (table === "search_stats") {
    if (!r.query_key) return bad("query_key خالی");
    return { kind: "search_stats", ops: [[
      `INSERT INTO search_stats(query_key,query_text,search_count,last_searched_at) VALUES(?,?,?,?)
      ON CONFLICT(query_key) DO UPDATE SET search_count=excluded.search_count WHERE excluded.search_count>search_stats.search_count`,
      [String(r.query_key), String(r.query_text || r.query_key), Number(r.search_count) || 0, iso(r.last_searched_at)]
    ]] };
  }
  if (!/^\d+$/.test(uid)) return bad("user_id نامعتبر");
  if (table === "users") {
    return { kind: "users", ops: [[
      `INSERT OR IGNORE INTO users(user_id,first_name,username,language,search_query,created_at) VALUES(?,?,?,?,?,?)`,
      [uid, r.first_name || "", r.username || "", ["fa", "en", "ar"].includes(r.language) ? r.language : "", r.search_query || "", iso(r.createdAt)]
    ]] };
  }
  if (table === "requests") {
    const name = String(r.mod_name || "").trim();
    if (!name) return bad("mod_name خالی");
    if (name.startsWith("__cm__")) {
      const post = Number(name.slice(6));
      if (!post || !r.description) return bad("کامنت ناقص");
      return { kind: "comments", needsMod: post, ops: [[`INSERT OR IGNORE INTO mod_comments(mod_id,user_id,first_name,body,created_at)
        SELECT id,?,?,?,? FROM mods WHERE channel_post_id=?`, [uid, r.first_name || "", String(r.description).slice(0, 300), iso(r.requested_at || r.createdAt), post]]] };
    }
    const legacy = Number(r.id);
    if (!Number.isInteger(legacy) || legacy <= 0) return bad("ستون id برای جلوگیری از تکرار لازم است");
    return { kind: "requests", ops: [ensureUser(uid, r.createdAt), [
      `INSERT OR IGNORE INTO mod_requests(legacy_id,user_id,first_name,username,mod_name,description,created_at) VALUES(?,?,?,?,?,?,?)`,
      [legacy, uid, r.first_name || "", r.username || "", name, r.description || "", iso(r.requested_at || r.createdAt)]
    ]] };
  }
  if (table === "likes") {
    const p = Number(r.post_id), at = iso(r.liked_at || r.createdAt);
    if (p === UNLOCK_MARK) return { kind: "unlocks", ops: [ensureUser(uid, at), ["UPDATE users SET extra_request=1 WHERE user_id=?", [uid]]] };
    if (p <= -NOTIFY_BASE) {
      const legacy = -p - NOTIFY_BASE;
      return { kind: "notifications", needsRequest: legacy, ops: [[`INSERT OR IGNORE INTO mod_notifications(request_id,user_id,status)
        SELECT id,user_id,'sent' FROM mod_requests WHERE legacy_id=?`, [legacy]]] };
    }
    if (!Number.isInteger(p) || p === 0 || p < -2147483648) return bad("post_id ناشناخته: " + r.post_id);
    const table2 = p > 0 ? "mod_likes" : "mod_saves";
    return { kind: p > 0 ? "likes" : "saves", needsMod: Math.abs(p), ops: [[`INSERT OR IGNORE INTO ${table2}(mod_id,user_id,created_at) SELECT id,?,? FROM mods WHERE channel_post_id=?`, [uid, at, Math.abs(p)]]] };
  }
  return bad("جدول ناشناخته");
}
async function importRows(env, table, rows) {
  const out = { inserted: {}, skipped: 0, errors: [] };
  for (let i = 0; i < rows.length; i++) {
    const m = mapRow(table, rows[i]);
    const fail2 = (e) => out.errors.push({ row: i, error: e });
    if (m.error) {
      fail2(m.error);
      continue;
    }
    try {
      if (m.needsMod && !await env.DB.prepare("SELECT 1 x FROM mods WHERE channel_post_id=?").bind(m.needsMod).first()) {
        fail2(`مود پست ${m.needsMod} در جدول مودها نیست`);
        continue;
      }
      if (m.needsRequest && !await env.DB.prepare("SELECT 1 x FROM mod_requests WHERE legacy_id=?").bind(m.needsRequest).first()) {
        fail2(`درخواست ${m.needsRequest} پیدا نشد`);
        continue;
      }
      const res = await env.DB.batch(m.ops.map(([sql, args]) => env.DB.prepare(sql).bind(...args)));
      if (res.at(-1).meta.changes) out.inserted[m.kind] = (out.inserted[m.kind] || 0) + 1;
      else out.skipped++;
    } catch (e) {
      fail2(e.message);
    }
  }
  return out;
}

// src/api/admin.js
var BACKUP = ["categories", "users", "mods", "mod_download_tokens", "mod_files", "mod_likes", "mod_saves", "mod_comments", "mod_requests", "mod_notifications", "search_stats", "user_reactions", "reaction_posts"];
var COUNTS = ["mods", "users", "mod_requests", "mod_comments", "mod_likes", "mod_saves", "mod_notifications", "search_stats"];
var counts = async (env) => one(env, "SELECT " + COUNTS.map((t) => `(SELECT COUNT(*) FROM ${t}) ${t}`).join(",") + ", (SELECT COUNT(*) FROM users WHERE extra_request=1) unlocks");
var MOD_FIELDS = { name: 120, description: 1e3, version: 30, author: 60, post_link: 300, youtube: 300, instagram: 300 };
function modValues(b) {
  const v = {};
  for (const [k, max] of Object.entries(MOD_FIELDS)) if (k in b) v[k] = String(b[k] ?? "").trim().slice(0, max);
  for (const k of ["post_link", "youtube", "instagram"]) if (v[k] && !/^https:\/\//i.test(v[k])) v[k] = "";
  if ("category_id" in b) v.category_id = Number(b.category_id) || null;
  if ("is_free" in b) v.is_free = b.is_free === "" || b.is_free === null ? null : Number(b.is_free) ? 1 : 0;
  if ("active" in b) v.active = Number(b.active) ? 1 : 0;
  return v;
}
var update = (env, table, id, v) => {
  const keys = Object.keys(v);
  return run(env, `UPDATE ${table} SET ${keys.map((k) => k + "=?").join(",")} WHERE id=?`, ...keys.map((k) => v[k]), id);
};
async function adminApi(request, env, url) {
  const path = url.pathname.slice("/api/admin".length), method = request.method;
  const isForm = (request.headers.get("content-type") || "").includes("multipart/form-data");
  const form = isForm ? await request.formData() : null;
  const body = method === "POST" && !isForm ? await request.json().catch(() => ({})) : form ? Object.fromEntries(form) : {};
  const adminId = String(env.ADMIN_ID);
  let m;
  if (path === "/stats") {
    return json({
      ...await stats(env),
      searches: await topSearches(env, 50),
      failedUpdates: await all(env, "SELECT update_id,error,created_at FROM processed_updates WHERE status='failed' ORDER BY created_at DESC LIMIT 20"),
      notifications: await all(env, "SELECT status, COUNT(*) n FROM mod_notifications GROUP BY status")
    });
  }
  if (path === "/mods" && method === "GET") {
    const q = norm(url.searchParams.get("q"));
    let rows = await all(env, `SELECT m.*, (SELECT COUNT(*) FROM mod_files f JOIN mod_download_tokens t ON t.token=f.token WHERE t.mod_id=m.id AND f.status='active') files FROM mods m ORDER BY m.published_at DESC`);
    if (q) rows = rows.filter((r) => norm(r.name + " " + r.caption).includes(q));
    if (url.searchParams.get("legacy") === "1") rows = rows.filter((r) => !r.files);
    return json({ total: rows.length, items: rows.slice(0, 100) });
  }
  if (path === "/mods" && method === "POST") {
    const v = modValues(body);
    if (!v.name) return fail(400, "نام لازم است");
    let photo = "";
    const file = form?.get("photo");
    if (file && typeof file !== "string" && file.size) {
      if (file.size > 10 * 1048576) return fail(400, "حجم عکس بیش از ۱۰ مگابایت است");
      const fd = new FormData();
      fd.set("chat_id", adminId);
      fd.set("photo", file, "photo.jpg");
      fd.set("caption", "🖼 " + v.name);
      photo = (await tg(env, "sendPhoto", fd)).photo.at(-1).file_id;
    }
    const r = await run(env, "INSERT INTO mods(name,caption,photo_file_id,published_at,updated_at) VALUES(?,?,?,?,?)", v.name, v.description || v.name, photo, now(), now());
    await update(env, "mods", r.last_row_id, v);
    return json({ id: r.last_row_id });
  }
  if ((m = path.match(/^\/mods\/(\d+)$/)) && method === "POST") {
    const v = modValues(body);
    if ("name" in v && !v.name) return fail(400, "نام لازم است");
    await update(env, "mods", Number(m[1]), { ...v, updated_at: now() });
    return json({ ok: true });
  }
  if (path === "/files" && method === "GET") {
    const rows = await all(env, `SELECT f.*, t.mod_id, m.name mod_name, m.post_link, m.channel_post_id FROM mod_files f
      JOIN mod_download_tokens t ON t.token=f.token LEFT JOIN mods m ON m.id=t.mod_id ORDER BY f.received_at DESC LIMIT 300`);
    return json({
      items: rows.map((r) => ({ ...r, file_id: r.file_id ? "telegram" : "", link: deepLink(env, r.token) })),
      r2: !!env.BUCKET,
      limits: "فایلی که به ربات فرستاده شده با file_id و بدون محدودیت حجم دوباره ارسال می‌شود (سقف آپلود خود تلگرام: ۲ گیگابایت؛ پریمیوم ۴). R2 فقط برای فایلی است که در تلگرام نیست."
    });
  }
  if (path === "/files/link" && method === "POST") {
    const token = String(body.token || "");
    const modId = Number(body.mod_id) || null;
    if (modId && !await one(env, "SELECT 1 x FROM mods WHERE id=?", modId)) return fail(404, "مود پیدا نشد");
    const r = await run(env, "UPDATE mod_download_tokens SET mod_id=? WHERE token=?", modId, token);
    return r.changes ? json({ ok: true }) : fail(404, "توکن پیدا نشد");
  }
  if (path === "/files/r2" && method === "POST") {
    const name = String(body.name || "").trim().slice(0, 200), key = String(body.r2_key || "").trim().slice(0, 500);
    if (!name || !key) return fail(400, "نام و کلید R2 لازم است");
    if (!env.BUCKET) return fail(400, "R2 تنظیم نشده است");
    if (!await env.BUCKET.head(key)) return fail(404, "این کلید در R2 نیست");
    const modId = Number(body.mod_id);
    if (!await one(env, "SELECT 1 x FROM mods WHERE id=?", modId)) return fail(404, "مود پیدا نشد");
    let token = (await one(env, "SELECT token FROM mod_download_tokens WHERE mod_id=? AND active=1", modId))?.token;
    if (!token) {
      token = newToken();
      await run(env, "INSERT INTO mod_download_tokens(token,mod_id,admin_id,created_at) VALUES(?,?,?,?)", token, modId, adminId, now());
    }
    await run(env, "INSERT INTO mod_files(token,file_name,received_at,admin_id,r2_key,position) VALUES(?1,?2,?3,?4,?5,(SELECT COUNT(*) FROM mod_files WHERE token=?1))", token, name, now(), adminId, key);
    return json({ ok: true });
  }
  if ((m = path.match(/^\/files\/(\d+)$/)) && method === "POST") {
    const v = {};
    if (["active", "disabled"].includes(body.status)) v.status = body.status;
    if ("position" in body) v.position = Number(body.position) || 0;
    if (!Object.keys(v).length) return fail(400, "چیزی برای تغییر نیست");
    await update(env, "mod_files", Number(m[1]), v);
    return json({ ok: true });
  }
  if (path === "/categories" && method === "GET") return json({ items: await all(env, "SELECT * FROM categories ORDER BY sort,id") });
  if ((m = path.match(/^\/categories(?:\/(\d+))?$/)) && method === "POST") {
    const v = {};
    for (const k of ["slug", "name_fa", "name_en", "name_ar"]) if (k in body) v[k] = String(body[k]).trim().slice(0, 60);
    if (v.slug) v.slug = v.slug.toLowerCase().replace(/[^a-z0-9-]/g, "");
    if ("sort" in body) v.sort = Number(body.sort) || 0;
    if ("active" in body) v.active = Number(body.active) ? 1 : 0;
    if (m[1]) await update(env, "categories", Number(m[1]), v);
    else {
      if (!v.slug || !v.name_fa || !v.name_en || !v.name_ar) return fail(400, "همه‌ی نام‌ها و شناسه‌ی انگلیسی لازم است");
      await run(env, "INSERT INTO categories(slug,name_fa,name_en,name_ar,sort) VALUES(?,?,?,?,?)", v.slug, v.name_fa, v.name_en, v.name_ar, v.sort || 0);
    }
    return json({ ok: true });
  }
  if (path === "/requests" && method === "GET") return json({ items: await allRequests(env, 300) });
  if ((m = path.match(/^\/requests\/(\d+)$/)) && method === "POST") {
    if (!["open", "done", "rejected"].includes(body.status)) return fail(400, "status");
    await run(env, "UPDATE mod_requests SET status=? WHERE id=?", body.status, Number(m[1]));
    return json({ ok: true });
  }
  if ((m = path.match(/^\/users\/(\d+)\/grant$/)) && method === "POST") {
    await run(env, "UPDATE users SET extra_request=1 WHERE user_id=?", m[1]);
    return json({ ok: true });
  }
  if (path === "/comments" && method === "GET") return json({ items: await all(env, "SELECT c.*, m.name mod_name FROM mod_comments c LEFT JOIN mods m ON m.id=c.mod_id ORDER BY c.created_at DESC LIMIT 200") });
  if ((m = path.match(/^\/comments\/(\d+)$/)) && method === "POST") {
    await run(env, "UPDATE mod_comments SET hidden=? WHERE id=?", body.hidden ? 1 : 0, Number(m[1]));
    return json({ ok: true });
  }
  if ((m = path.match(/^\/updates\/(\d+)\/retry$/)) && method === "POST") {
    const row = await one(env, "SELECT payload FROM processed_updates WHERE update_id=? AND status='failed'", Number(m[1]));
    if (!row?.payload) return fail(404, "پیدا نشد");
    try {
      await processUpdate(env, JSON.parse(row.payload));
    } catch (e) {
      return fail(500, redact(env, e.message));
    }
    await run(env, "UPDATE processed_updates SET status='done', payload=NULL, error=NULL WHERE update_id=?", Number(m[1]));
    return json({ ok: true });
  }
  if (path === "/counts") return json(await counts(env));
  if (path === "/import" && method === "POST") {
    if (!TABLES.includes(body.table) || !Array.isArray(body.rows) || body.rows.length > 12) return fail(400, "حداکثر ۱۲ ردیف در هر بار");
    return json(await importRows(env, body.table, body.rows));
  }
  if (path === "/backup" && method === "POST") {
    const data = {};
    for (const t of BACKUP) data[t] = await all(env, `SELECT * FROM ${t}`);
    const fd = new FormData();
    fd.set("chat_id", adminId);
    fd.set("document", new Blob([JSON.stringify(data)], { type: "application/json" }), `pixel-realm-backup-${now().slice(0, 10)}.json`);
    await tg(env, "sendDocument", fd);
    return json({ ok: true });
  }
  return fail(404, "not_found");
}

// src/database/extra-sql.js
var EXTRA_SQL = [
  "CREATE TABLE IF NOT EXISTS reaction_counts (post_id INTEGER PRIMARY KEY, hearts INTEGER NOT NULL DEFAULT 0, total INTEGER NOT NULL DEFAULT 0, updated_at INTEGER NOT NULL)",
  "CREATE TABLE IF NOT EXISTS comment_links (chat_id TEXT NOT NULL, message_id INTEGER NOT NULL, mod_id INTEGER NOT NULL, user_id TEXT NOT NULL, comment_id INTEGER, PRIMARY KEY (chat_id, message_id))",
  "CREATE INDEX IF NOT EXISTS idx_comment_links_mod ON comment_links(mod_id)"
];

// src/database/extra.js
var done = false;
async function ensureExtra(env) {
  if (done || !env.DB) return;
  const ready = await env.DB.prepare("SELECT 1 x FROM sqlite_master WHERE type='table' AND name='settings'").first();
  if (!ready) return;
  await env.DB.batch(EXTRA_SQL.map((s) => env.DB.prepare(s)));
  done = true;
}

// src/worker/index.js
async function image(env, ctx, request, id) {
  const cache = globalThis.caches?.default;
  const hit = await cache?.match(request);
  if (hit) return hit;
  const mod = await one(env, "SELECT photo_file_id FROM mods WHERE id=? AND active=1 AND photo_file_id<>''", id);
  if (!mod) return new Response("not found", { status: 404 });
  const file = await tg(env, "getFile", { file_id: mod.photo_file_id });
  const res = await fetch(`https://api.telegram.org/file/bot${env.BOT_TOKEN}/${file.file_path}`);
  if (!res.ok) return new Response("unavailable", { status: 502 });
  const out = new Response(res.body, { headers: { "content-type": "image/jpeg", "cache-control": "public, max-age=604800" } });
  if (cache) ctx.waitUntil(cache.put(request, out.clone()));
  return out;
}
async function r2Download(env, url, id) {
  if (!env.BUCKET || !await verifySigned(env, id, url.searchParams.get("exp"), url.searchParams.get("sig"))) return new Response("forbidden", { status: 403 });
  const f = await one(env, "SELECT file_name, r2_key FROM mod_files WHERE id=? AND status='active' AND r2_key<>''", id);
  const obj = f && await env.BUCKET.get(f.r2_key);
  if (!obj) return new Response("not found", { status: 404 });
  return new Response(obj.body, { headers: {
    "content-type": "application/octet-stream",
    "content-length": String(obj.size),
    "content-disposition": `attachment; filename*=UTF-8''${encodeURIComponent(f.file_name)}`
  } });
}
var withToken = (env) => env.BOT_TOKEN || !env.TELEGRAM_BOT_TOKEN ? env : { ...env, BOT_TOKEN: env.TELEGRAM_BOT_TOKEN };
var worker_default = {
  async fetch(request, env0, ctx) {
    const env = withToken(env0);
    const url = new URL(request.url), p = url.pathname;
    try {
      await ensureExtra(env).catch((e) => console.warn("extra", e.message));
      if (p === "/webhook" && request.method === "POST") return await webhook(request, env);
      if (p === "/_setup/run" && request.method === "POST") return await setup(request, env, url);
      let m;
      if (m = p.match(/^\/img\/(\d+)$/)) return await image(env, ctx, request, Number(m[1]));
      if (m = p.match(/^\/dl\/(\d+)$/)) return await r2Download(env, url, Number(m[1]));
      if (p.startsWith("/api/")) {
        const auth = request.headers.get("authorization") || "";
        const user = await verifyInitData(auth.startsWith("tma ") ? auth.slice(4) : "", env.BOT_TOKEN);
        if (!user) return fail(401, "unauthorized");
        const admin2 = isAdmin(env, user.id);
        if (p.startsWith("/api/admin/")) return admin2 ? await adminApi(request, env, url) : fail(403, "forbidden");
        if (!admin2 && !await rateLimit(env, "api:" + user.id, 120, 60)) return fail(429, "slow");
        return await userApi(request, env, url, user, admin2);
      }
      return env.ASSETS.fetch(request);
    } catch (e) {
      console.error(p, redact(env, e.stack || e.message));
      return json({ error: "server_error" }, 500);
    }
  },
  async scheduled(_event, env0, ctx) {
    const env = withToken(env0);
    ctx.waitUntil((async () => {
      await ensureExtra(env).catch(() => {
      });
      await deliverNotifications(env, 12);
      await maintenance(env);
    })());
  }
};

// .build/entry.js
var FILES = { "/index.html": '<!doctype html>\n<html lang="fa" dir="rtl">\n<head>\n<meta charset="utf-8">\n<meta name="viewport" content="width=device-width,initial-scale=1,maximum-scale=1,viewport-fit=cover">\n<title>PIXEL REALM</title>\n<link rel="icon" href="/favicon.svg">\n<link rel="stylesheet" href="/style.css">\n<script src="https://telegram.org/js/telegram-web-app.js"><\/script>\n</head>\n<body>\n<header><img src="/favicon.svg" alt=""><b>PIXEL <i>REALM</i></b><select id="lang" aria-label="language"><option value="fa">فارسی</option><option value="en">English</option><option value="ar">العربية</option></select></header>\n<main id="view"></main>\n<nav id="nav"></nav>\n<div id="toast" role="status"></div>\n<script type="module" src="/app.js"><\/script>\n</body>\n</html>\n', "/setup.html": '<!doctype html>\n<html lang="fa" dir="rtl">\n<head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>PIXEL REALM Setup</title><link rel="stylesheet" href="/style.css"></head>\n<body><main>\n<h1>راه‌اندازی PIXEL REALM</h1>\n<form id="f">\n<label>SETUP_KEY<input id="key" type="password" autocomplete="off" required></label>\n<button type="button" data-a="status">بررسی وضعیت</button>\n<button type="button" data-a="enable" class="primary">فعال‌سازی Webhook و Mini App</button>\n<button type="button" data-a="disable">خاموش کردن Webhook</button>\n</form>\n<div class="box" id="out">—</div>\n</main><script type="module" src="/setup.js"><\/script></body></html>\n', "/setup.js": "const out = document.getElementById('out');\nfor (const b of document.querySelectorAll('button[data-a]')) b.addEventListener('click', async () => {\n  const action = b.dataset.a;\n  if (action !== 'status' && !window.confirm(action === 'enable' ? 'Webhook این ربات به این Worker منتقل شود؟ (n8n دیگر پیام نمی‌گیرد)' : 'Webhook خاموش شود؟')) return;\n  out.textContent = '…';\n  try {\n    const r = await fetch('/_setup/run', { method: 'POST', headers: { 'x-setup-key': document.getElementById('key').value, 'content-type': 'application/json' }, body: JSON.stringify({ action }) });\n    const j = await r.json();\n    out.textContent = r.ok ? j.report.join('\\n') : r.status === 403 ? 'کلید اشتباه است (یا کوتاه‌تر از ۱۲ کاراکتر)' : 'خطا ' + r.status;\n  } catch (e) { out.textContent = e.message; }\n});\n", "/style.css": ':root{--bg:#07090f;--card:#101624;--line:#1e2a44;--text:#e8eefc;--mute:#8d9ab8;--blue:#2f8bff;--neon:#33e1ff}\n:root.light{--bg:#eef2fa;--card:#fff;--line:#d3dcee;--text:#0c1222;--mute:#5a6785}\n*{box-sizing:border-box;margin:0;padding:0}\nbody{background:var(--bg);color:var(--text);font:14px/1.7 system-ui,-apple-system,"Segoe UI",Tahoma,sans-serif;padding-bottom:76px}\nheader{display:flex;align-items:center;gap:8px;padding:12px;border-bottom:1px solid var(--line)}\nheader img{width:30px;height:30px}header b{font:800 17px ui-monospace,monospace;letter-spacing:2px;direction:ltr}header i{font-style:normal;color:var(--neon);text-shadow:0 0 12px #33e1ff80}\nheader select{margin-inline-start:auto;width:auto}\nmain{padding:12px;animation:in .18s}@keyframes in{from{opacity:0;transform:translateY(6px)}}\nh2{font-size:15px;margin:18px 0 8px;border-inline-start:3px solid var(--neon);padding-inline-start:8px}\nh1{font-size:19px;margin:10px 0}\ninput,select,textarea,button{font:inherit;color:var(--text);background:var(--card);border:1px solid var(--line);border-radius:6px;padding:8px 10px;width:100%}\ntextarea{min-height:80px;resize:vertical}input:focus,textarea:focus,select:focus{outline:2px solid var(--blue)}\nbutton{cursor:pointer;width:auto;transition:transform .1s,border-color .2s}button:active{transform:scale(.96)}button:disabled{opacity:.5}\n.primary{background:linear-gradient(135deg,#1857b8,var(--blue));color:#fff;border-color:var(--neon);box-shadow:0 0 14px #2f8bff55;font-weight:700}\n.on{border-color:var(--neon);color:var(--neon)}.wide{width:100%}\n.row{display:flex;gap:8px;flex-wrap:wrap;align-items:center;margin:8px 0}.row>select{flex:1;min-width:100px;width:auto}\n.chips{display:flex;gap:6px;overflow-x:auto;padding:6px 0}.chips button{white-space:nowrap;flex:none}\n.grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(145px,1fr));gap:10px}\n.rail{display:flex;gap:10px;overflow-x:auto;padding-bottom:6px}.rail .card{width:160px;flex:none}\n.card{background:var(--card);border:1px solid var(--line);border-radius:10px;overflow:hidden;display:flex;flex-direction:column}\n.card .body{padding:8px;display:flex;flex-direction:column;gap:5px;flex:1}.card .body button{margin-top:auto;width:100%}\n.card b{display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden;line-height:1.5}\n.pic{aspect-ratio:16/10;background:#0b1020 url(/favicon.svg) center/40px no-repeat;width:100%;object-fit:cover;display:block}\n.hero{width:100%;border-radius:10px;border:1px solid var(--line)}\n.meta{display:flex;gap:4px;flex-wrap:wrap;font-size:11px;color:var(--mute)}\n.tag{border:1px solid var(--line);border-radius:4px;padding:0 6px}.free{color:#041018;background:var(--neon);border-color:var(--neon);font-weight:700}\n.box{background:var(--card);border:1px solid var(--line);border-radius:10px;padding:10px;margin:8px 0;white-space:pre-wrap;overflow-wrap:anywhere}\n.mute{color:var(--mute)}.center{text-align:center;padding:40px 12px}\nform{display:flex;flex-direction:column;gap:8px}label{font-size:12px;color:var(--mute);display:flex;flex-direction:column;gap:3px}\nnav{position:fixed;bottom:0;inset-inline:0;display:flex;background:var(--card);border-top:1px solid var(--line);padding-bottom:env(safe-area-inset-bottom)}\nnav button{flex:1;border:0;background:none;border-radius:0;font-size:12px;padding:10px 2px;color:var(--mute)}nav button.on{color:var(--neon)}\n#toast{position:fixed;bottom:84px;left:50%;translate:-50% 0;background:var(--blue);color:#fff;padding:7px 16px;border-radius:20px;opacity:0;pointer-events:none;transition:opacity .2s;max-width:90%;text-align:center}\n#toast.show{opacity:1}\n@media(prefers-reduced-motion:reduce){*{animation:none!important;transition:none!important}}\n', "/app.js": "import { tg, h, api, toast, openUrl } from './ui.js';\nimport { dict } from './i18n.js';\n\nconst view = document.getElementById('view'), nav = document.getElementById('nav'), langSel = document.getElementById('lang');\nlet me, L = dict.fa, stack = [{ name: 'home' }], seq = 0;\nconst filters = { q: '', category: '', version: '', free: false, sort: 'new' };\n\nconst catName = (slug) => me.categories?.find((c) => c.slug === slug)?.['name_' + me.lang] || '';\nconst date = (s) => new Date(s).toLocaleDateString({ fa: 'fa-IR', en: 'en-GB', ar: 'ar' }[me.lang]);\nconst go = (name, arg) => { stack.push({ name, arg }); render(); };\nconst tab = (name) => { stack = [{ name }]; render(); };\nconst back = () => { if (stack.length > 1) { stack.pop(); render(); } };\nconst fail = (e) => toast(e.status === 429 ? L.slow : e.message === 'limit' ? L.limit : L.error);\n/** دکمه‌ای که تا پایان کار غیرفعال می‌ماند */\nconst action = (label, fn, cls = '') => h('button', { class: cls, type: 'button', onclick: async (e) => {\n  const b = e.currentTarget; b.disabled = true;\n  try { await fn(b); } catch (err) { fail(err); } finally { b.disabled = false; }\n} }, label);\n\nconst badges = (m) => h('div', { class: 'meta' },\n  m.free === true && h('span', { class: 'tag free' }, 'FREE'), m.free === false && h('span', { class: 'tag' }, L.paid),\n  m.version && h('span', { class: 'tag', dir: 'ltr' }, m.version), m.category && h('span', { class: 'tag' }, catName(m.category)),\n  m.likes > 0 && h('span', { class: 'tag' }, '❤️ ' + m.likes));\nconst image = (m, cls) => (m.image ? h('img', { class: cls, src: m.image, alt: m.name, loading: 'lazy' }) : h('div', { class: 'pic' }));\nconst card = (m) => h('article', { class: 'card' }, image(m, 'pic'),\n  h('div', { class: 'body' }, h('b', {}, m.name), badges(m), h('button', { onclick: () => go('mod', m.id) }, L.details)));\nconst empty = () => h('p', { class: 'mute center' }, L.empty);\nconst query = (o) => new URLSearchParams(Object.entries(o).filter(([, v]) => v !== '' && v !== false).map(([k, v]) => [k, v === true ? '1' : v])).toString();\n\nasync function results(box, offset = 0) {\n  const my = ++seq;\n  const r = await api('/mods?' + query({ ...filters, offset, record: filters.q.length > 1 }));\n  if (my !== seq) return;\n  if (!offset) box.replaceChildren(h('div', { class: 'grid' }), h('div', { class: 'row' }));\n  const [grid, more] = box.children;\n  grid.append(...r.items.map(card));\n  const shown = offset + r.items.length;\n  more.replaceChildren(...(shown < r.total ? [action(L.more, () => results(box, shown), 'wide')] : r.total ? [] : [empty()]));\n}\n\nasync function rails(box) {\n  const sections = [['latest', 'new'], ['popular', 'likes'], ['random', 'random']];\n  const data = await Promise.all(sections.map(([, sort]) => api(`/mods?sort=${sort}&limit=10`)));\n  box.replaceChildren(...sections.flatMap(([key, sort], i) => {\n    const items = sort === 'likes' ? data[i].items.filter((m) => m.likes > 0) : data[i].items;\n    return [h('h2', {}, L[key]), items.length ? h('div', { class: 'rail' }, items.map(card)) : empty()];\n  }));\n}\n\nconst pages = {\n  async home() {\n    const box = h('div', {}), chips = h('div', { class: 'chips' });\n    let all = filters.sort !== 'new', t;\n    const filtering = () => all || filters.q || filters.category || filters.version || filters.free;\n    const refresh = () => (filtering() ? results(box) : (seq++, rails(box))).catch(fail);\n    const drawChips = () => chips.replaceChildren(...[{ slug: '' }, ...me.categories].map((c) => h('button', {\n      class: filters.category === c.slug ? 'on' : '', onclick: () => { filters.category = c.slug; all = !c.slug; drawChips(); refresh(); },\n    }, c.slug ? c['name_' + me.lang] : L.all)));\n    drawChips();\n    const freeBtn = h('button', { class: filters.free ? 'on' : '', onclick: () => { filters.free = !filters.free; freeBtn.className = filters.free ? 'on' : ''; refresh(); } }, '🆓 ' + L.free);\n    const version = h('select', { 'aria-label': L.version, onchange: (e) => { filters.version = e.target.value; refresh(); } },\n      h('option', { value: '' }, L.version), me.versions.map((v) => h('option', { value: v, selected: v === filters.version }, v)));\n    const sort = h('select', { 'aria-label': L.sort, onchange: (e) => { filters.sort = e.target.value; all = true; refresh(); } },\n      [['new', L.latest], ['likes', L.likes]].map(([v, n]) => h('option', { value: v, selected: v === filters.sort }, n)));\n    view.replaceChildren(\n      h('input', { type: 'search', placeholder: L.search, value: filters.q, oninput: (e) => { clearTimeout(t); t = setTimeout(() => { filters.q = e.target.value.trim(); refresh(); }, 600); } }),\n      h('p', { class: 'mute' }, `🧩 ${me.count} ${L.count}`),\n      h('h2', {}, L.categories), chips, h('div', { class: 'row' }, version, sort, freeBtn), box);\n    await (filtering() ? results(box) : rails(box));\n  },\n\n  async saved() {\n    const r = await api('/saved');\n    view.replaceChildren(h('h2', {}, L.saved), r.items.length ? h('div', { class: 'grid' }, r.items.map(card)) : empty());\n  },\n\n  async mod(id) {\n    const m = await api('/mods/' + id);\n    const toggle = (kind, key, icon) => action('', async (b) => {\n      const r = await api(`/mods/${id}/${kind}`, { on: !m[key] });\n      m[key] = r.on; m.likes = r.likes; paint(b);\n    });\n    const save = toggle('save', 'saved');\n    const paint = () => {\n      save.textContent = `⭐ ${L.save}`; save.className = m.saved ? 'on' : '';\n    };\n    paint();\n    const input = h('textarea', { maxlength: 300, placeholder: L.writeComment });\n    const info = (label, value) => value && h('div', {}, h('span', { class: 'mute' }, label + ': '), value);\n    view.replaceChildren(\n      h('button', { onclick: back }, '↩ ' + L.back),\n      h('h1', {}, m.name), m.image ? image(m, 'hero') : '', badges(m),\n      h('div', { class: 'row' },\n        m.download ? h('button', { class: 'primary wide', onclick: () => openUrl(m.download) }, L.download)\n          : m.postLink ? h('button', { class: 'primary wide', onclick: () => openUrl(m.postLink) }, L.viaPost) : '',\n        m.postLink ? h('button', { onclick: () => openUrl(m.postLink) }, `❤️ ${L.like} (${m.likes})`) : '', save,\n        m.youtube ? h('button', { onclick: () => openUrl(m.youtube) }, '▶ YouTube') : '',\n        m.instagram ? h('button', { onclick: () => openUrl(m.instagram) }, '📷 Instagram') : ''),\n      h('div', { class: 'box' }, m.description),\n      h('div', { class: 'box' }, info(L.author, m.author), info(L.date, date(m.published))),\n      h('h2', {}, L.comments),\n      m.commented ? h('p', { class: 'mute' }, L.commented) : h('form', {}, input, action(L.send, async () => {\n        if (!input.value.trim()) return;\n        const r = await api(`/mods/${id}/comment`, { body: input.value });\n        if (r.result === 'saved') { toast(L.done); await render(); return; }\n        if (r.result === 'exists') { toast(L.commented); await render(); return; }\n        toast(L.noThread);\n      }), h('small', { class: 'mute' }, L.commentedOnce)),\n      ...(m.comments.length ? m.comments.map((c) => h('div', { class: 'box' }, h('b', {}, c.name), '\\n' + c.body)) : [h('p', { class: 'mute' }, L.noComments)]),\n      m.similar.length ? h('h2', {}, L.similar) : '', h('div', { class: 'rail' }, m.similar.map(card)));\n    scrollTo(0, 0);\n  },\n\n  async me() {\n    const r = await api('/requests');\n    const name = h('input', { maxlength: 200, placeholder: L.modName, required: true });\n    const desc = h('textarea', { maxlength: 1000, placeholder: L.desc });\n    const full = r.quota.used >= r.quota.max;\n    const unlockBox = h('div', {});\n    if (full && !r.quota.extra) {\n      const u = await api('/unlock');\n      unlockBox.append(h('h2', {}, L.unlock), h('p', {}, L.unlockHint),\n        ...u.posts.map((p, i) => h('button', { class: 'wide', onclick: () => openUrl(p.url) }, `${i + 1}. ${p.name}`)),\n        action(L.check, async () => {\n          const x = await api('/unlock', {});\n          if (x.status === 'unlocked') { toast(L.done); await render(); } else toast(`❤️ ${x.done || 0}/3`);\n        }, 'primary wide'));\n    }\n    view.replaceChildren(\n      h('h1', {}, '👤 ' + me.name),\n      h('h2', {}, `${L.request} (${r.quota.used}/${r.quota.max})`),\n      full ? h('p', { class: 'mute' }, L.limit) : h('form', {}, name, desc, action(L.send, async () => {\n        if (!name.value.trim()) return name.focus();\n        await api('/requests', { name: name.value, description: desc.value }); toast(L.done); await render();\n      }, 'primary')),\n      unlockBox, h('h2', {}, L.myRequests),\n      ...(r.items.length ? r.items.map((x) => h('div', { class: 'box' }, h('b', {}, x.mod_name), x.description ? '\\n' + x.description : '', h('div', { class: 'meta' }, h('span', { class: 'tag' }, L['st_' + x.status]), date(x.created_at)))) : [empty()]));\n  },\n\n  async admin() { await (await import('./admin/admin.js')).render(view, me, () => render()); },\n};\n\nasync function render() {\n  const { name, arg } = stack.at(-1);\n  stack.length > 1 ? tg?.BackButton?.show() : tg?.BackButton?.hide();\n  nav.replaceChildren(...[['home', '🏠', L.home], ['saved', '⭐', L.saved], ['me', '👤', L.me], me.admin && ['admin', '🛠', L.admin]].filter(Boolean)\n    .map(([n, icon, label]) => h('button', { class: stack[0].name === n ? 'on' : '', onclick: () => tab(n) }, icon, h('div', {}, label))));\n  seq++;\n  try { await pages[name](arg); } catch (e) { fail(e); view.replaceChildren(h('p', { class: 'center' }, L.error), action('↻', render, 'wide')); }\n}\n\nfunction applyLang(l) {\n  me.lang = l; L = dict[l]; langSel.value = l;\n  document.documentElement.lang = l; document.documentElement.dir = l === 'en' ? 'ltr' : 'rtl';\n}\n\nfunction gate() {\n  nav.replaceChildren();\n  view.replaceChildren(h('div', { class: 'center' }, h('p', {}, '🔒 ' + L.joinText),\n    h('div', { class: 'row' }, h('button', { class: 'primary wide', onclick: () => openUrl(me.channel) }, L.join),\n      action(L.recheck, () => boot(true), 'wide'))));\n}\n\nasync function boot(fresh) {\n  me = await api('/me' + (fresh ? '?fresh=1' : ''));\n  applyLang(me.lang);\n  me.member ? await render() : gate();\n}\n\ntg?.ready(); tg?.expand();\ntg?.BackButton?.onClick(back);\nconst theme = () => document.documentElement.classList.toggle('light', tg?.colorScheme === 'light');\ntheme(); tg?.onEvent?.('themeChanged', theme);\nlangSel.addEventListener('change', async () => {\n  applyLang(langSel.value);\n  try { await api('/lang', { lang: me.lang }); } catch (e) { fail(e); }\n  me.member ? render() : gate();\n});\nboot().catch((e) => view.replaceChildren(h('p', { class: 'center' }, e.status === 401 ? `${dict.fa.openInTg}\\n${dict.en.openInTg}` : dict.fa.error)));\n", "/ui.js": "export const tg = window.Telegram?.WebApp;\n/** ساخت DOM؛ متن‌ها همیشه textNode هستند، پس تزریق HTML ممکن نیست */\nexport function h(tag, props = {}, ...kids) {\n  const el = document.createElement(tag);\n  for (const [k, v] of Object.entries(props || {})) {\n    if (k.startsWith('on')) el.addEventListener(k.slice(2), v);\n    else if (v === true) el.setAttribute(k, '');\n    else if (v !== false && v != null) el.setAttribute(k, v);\n  }\n  el.append(...kids.flat().filter((x) => x !== null && x !== undefined && x !== false).map((x) => (x instanceof Node ? x : String(x))));\n  return el;\n}\nexport async function api(path, body) {\n  const form = body instanceof FormData;\n  const res = await fetch('/api' + path, {\n    method: body ? 'POST' : 'GET',\n    headers: { authorization: 'tma ' + (tg?.initData || ''), ...(body && !form ? { 'content-type': 'application/json' } : {}) },\n    body: body ? (form ? body : JSON.stringify(body)) : undefined,\n  });\n  const data = await res.json().catch(() => ({}));\n  if (!res.ok) throw Object.assign(new Error(data.error || res.status), { status: res.status });\n  return data;\n}\nlet timer;\nexport function toast(msg) {\n  const el = document.getElementById('toast');\n  el.textContent = msg; el.classList.add('show');\n  clearTimeout(timer); timer = setTimeout(() => el.classList.remove('show'), 2500);\n}\nexport const confirmBox = (msg) => new Promise((ok) => (tg?.showConfirm && tg.isVersionAtLeast('6.2') ? tg.showConfirm(msg, ok) : ok(window.confirm(msg))));\nexport function openUrl(url) {\n  if (!/^https:\\/\\//i.test(url || '')) return;\n  if (url.startsWith('https://t.me/') && tg?.initData) tg.openTelegramLink(url);\n  else if (tg?.initData) tg.openLink(url);\n  else window.open(url, '_blank', 'noopener');\n}\nexport async function copy(text) {\n  try { await navigator.clipboard.writeText(text); toast('کپی شد ✅'); } catch { window.prompt('Copy:', text); }\n}\n", "/i18n.js": "const keys = 'home saved me admin search latest popular random categories all version sort likes free count details download viaPost like save comments writeComment send commented similar author date request modName desc myRequests unlock unlockHint check join joinText recheck openBot empty more error limit slow done paid noComments st_open st_done st_rejected back openInTg commentedOnce noThread'.split(' ');\nconst rows = {\n  fa: 'خانه|ذخیره‌ها|حساب من|مدیریت|جستجوی مود…|جدیدترین مودها|محبوب‌ترین مودها|مودهای تصادفی|دسته‌بندی‌ها|همه|نسخه بازی|مرتب‌سازی|بیشترین لایک|رایگان|مود ثبت‌شده|مشاهده جزئیات|📥 دانلود از ربات|📥 دانلود (پست کانال)|پسندیدم|ذخیره|نظرات|نظرت درباره‌ی این مود…|ارسال|نظرت ثبت شده است|مودهای مشابه|سازنده|تاریخ انتشار|درخواست مود|نام مود|توضیح (اختیاری)|درخواست‌های من|باز کردن درخواست سوم|روی هر سه پست زیر در گروه گفتگو ❤️ بزن و بعد بررسی کن.|بررسی ری‌اکشن‌ها|عضویت در کانال|برای استفاده باید عضو کانال Pixel Realm باشی.|عضو شدم|باز کردن ربات|چیزی پیدا نشد.|بیشتر|خطا رخ داد. دوباره تلاش کن.|به سقف درخواست رسیده‌ای.|کمی صبر کن.|انجام شد ✅|غیررایگان|هنوز نظری نیست.|در انتظار|انجام شد|رد شد|بازگشت|این صفحه را از داخل ربات تلگرام باز کن.|هر کاربر برای هر مود یک نظر.|⚠️ الان نشد نظر به گروه این مود برسد، پس ثبت نشد. کمی بعد دوباره امتحان کن.',\n  en: 'Home|Saved|Me|Admin|Search mods…|Latest mods|Most popular|Random mods|Categories|All|Game version|Sort|Most liked|Free|mods available|Details|📥 Download via bot|📥 Download (channel post)|Like|Save|Comments|Your thoughts on this mod…|Send|You already commented|Similar mods|Creator|Published|Request a mod|Mod name|Description (optional)|My requests|Unlock 3rd request|Add ❤️ to all three posts in the discussion group, then check.|Check reactions|Join channel|Join the Pixel Realm channel to continue.|I joined|Open the bot|Nothing found.|More|Something went wrong. Try again.|Request limit reached.|Please slow down.|Done ✅|Paid|No comments yet.|Pending|Done|Rejected|Back|Open this page from the Telegram bot.|One comment per user per mod.|⚠️ Could not post to the discussion thread of this mod, so it was not saved. Try again later.',\n  ar: 'الرئيسية|المحفوظات|حسابي|الإدارة|ابحث عن مود…|أحدث المودات|الأكثر شعبية|مودات عشوائية|التصنيفات|الكل|إصدار اللعبة|الترتيب|الأكثر إعجاباً|مجاني|مود متاح|التفاصيل|📥 تحميل عبر البوت|📥 تحميل (منشور القناة)|أعجبني|حفظ|التعليقات|رأيك في هذا المود…|إرسال|لقد علّقت مسبقاً|مودات مشابهة|المطور|تاريخ النشر|طلب مود|اسم المود|وصف (اختياري)|طلباتي|فتح الطلب الثالث|ضع ❤️ على المنشورات الثلاثة في مجموعة النقاش ثم تحقق.|تحقق من التفاعلات|انضم للقناة|يجب الاشتراك في قناة Pixel Realm للمتابعة.|اشتركت|افتح البوت|لا توجد نتائج.|المزيد|حدث خطأ. حاول مجدداً.|بلغت حد الطلبات.|تمهّل قليلاً.|تم ✅|مدفوع|لا توجد تعليقات.|قيد الانتظار|تم|مرفوض|رجوع|افتح هذه الصفحة من بوت تيليجرام.|تعليق واحد لكل مستخدم لكل مود.|⚠️ تعذّر الإرسال إلى نقاش هذا المود، لذلك لم يُحفظ. حاول لاحقاً.',\n};\nexport const dict = Object.fromEntries(Object.entries(rows).map(([l, s]) => [l, Object.fromEntries(s.split('|').map((v, i) => [keys[i], v]))]));\n", "/favicon.svg": '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 8 8" shape-rendering="crispEdges"><path fill="#0a0f1a" d="M0 0h8v8H0z"/><path fill="#2f8bff" d="M4 1l3 1.5-3 1.5-3-1.5z"/><path fill="#1857b8" d="M1 2.5L4 4v3L1 5.5z"/><path fill="#33e1ff" d="M7 2.5L4 4v3l3-1.5z"/></svg>\n', "/admin/admin.js": "import { h, api, toast, confirmBox, openUrl, copy } from '../ui.js';\nimport { parseData } from './csv.js';\n\nlet current = 'stats', root, body;\nconst TABS = { stats: 'آمار', mods: 'مودها', files: 'فایل‌ها', categories: 'دسته‌ها', requests: 'درخواست‌ها', comments: 'نظرات', data: 'انتقال داده' };\n\nconst btn = (label, fn, { confirm, cls = '' } = {}) => h('button', { type: 'button', class: cls, onclick: async (e) => {\n  const b = e.currentTarget;\n  if (confirm && !(await confirmBox(confirm))) return;\n  b.disabled = true;\n  try { await fn(); } catch (err) { toast('خطا: ' + err.message); } finally { b.disabled = false; }\n} }, label);\nconst box = (...kids) => h('div', { class: 'box' }, ...kids);\nconst row = (...kids) => h('div', { class: 'row' }, ...kids);\nconst list = (items, fn) => (items.length ? items.map(fn) : [h('p', { class: 'mute' }, 'موردی نیست.')]);\nconst field = (label, el) => h('label', {}, label, el);\nconst input = (value = '', props = {}) => h('input', { value: value ?? '', ...props });\nconst select = (value, options) => h('select', {}, options.map(([v, n]) => h('option', { value: v, selected: String(v) === String(value ?? '') }, n)));\nconst done = async () => { toast('انجام شد ✅'); await show(); };\n\nfunction modForm(mod, cats) {\n  const f = {\n    name: input(mod?.name, { maxlength: 120 }), description: h('textarea', { maxlength: 1000 }, mod?.description || ''),\n    category_id: select(mod?.category_id, [['', '—'], ...cats.map((c) => [c.id, c.name_fa])]), version: input(mod?.version),\n    is_free: select(mod?.is_free, [['', 'نامشخص'], [1, 'رایگان'], [0, 'غیررایگان']]), author: input(mod?.author),\n    post_link: input(mod?.post_link, { dir: 'ltr' }), youtube: input(mod?.youtube, { dir: 'ltr' }), instagram: input(mod?.instagram, { dir: 'ltr' }),\n  };\n  const photo = h('input', { type: 'file', accept: 'image/*' });\n  const names = { name: 'نام', description: 'توضیحات', category_id: 'دسته', version: 'نسخه', is_free: 'قیمت', author: 'سازنده', post_link: 'لینک پست کانال', youtube: 'یوتیوب', instagram: 'اینستاگرام' };\n  return h('form', {}, Object.entries(f).map(([k, el]) => field(names[k], el)), !mod && field('عکس مود (یک نسخه هم برای تو در ربات فرستاده می‌شود)', photo),\n    btn(mod ? 'ذخیره تغییرات' : 'افزودن مود', async () => {\n      const values = Object.fromEntries(Object.entries(f).map(([k, el]) => [k, el.value]));\n      if (mod) await api('/admin/mods/' + mod.id, values);\n      else {\n        const fd = new FormData();\n        for (const [k, v] of Object.entries(values)) fd.set(k, v);\n        if (photo.files[0]) fd.set('photo', photo.files[0]);\n        await api('/admin/mods', fd);\n      }\n      await done();\n    }, { cls: 'primary' }));\n}\n\nconst views = {\n  async stats() {\n    const s = await api('/admin/stats');\n    const names = { users: 'کاربران Start', members: 'عضو کانال', today: 'جدید امروز', week: 'جدید ۷ روز', mods: 'مودها', likes: '❤️ قلب‌های کانال', saves: 'ذخیره‌ها', requests: 'درخواست‌ها' };\n    return [\n      box(Object.entries(names).map(([k, n]) => h('div', {}, `${n}: `, h('b', {}, s[k]))), h('div', {}, 'محبوب‌ترین مود: ', s.best ? `${s.best.name} (${s.best.likes})` : '—')),\n      h('h2', {}, 'پنج درخواست پرطرفدار'), box(list(s.topRequests, (r) => h('div', {}, `${r.name} (${r.n})`))),\n      h('h2', {}, 'جستجوهای کاربران'), box(list(s.searches, (r) => h('div', {}, `${r.query_text} (${r.search_count})`))),\n      h('h2', {}, 'وضعیت اطلاع‌رسانی'), box(list(s.notifications, (r) => h('div', {}, `${r.status}: ${r.n}`))),\n      h('h2', {}, 'خطاهای Webhook'), ...list(s.failedUpdates, (u) => box(`#${u.update_id}\\n${u.error}`, row(btn('اجرای دوباره', async () => { await api(`/admin/updates/${u.update_id}/retry`, {}); await done(); }, { confirm: 'ممکن است پیام تکراری ارسال شود. اجرا شود؟' })))),\n    ];\n  },\n\n  async mods() {\n    const cats = (await api('/admin/categories')).items;\n    const out = h('div', {}), editor = h('div', {});\n    const q = input('', { type: 'search', placeholder: 'جستجو…' });\n    const legacy = h('input', { type: 'checkbox' });\n    const load = async () => {\n      const r = await api(`/admin/mods?q=${encodeURIComponent(q.value)}${legacy.checked ? '&legacy=1' : ''}`);\n      out.replaceChildren(h('p', { class: 'mute' }, `${r.total} مود (حداکثر ۱۰۰ تا نمایش داده می‌شود)`), ...list(r.items, (m) => box(\n        h('b', {}, m.name), `\\n${m.active ? '🟢 فعال' : '🔴 غیرفعال'} · فایل: ${m.files} · پست: ${m.channel_post_id || '—'}`,\n        row(btn('ویرایش', () => { editor.replaceChildren(h('h2', {}, 'ویرایش: ' + m.name), modForm(m, cats)); editor.scrollIntoView(); }),\n          m.post_link && btn('پست کانال', () => openUrl(m.post_link)),\n          btn(m.active ? 'غیرفعال‌کردن' : 'فعال‌کردن', async () => { await api('/admin/mods/' + m.id, { active: m.active ? 0 : 1 }); await done(); }, { confirm: `${m.active ? 'غیرفعال' : 'فعال'} شود؟ ${m.name}` })))));\n    };\n    q.addEventListener('change', () => load().catch((e) => toast(e.message)));\n    legacy.addEventListener('change', () => load().catch((e) => toast(e.message)));\n    await load();\n    return [btn('➕ افزودن مود', () => { editor.replaceChildren(modForm(null, cats)); }, { cls: 'primary wide' }), editor,\n      row(q), h('label', {}, row(legacy, 'فقط مودهای بدون فایل (قدیمی)')), out];\n  },\n\n  async files() {\n    const [r, mods] = await Promise.all([api('/admin/files'), api('/admin/mods')]);\n    const options = [['', 'بدون اتصال'], ...mods.items.map((m) => [m.id, `${m.name} (#${m.channel_post_id || m.id})`])];\n    const r2 = r.r2 ? (() => {\n      const name = input('', { placeholder: 'نام فایل با پسوند' }), key = input('', { placeholder: 'کلید در R2', dir: 'ltr' }), mod = select('', options.slice(1));\n      return box('افزودن فایل از R2', h('form', {}, name, key, mod, btn('افزودن', async () => { await api('/admin/files/r2', { name: name.value, r2_key: key.value, mod_id: mod.value }); await done(); })));\n    })() : null;\n    return [box(r.limits + (r.r2 ? '' : '\\nR2 فعلاً خاموش است.')), r2, ...list(r.items, (f) => {\n      const sel = select(f.mod_id, f.mod_id && !options.some(([v]) => v === f.mod_id) ? [...options, [f.mod_id, f.mod_name]] : options);\n      return box(h('b', { dir: 'auto' }, f.file_name),\n        `\\n${(f.file_size / 1048576).toFixed(2)} MB · ${f.status === 'active' ? '🟢 فعال' : '🔴 غیرفعال'} · ${f.r2_key ? 'R2' : 'Telegram'}\\n${f.mod_id ? 'مود: ' + f.mod_name : '⚠️ بدون مود'}${f.mod_id && !f.channel_post_id ? '\\n⚠️ مود پست کانال ندارد' : ''}`,\n        h('div', { dir: 'ltr', class: 'mute' }, f.link), sel,\n        row(btn('اتصال', async () => { await api('/admin/files/link', { token: f.token, mod_id: sel.value }); await done(); }, { confirm: 'اتصال همه‌ی فایل‌های این بسته تغییر کند؟' }),\n          btn('کپی لینک', () => copy(f.link)), f.post_link && btn('پست', () => openUrl(f.post_link)),\n          btn('▲ ترتیب', async () => { await api('/admin/files/' + f.id, { position: f.position - 1 }); await done(); }),\n          btn(f.status === 'active' ? 'غیرفعال' : 'فعال', async () => { await api('/admin/files/' + f.id, { status: f.status === 'active' ? 'disabled' : 'active' }); await done(); }, { confirm: 'وضعیت فایل تغییر کند؟' })));\n    })];\n  },\n\n  async categories() {\n    const r = await api('/admin/categories');\n    const form = (c) => {\n      const f = { slug: input(c?.slug, { placeholder: 'slug انگلیسی', dir: 'ltr' }), name_fa: input(c?.name_fa, { placeholder: 'فارسی' }), name_en: input(c?.name_en, { placeholder: 'English' }), name_ar: input(c?.name_ar, { placeholder: 'العربية' }), sort: input(c?.sort ?? 10, { type: 'number' }), active: select(c?.active ?? 1, [[1, 'فعال'], [0, 'غیرفعال']]) };\n      return box(h('form', {}, Object.values(f), btn(c ? 'ذخیره' : '➕ دسته‌ی جدید', async () => {\n        await api('/admin/categories' + (c ? '/' + c.id : ''), Object.fromEntries(Object.entries(f).map(([k, e]) => [k, e.value]))); await done();\n      })));\n    };\n    return [form(null), ...r.items.map(form)];\n  },\n\n  async requests() {\n    const r = await api('/admin/requests');\n    return list(r.items, (x) => box(h('b', {}, x.mod_name), ` ×${x.repeats}\\n${x.description || ''}\\n👤 ${x.first_name} ${x.username ? '@' + x.username : ''} · ID ${x.user_id}\\n🕒 ${new Date(x.created_at).toLocaleString('fa-IR')} · ${x.status}`,\n      row(...[['done', 'انجام شد'], ['rejected', 'رد'], ['open', 'باز']].map(([s, n]) => btn(n, async () => { await api('/admin/requests/' + x.id, { status: s }); await done(); }, { confirm: `${n}: ${x.mod_name}؟` })),\n        btn('🎁 درخواست اضافه به کاربر', async () => { await api(`/admin/users/${x.user_id}/grant`, {}); await done(); }, { confirm: 'درخواست سوم دستی باز شود؟' }))));\n  },\n\n  async comments() {\n    const r = await api('/admin/comments');\n    return list(r.items, (c) => box(h('b', {}, c.mod_name), `\\n👤 ${c.first_name} (${c.user_id})\\n${c.body}`,\n      row(btn(c.hidden ? 'نمایش' : 'مخفی‌کردن', async () => { await api('/admin/comments/' + c.id, { hidden: !c.hidden }); await done(); }, { confirm: 'وضعیت نظر تغییر کند؟' }))));\n  },\n\n  async data() {\n    const files = {};\n    const order = [['mods', 'pixel_realm_mods'], ['users', 'pixel_realm_users'], ['requests', 'pixel_realm_mod_requests'], ['search_stats', 'pixel_realm_search_stats'], ['likes', 'pixel_realm_mod_likes']];\n    const log = box('ابتدا فایل‌ها را انتخاب کن.');\n    const write = (t) => { log.textContent += '\\n' + t; };\n    const inputs = order.map(([k, label]) => field(label + ' (CSV یا JSON)', h('input', { type: 'file', accept: '.csv,.json,text/csv,application/json', onchange: async (e) => {\n      try { files[k] = parseData(await e.target.files[0].text()); write(`${label}: ${files[k].length} ردیف خوانده شد`); }\n      catch (err) { delete files[k]; write(`${label}: ❌ ${err.message}`); }\n    } })));\n    const run = async () => {\n      if (!Object.keys(files).length) return toast('فایلی انتخاب نشده');\n      const before = await api('/admin/counts');\n      log.textContent = 'شروع…';\n      for (const [k, label] of order) {\n        if (!files[k]) { write(`${label}: فایلی داده نشد`); continue; }\n        const total = { skipped: 0, errors: [], inserted: {} };\n        for (let i = 0; i < files[k].length; i += 12) {\n          const r = await api('/admin/import', { table: k, rows: files[k].slice(i, i + 12) });\n          total.skipped += r.skipped;\n          total.errors.push(...r.errors.map((e) => `ردیف ${i + e.row + 2}: ${e.error}`));\n          for (const [n, v] of Object.entries(r.inserted)) total.inserted[n] = (total.inserted[n] || 0) + v;\n        }\n        write(`\\n${label}: ورودی ${files[k].length} | اضافه ${JSON.stringify(total.inserted)} | تکراری ${total.skipped} | خطا ${total.errors.length}`);\n        total.errors.slice(0, 30).forEach(write);\n      }\n      const after = await api('/admin/counts');\n      write('\\nتعداد ردیف‌ها (قبل ← بعد):\\n' + Object.keys(after).map((k) => `${k}: ${before[k]} ← ${after[k]}`).join('\\n'));\n    };\n    const backup = btn('💾 ارسال پشتیبان دیتابیس به ربات', async () => { await api('/admin/backup', {}); toast('در گفتگوی ربات فرستاده شد'); }, { cls: 'wide' });\n    return [h('p', {}, '۱) اول پشتیبان بگیر. ۲) فایل‌های خروجی n8n را انتخاب کن. ۳) وارد کردن را تأیید کن. فایل‌های اصلی دست نمی‌خورند و اجرای دوباره چیزی را تکراری نمی‌کند.'),\n      backup, h('form', {}, inputs), btn('وارد کردن به دیتابیس', run, { cls: 'primary wide', confirm: 'وارد کردن داده شروع شود؟' }), log];\n  },\n};\n\nasync function show() {\n  body.replaceChildren(h('p', { class: 'mute' }, '…'));\n  const name = current;\n  try {\n    const nodes = await views[name]();\n    if (name === current) body.replaceChildren(...nodes.flat().filter(Boolean));\n  } catch (e) { body.replaceChildren(h('p', {}, 'خطا: ' + e.message)); }\n}\n\nexport async function render(view) {\n  body = h('div', {});\n  const tabs = h('div', { class: 'chips' });\n  const draw = () => tabs.replaceChildren(...Object.entries(TABS).map(([k, n]) => h('button', { class: k === current ? 'on' : '', onclick: () => { current = k; draw(); show(); } }, n)));\n  draw();\n  view.replaceChildren(tabs, body);\n  await show();\n}\n", "/admin/csv.js": `/** CSV یا JSON خروجی Data Table در n8n را به آرایه‌ی ردیف تبدیل می‌کند */
export function parseData(text) {
  const s = String(text).replace(/^\uFEFF/, '').trim();
  if (!s) return [];
  if (s[0] === '[' || s[0] === '{') {
    const j = JSON.parse(s);
    const list = Array.isArray(j) ? j : j.data || j.rows;
    if (!Array.isArray(list)) throw new Error('ساختار JSON شناخته نشد');
    return list.map((r) => r.json || r);
  }
  const rows = [];
  let row = [], cell = '', quoted = false;
  for (let i = 0; i < s.length; i++) {
    const c = s[i];
    if (quoted) {
      if (c === '"' && s[i + 1] === '"') { cell += '"'; i++; }
      else if (c === '"') quoted = false;
      else cell += c;
    } else if (c === '"') quoted = true;
    else if (c === ',') { row.push(cell); cell = ''; }
    else if (c === '\\n') { row.push(cell); rows.push(row); row = []; cell = ''; }
    else if (c !== '\\r') cell += c;
  }
  if (quoted) throw new Error('CSV ناقص است');
  row.push(cell); rows.push(row);
  const [head, ...body] = rows;
  return body.filter((r) => r.some(Boolean)).map((r) => Object.fromEntries(head.map((k, i) => [k.trim(), r[i] ?? ''])));
}
` };
var SCHEMA = ["CREATE TABLE IF NOT EXISTS users (\n  user_id TEXT PRIMARY KEY, first_name TEXT DEFAULT '', username TEXT DEFAULT '', language TEXT DEFAULT '',\n  state TEXT DEFAULT '', pending TEXT DEFAULT '', search_query TEXT DEFAULT '', search_offset INTEGER DEFAULT 0,\n  extra_request INTEGER DEFAULT 0, is_member INTEGER DEFAULT 0, member_checked_at INTEGER DEFAULT 0,\n  created_at TEXT NOT NULL)", "CREATE TABLE IF NOT EXISTS categories (\n  id INTEGER PRIMARY KEY AUTOINCREMENT, slug TEXT UNIQUE NOT NULL, name_fa TEXT NOT NULL, name_en TEXT NOT NULL,\n  name_ar TEXT NOT NULL, sort INTEGER DEFAULT 0, active INTEGER DEFAULT 1)", "CREATE TABLE IF NOT EXISTS mods (\n  id INTEGER PRIMARY KEY AUTOINCREMENT, channel_post_id INTEGER UNIQUE, channel_username TEXT DEFAULT '',\n  name TEXT NOT NULL, caption TEXT DEFAULT '', description TEXT DEFAULT '', category_id INTEGER REFERENCES categories(id),\n  version TEXT DEFAULT '', is_free INTEGER, author TEXT DEFAULT '', photo_file_id TEXT DEFAULT '',\n  post_link TEXT DEFAULT '', youtube TEXT DEFAULT '', instagram TEXT DEFAULT '', active INTEGER DEFAULT 1,\n  published_at TEXT NOT NULL, updated_at TEXT NOT NULL)", "CREATE INDEX IF NOT EXISTS idx_mods_pub ON mods(active, published_at)", "CREATE TABLE IF NOT EXISTS mod_download_tokens (\n  token TEXT PRIMARY KEY, mod_id INTEGER REFERENCES mods(id), active INTEGER DEFAULT 1, admin_id TEXT, created_at TEXT NOT NULL)", "CREATE INDEX IF NOT EXISTS idx_tokens_mod ON mod_download_tokens(mod_id)", "CREATE TABLE IF NOT EXISTS mod_files (\n  id INTEGER PRIMARY KEY AUTOINCREMENT, token TEXT NOT NULL REFERENCES mod_download_tokens(token),\n  file_id TEXT DEFAULT '', file_unique_id TEXT DEFAULT '', file_name TEXT NOT NULL, file_size INTEGER DEFAULT 0,\n  mime_type TEXT DEFAULT '', received_at TEXT NOT NULL, admin_id TEXT, status TEXT DEFAULT 'active',\n  position INTEGER DEFAULT 0, r2_key TEXT DEFAULT '')", "CREATE UNIQUE INDEX IF NOT EXISTS idx_files_unique ON mod_files(token, file_unique_id) WHERE file_unique_id <> ''", "CREATE TABLE IF NOT EXISTS admin_upload_sessions (\n  session_key TEXT PRIMARY KEY, token TEXT NOT NULL, created_at INTEGER NOT NULL)", "CREATE TABLE IF NOT EXISTS mod_likes (mod_id INTEGER, user_id TEXT, created_at TEXT, PRIMARY KEY (mod_id, user_id))", "CREATE TABLE IF NOT EXISTS mod_saves (mod_id INTEGER, user_id TEXT, created_at TEXT, PRIMARY KEY (mod_id, user_id))", "CREATE INDEX IF NOT EXISTS idx_saves_user ON mod_saves(user_id)", "CREATE TABLE IF NOT EXISTS mod_comments (\n  id INTEGER PRIMARY KEY AUTOINCREMENT, mod_id INTEGER NOT NULL, user_id TEXT NOT NULL, first_name TEXT DEFAULT '',\n  body TEXT NOT NULL, hidden INTEGER DEFAULT 0, created_at TEXT NOT NULL, UNIQUE (mod_id, user_id))", "CREATE TABLE IF NOT EXISTS mod_requests (\n  id INTEGER PRIMARY KEY AUTOINCREMENT, legacy_id INTEGER UNIQUE, user_id TEXT NOT NULL, first_name TEXT DEFAULT '',\n  username TEXT DEFAULT '', mod_name TEXT NOT NULL, description TEXT DEFAULT '', status TEXT DEFAULT 'open', created_at TEXT NOT NULL)", "CREATE INDEX IF NOT EXISTS idx_req_user ON mod_requests(user_id)", "CREATE TABLE IF NOT EXISTS mod_notifications (\n  id INTEGER PRIMARY KEY AUTOINCREMENT, request_id INTEGER UNIQUE NOT NULL, user_id TEXT NOT NULL, mod_id INTEGER,\n  status TEXT DEFAULT 'pending', attempts INTEGER DEFAULT 0, updated_at INTEGER DEFAULT 0)", "CREATE INDEX IF NOT EXISTS idx_notif_status ON mod_notifications(status)", "CREATE TABLE IF NOT EXISTS search_stats (query_key TEXT PRIMARY KEY, query_text TEXT, search_count INTEGER DEFAULT 0, last_searched_at TEXT)", "CREATE TABLE IF NOT EXISTS reaction_posts (chat_id TEXT, message_id INTEGER, post_id INTEGER NOT NULL, PRIMARY KEY (chat_id, message_id))", "CREATE TABLE IF NOT EXISTS user_reactions (user_id TEXT, post_id INTEGER, active INTEGER NOT NULL, updated_at INTEGER NOT NULL, PRIMARY KEY (user_id, post_id))", "CREATE TABLE IF NOT EXISTS processed_updates (update_id INTEGER PRIMARY KEY, status TEXT NOT NULL, payload TEXT, error TEXT, created_at INTEGER NOT NULL)", "CREATE TABLE IF NOT EXISTS ai_messages (id INTEGER PRIMARY KEY AUTOINCREMENT, user_id TEXT, role TEXT, content TEXT)", "CREATE INDEX IF NOT EXISTS idx_ai_user ON ai_messages(user_id, id)", "CREATE TABLE IF NOT EXISTS rate_limits (key TEXT, bucket INTEGER, count INTEGER NOT NULL, PRIMARY KEY (key, bucket))", "CREATE TABLE IF NOT EXISTS settings (key TEXT PRIMARY KEY, value TEXT)", "INSERT OR IGNORE INTO categories (slug,name_fa,name_en,name_ar,sort) VALUES\n('mobs','موجودات و هیولاها','Mobs & Monsters','الكائنات والوحوش',1),\n('weapons','سلاح و تجهیزات','Weapons & Gear','الأسلحة والمعدات',2),\n('vehicles','خودرو و هواپیما','Vehicles & Planes','المركبات والطائرات',3),\n('adventure','ماجراجویی','Adventure','المغامرة',4),\n('nature','بایوم و طبیعت','Biomes & Nature','البيئات والطبيعة',5),\n('graphics','گرافیک و تکسچر','Graphics & Textures','الرسوميات والخامات',6),\n('maps','نقشه‌ها و جهان‌ها','Maps & Worlds','الخرائط والعوالم',7),\n('tools','ابزار و امکانات','Tools & Utility','الأدوات والإضافات',8),\n('misc','متفرقه','Misc','متنوع',9)", "CREATE TABLE IF NOT EXISTS reaction_counts (post_id INTEGER PRIMARY KEY, hearts INTEGER NOT NULL DEFAULT 0, total INTEGER NOT NULL DEFAULT 0, updated_at INTEGER NOT NULL)", "CREATE TABLE IF NOT EXISTS comment_links (chat_id TEXT NOT NULL, message_id INTEGER NOT NULL, mod_id INTEGER NOT NULL, user_id TEXT NOT NULL, comment_id INTEGER, PRIMARY KEY (chat_id, message_id))", "CREATE INDEX IF NOT EXISTS idx_comment_links_mod ON comment_links(mod_id)"];
var TYPES = { html: "text/html", js: "text/javascript", css: "text/css", svg: "image/svg+xml" };
var ASSETS = { async fetch(request) {
  let path = new URL(request.url).pathname;
  if (path === "/") path = "/index.html";
  if (path === "/setup") path = "/setup.html";
  if (!Object.hasOwn(FILES, path)) return new Response("not found", { status: 404 });
  return new Response(FILES[path], { headers: {
    "content-type": TYPES[path.split(".").pop()] + "; charset=utf-8",
    "content-security-policy": "default-src 'self'; script-src 'self' https://telegram.org; img-src 'self' data: blob:; style-src 'self'; connect-src 'self'; base-uri 'none'; form-action 'self'",
    "x-content-type-options": "nosniff",
    "referrer-policy": "no-referrer",
    "cache-control": "no-cache"
  } });
} };
var withDefaults = (env) => ({ ...env, ASSETS, BOT_USERNAME: env.BOT_USERNAME || "PixelRealmSupportBot", AI_PROVIDER: env.AI_PROVIDER || "workers" });
async function prepare(request, env) {
  const url = new URL(request.url);
  if (url.pathname !== "/_setup/run" || request.method !== "POST") return null;
  const key = env.SETUP_KEY || "";
  if (key.length < 12 || request.headers.get("x-setup-key") !== key) return null;
  const say = (line) => Response.json({ report: [line] });
  if (!env.DB) return say("❌ دیتابیس وصل نیست: در Bindings یک D1 با نام DB اضافه کن");
  if (!env.CHANNEL_USERNAME) return say("❌ متغیر CHANNEL_USERNAME تنظیم نشده");
  const ready = await env.DB.prepare("SELECT 1 x FROM sqlite_master WHERE type='table' AND name='settings'").first();
  if (!ready) await env.DB.batch(SCHEMA.map((s) => env.DB.prepare(s)));
  return null;
}
var entry_default = {
  async fetch(request, env, ctx) {
    const e = withDefaults(env);
    try {
      return await prepare(request, e) || await worker_default.fetch(request, e, ctx);
    } catch (err) {
      console.error(err.message);
      return Response.json({ report: ["❌ " + err.message.slice(0, 200)] }, { status: 500 });
    }
  },
  scheduled: (event, env, ctx) => worker_default.scheduled(event, withDefaults(env), ctx)
};
export {
  entry_default as default
};
