const express = require('express');
const cors = require('cors');
const dotenv = require('dotenv');
const importRouter = require('./routes/import');

dotenv.config();

const app = express();
const PORT = process.env.PORT || 5000;

app.use(cors({ origin: '*' }));
app.use(express.json({ limit: '50mb' }));

app.get('/health', (req, res) => {
    res.json({
        status: 'ok',
        timestamp: new Date().toISOString(),
        api: {
            gemini: !!process.env.GEMINI_API_KEY,
            openai: !!process.env.OPENAI_API_KEY
        }
    });
});

app.use('/api', importRouter);

app.listen(PORT, () => {
    console.log(`Backend server is running on port ${PORT}`);
});
