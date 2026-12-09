require("dotenv").config();

const express = require("express");
const TelegramBot = require("node-telegram-bot-api");
const cors = require("cors");
const crypto = require("crypto");

const app = express();

app.use(cors());
app.use(express.json());

const PORT = process.env.PORT || 3000;
const TOKEN = process.env.BOT_TOKEN;

if (!TOKEN) {
console.error("BOT_TOKEN is missing!");
process.exit(1);
}

const bot = new TelegramBot(TOKEN, { polling: true });

const codes = new Map();
const sessions = new Map();

app.get("/", (req, res) => {
res.send("RanGram verification server is running!");
});

bot.onText(//start(?:\s+(.+))?/, (msg, match) => {
const chatId = msg.chat.id;
const sessionId = match[1];

if (!sessionId || !sessions.has(sessionId)) {
bot.sendMessage(chatId, "Добро пожаловать в RanGram! Откройте RanGram и запросите код.");
return;
}

const code = String(crypto.randomInt(100000, 1000000));

codes.set(sessionId, {
hash: crypto.createHash("sha256").update(code).digest("hex"),
expires: Date.now() + 5 * 60 * 1000,
attempts: 0,
chatId
});

bot.sendMessage(chatId, "Ваш код RanGram: ${code}\nСрок действия — 5 минут.");
});

app.post("/api/request-code", (req, res) => {
const sessionId = crypto.randomBytes(24).toString("hex");

sessions.set(sessionId, true);

const botUsername = process.env.BOT_USERNAME;

if (!botUsername) {
return res.status(500).json({ error: "BOT_USERNAME is missing" });
}

res.json({
sessionId,
botUrl: "https://t.me/${botUsername}?start=${sessionId}"
});
});

app.post("/api/verify-code", (req, res) => {
const { sessionId, code } = req.body;

const record = codes.get(sessionId);

if (!record || Date.now() > record.expires) {
return res.status(400).json({ error: "Код истёк или не запрошен" });
}

if (record.attempts >= 5) {
codes.delete(sessionId);
return res.status(429).json({ error: "Слишком много попыток" });
}

record.attempts++;

const hash = crypto.createHash("sha256").update(String(code)).digest("hex");

if (hash !== record.hash) {
return res.status(400).json({ error: "Неверный код" });
}

codes.delete(sessionId);
sessions.delete(sessionId);

res.json({ success: true });
});

app.listen(PORT, () => {
console.log("RanGram server started on port ${PORT}");
});
