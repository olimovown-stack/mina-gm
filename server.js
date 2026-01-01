const express = require('express');
const mongoose = require('mongoose');
const cors = require('cors');
const TelegramBot = require('node-telegram-bot-api');

// --- SOZLAMALAR ---
const token = '8463601243:AAFOiQqFIucpy2L1oNrsfRitKHxWC1frr5Q'; // BotFather'dan olgan token
const bot = new TelegramBot(token, {polling: true});
const app = express();

app.use(cors());
app.use(express.json());

// --- MONGODB ---
// <username> va <password> o'rniga o'zingiznikini qo'ying
const MONGO_URI = "mongodb+srv://olimov:olimov779900@cluster0min.tihhyqs.mongodb.net/mines_game?retryWrites=true&w=majority&appName=Cluster0min";
mongoose.connect(MONGO_URI).then(() => console.log("✅ Baza ulandi"));

const userSchema = new mongoose.Schema({
    telegramId: { type: Number, unique: true },
    balance: { type: Number, default: 100.00 },
    name: String
});
const User = mongoose.model('User', userSchema);

// --- API: FOYDALANUVCHINI OLISH ---
app.post('/api/user', async (req, res) => {
    const { telegramId, name } = req.body;
    let user = await User.findOne({ telegramId });
    if (!user) {
        user = new User({ telegramId, name });
        await user.save();
    }
    res.json(user);
});

// --- API: STARS TO'LOV UCHUN LINK YARATISH ---
app.post('/api/create-stars-invoice', async (req, res) => {
    const { telegramId, starsCount } = req.body;
    
    try {
        const title = "Stars To'ldirish";
        const description = `${starsCount} Stars o'yin balansi uchun`;
        const payload = `stars_dep_${telegramId}`;
        const currency = "XTR"; // Telegram Stars valyuta kodi
        const prices = [{ label: "Stars", amount: starsCount }];

        const invoiceLink = await bot.createInvoiceLink(
            title, description, payload, "", currency, prices
        );
        res.json({ success: true, link: invoiceLink });
    } catch (e) {
        res.status(500).json({ error: "Invoice xatosi" });
    }
});

// --- TELEGRAM BOT: TO'LOVNI TASDIQLASH ---
// To'lovni qabul qilishdan oldingi tekshiruv
bot.on('pre_checkout_query', (query) => {
    bot.answerPreCheckoutQuery(query.id, true);
});

// To'lov muvaffaqiyatli o'tganda balansni yangilash
bot.on('successful_payment', async (msg) => {
    const telegramId = msg.from.id;
    const amount = msg.successful_payment.total_amount;

    const user = await User.findOne({ telegramId });
    if (user) {
        user.balance += amount;
        await user.save();
        console.log(`✅ ${user.name} balansiga ${amount} Stars qo'shildi.`);
    }
});

// --- API: BALANS YANGILASH (O'YIN UCHUN) ---
app.post('/api/update-balance', async (req, res) => {
    const { telegramId, amount } = req.body;
    const user = await User.findOne({ telegramId });
    if (user) {
        if (amount < 0 && user.balance < Math.abs(amount)) {
            return res.status(400).json({ error: "Mablag' yetarli emas" });
        }
        user.balance += amount;
        await user.save();
        res.json({ success: true, newBalance: user.balance });
    }
});

app.listen(3000, () => console.log('🚀 Server 3000-portda yondi'));