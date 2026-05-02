import express from "express";
import { createServer as createViteServer } from "vite";
import path from "path";
import { fileURLToPath } from "url";
import TelegramBot from "node-telegram-bot-api";
import dotenv from "dotenv";
import { initializeApp } from "firebase-admin/app";
import { getFirestore } from "firebase-admin/firestore";
import fs from "fs";

dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// Initialize Firebase Admin correctly
const firebaseConfig = JSON.parse(fs.readFileSync("./firebase-applet-config.json", "utf-8"));

try {
  initializeApp({
    projectId: firebaseConfig.projectId,
  });
} catch (e) {
  console.error("Firebase Admin initialization error:", e);
}

// Ensure we use the correct database ID if provided
const db = getFirestore(firebaseConfig.firestoreDatabaseId || "(default)");

async function startServer() {
  const app = express();
  const PORT = 3000;

  // Middleware
  app.use(express.json());

  // --- Telegram Bot ---
  const token = process.env.TELEGRAM_BOT_TOKEN;
  const appUrl = process.env.APP_URL;

  if (token) {
    console.log("Initializing Telegram Bot...");
    
    // Use webhooks if APP_URL is available and is a public URL (not localhost or similar)
    const useWebhook = !!(appUrl && appUrl.startsWith("https://") && !appUrl.includes("localhost"));
    const bot = new TelegramBot(token, { polling: !useWebhook });

    if (useWebhook) {
      const webhookPath = `/api/telegram-webhook-${token.split(":")[0]}`;
      const webhookUrl = `${appUrl}${webhookPath}`;

      console.log(`Setting up Telegram Webhook: ${webhookUrl}`);
      bot.setWebHook(webhookUrl, { drop_pending_updates: true })
        .then(() => {
          console.log("✅ Telegram Webhook set successfully");
          // Add a menu button for the Mini App
          bot.setChatMenuButton({
            menu_button: JSON.stringify({
              type: "web_app",
              text: "فتح المتجر 🎮",
              web_app: { url: appUrl }
            })
          }).catch(err => console.error("Error setting menu button:", err.message));
        })
        .catch(err => console.error("❌ Failed to set Telegram webhook:", err.message));
      
      app.post(webhookPath, (req, res) => {
        bot.processUpdate(req.body);
        res.sendStatus(200);
      });
    } else {
      console.log("🏃 Telegram Bot running in Polling mode");
      // Explicitly delete webhook to ensure polling works
      bot.deleteWebHook().then(() => {
        bot.startPolling();
      }).catch(err => console.error("Error clearing webhook for polling:", err.message));
    }

    // Helper for Mini App button
    const miniAppButton = {
      reply_markup: {
        inline_keyboard: [
          [{ text: "🚀 فتح التطبيق", web_app: { url: appUrl || "http://localhost:3000" } }]
        ]
      }
    };

    bot.onText(/\/start/, (msg) => {
      const chatId = msg.chat.id;
      const firstName = msg.from?.first_name || "يا بطل";
      console.log("Received /start from", chatId);
      bot.sendMessage(chatId, `مرحباً بك ${firstName} في متجر مودات ماينكرافت! 🎮\n\nاضغط على الزر بالأسفل لفتح التطبيق وتصفح المودات.`, miniAppButton);
    });

    bot.onText(/\/mods/, async (msg) => {
      const chatId = msg.chat.id;
      try {
        let snapshot;
        try {
          snapshot = await db.collection("mods").orderBy("createdAt", "desc").limit(5).get();
        } catch (e) {
          console.error("DB Fetch Error:", e);
        }
        
        if (!snapshot || snapshot.empty) {
          // Provide some example mods if DB is empty or fails
          let fallbackResponse = "📦 المودات المقترحة لك:\n\n";
          fallbackResponse += "🔹 أسلحة متطورة (1.20.1)\n";
          fallbackResponse += "🔹 حزمة أثاث مودرن (1.19.2)\n";
          fallbackResponse += "🔹 أدوات سحرية (1.20.1)\n\n";
          fallbackResponse += "استخدم التطبيق لمشاهدة التفاصيل الكاملة!";
          bot.sendMessage(chatId, fallbackResponse, miniAppButton);
          return;
        }

        let response = "آخر المودات المضافة:\n\n";
        snapshot.forEach(doc => {
          const mod = doc.data();
          response += `🔹 ${mod.title} (${mod.version})\n`;
        });

        bot.sendMessage(chatId, response, miniAppButton);
      } catch (error) {
        console.error("Fetch mods error:", error);
        bot.sendMessage(chatId, "حدث خطأ أثناء جلب المودات. تأكد من إعدادات قاعدة البيانات.");
      }
    });

    bot.onText(/\/subscribe/, async (msg) => {
      const chatId = msg.chat.id;
      try {
        await db.collection("subscribers").doc(chatId.toString()).set({
          chatId,
          subscribedAt: new Date().toISOString()
        });
        bot.sendMessage(chatId, "تم الاشتراك بنجاح! ستصلك تنبيهات عند إضافة مودات جديدة.", miniAppButton);
      } catch (error) {
        console.error("Subscribe error:", error);
        bot.sendMessage(chatId, "حدث خطأ أثناء الاشتراك.");
      }
    });

    // Handle generic messages
    bot.on("message", (msg) => {
      if (msg.text && !msg.text.startsWith("/")) {
        bot.sendMessage(msg.chat.id, "استخدم الأوامر المتاحة:\n/mods - عرض المودات\n/subscribe - الاشتراك", miniAppButton);
      }
    });

    // Notification API
    app.post("/api/notify", async (req, res) => {
      const { modTitle, modId } = req.body;
      try {
        const subscribers = await db.collection("subscribers").get();
        const notificationButton = {
          reply_markup: {
            inline_keyboard: [
              [{ text: "🚀 فتح التطبيق", web_app: { url: `${appUrl}/mod/${modId}` } }]
            ]
          }
        };
        
        const promises = subscribers.docs.map(doc => {
          return bot.sendMessage(doc.data().chatId, `🎉 تم إضافة مود جديد: ${modTitle}`, notificationButton);
        });
        await Promise.all(promises);
        res.json({ success: true, count: subscribers.size });
      } catch (error) {
        res.status(500).json({ error: "Failed to broadcast" });
      }
    });
  }

  // --- API Routes ---
  app.get("/api/health", (req, res) => {
    res.json({ status: "ok" });
  });

  // --- Vite Middleware ---
  if (process.env.NODE_ENV !== "production") {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa",
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.join(process.cwd(), "dist");
    
    // Serve index.html with meta tags for shared links
    app.get("/s/:id", async (req, res) => {
      try {
        const shareId = req.params.id;
        const shareDoc = await db.collection("shares").doc(shareId).get();
        let html = fs.readFileSync(path.join(distPath, "index.html"), "utf-8");
        
        if (shareDoc.exists) {
          const share = shareDoc.data();
          const title = share?.title || "رابط مشاركة";
          const description = share?.description || "اضغط لمشاهدة المحتوى";
          const image = share?.image || "";
          const directLink = share?.directLink || "/";
          
          const metaTags = `
            <meta property="og:title" content="${title}" />
            <meta property="og:description" content="${description}" />
            <meta property="og:image" content="${image}" />
            <meta name="twitter:card" content="summary_large_image" />
            <script>
              window.onload = function() {
                // Short delay to allow GA or other trackers if any
                setTimeout(function() {
                  window.location.href = "${directLink}";
                }, 500);
              };
            </script>
          `;
          html = html.replace("<head>", `<head>${metaTags}`);
          // Add a middle-of-the-page message in case redirect fails
          html = html.replace('<div id="root"></div>', `<div id="root" style="display:flex; flex-direction:column; align-items:center; justify-content:center; height:100vh; color:white; font-family:sans-serif; text-align:center; padding:20px;">
            <h1 style="font-size:24px; margin-bottom:10px;">${title}</h1>
            <p style="color:#999; margin-bottom:30px;">جاري تحويلك للرابط... إذا لم يتم التحويل اضغط بالأسفل</p>
            <a href="${directLink}" style="background:#f27d26; color:white; padding:15px 30px; border-radius:12px; text-decoration:none; font-weight:bold;">انتقل للرابط الآن</a>
          </div>`);
        }
        
        res.send(html);
      } catch (error) {
        console.error("Share meta injection error:", error);
        res.redirect("/");
      }
    });

    // Serve index.html with meta tags for mod pages
    app.get("/mod/:id", async (req, res) => {
      try {
        const modId = req.params.id;
        const modDoc = await db.collection("mods").doc(modId).get();
        let html = fs.readFileSync(path.join(distPath, "index.html"), "utf-8");
        
        if (modDoc.exists) {
          const mod = modDoc.data();
          const title = mod?.title || "متجر المودات";
          const description = mod?.description?.substring(0, 150) || "تصفح وحمل أفضل مودات ماينكرافت";
          const image = mod?.images?.[0] || "";
          
          const metaTags = `
            <meta property="og:title" content="${title}" />
            <meta property="og:description" content="${description}" />
            <meta property="og:image" content="${image}" />
            <meta name="twitter:card" content="summary_large_image" />
          `;
          html = html.replace("<head>", `<head>${metaTags}`);
        }
        
        res.send(html);
      } catch (error) {
        console.error("Meta injection error:", error);
        res.sendFile(path.join(distPath, "index.html"));
      }
    });

    app.use(express.static(distPath));
    app.get("*", (req, res) => {
      res.sendFile(path.join(distPath, "index.html"));
    });
  }

  app.listen(PORT, "0.0.0.0", () => {
    console.log(`Server running on http://localhost:${PORT}`);
  });
}

startServer();
