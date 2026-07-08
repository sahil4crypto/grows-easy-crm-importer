const { Router } = require('express');
const multer = require('multer');
const Papa = require('papaparse');
const AIService = require('../services/ai');

const router = Router();
const upload = multer({ storage: multer.memoryStorage() });
const aiService = new AIService();

// 1. Parsing CSV Endpoint
router.post('/parse', upload.single('file'), (req, res) => {
    try {
        if (!req.file) return res.status(400).json({ error: 'No file uploaded' });

        const csvData = req.file.buffer.toString('utf8');
        const parsed = Papa.parse(csvData, { header: true, skipEmptyLines: 'greedy' });

        if (parsed.errors.length > 0 && parsed.data.length === 0) {
            return res.status(400).json({ error: 'Failed to parse CSV', details: parsed.errors });
        }

        res.json({
            headers: parsed.meta.fields || [],
            rows: parsed.data,
            totalRows: parsed.data.length
        });
    } catch (error) {
        res.status(500).json({ error: 'Internal server error during CSV parsing' });
    }
});

// 2. Importing & SSE Streaming Endpoint
router.post('/import', async (req, res) => {
    const { headers, rows, batchSize = 5 } = req.body;

    if (!headers || !rows) {
        return res.status(400).json({ error: 'Missing headers or rows in payload' });
    }

    // Setup SSE Headers
    res.writeHead(200, {
        'Content-Type': 'text/event-stream',
        'Cache-Control': 'no-cache',
        'Connection': 'keep-alive',
    });

    const sendEvent = (event, data) => {
        res.write(`event: ${event}\ndata: ${JSON.stringify(data)}\n\n`);
    };

    try {
        sendEvent('start', { totalRows: rows.length, batchSize });

        const totalRows = rows.length;
        let processedCount = 0;
        const successfulImported = [];
        const skippedRecords = [];

        for (let i = 0; i < totalRows; i += batchSize) {
            const batch = rows.slice(i, i + batchSize);
            sendEvent('batch_start', { startIndex: i, endIndex: Math.min(i + batchSize, totalRows) });

            try {
                const batchResults = await aiService.extractBatch(headers, batch, i);

                batchResults.forEach((result, idx) => {
                    const originalRow = batch[idx];
                    if (result.is_valid && result.extracted) {
                        successfulImported.push(result.extracted);
                    } else {
                        skippedRecords.push({
                            row: originalRow,
                            reason: result.reason || 'Missing email or mobile number',
                            originalIndex: result.original_index
                        });
                    }
                });

                processedCount += batch.length;
                sendEvent('batch_success', {
                    batchIndex: i / batchSize,
                    processed: processedCount,
                    total: totalRows,
                    importedCount: successfulImported.length,
                    skippedCount: skippedRecords.length,
                    latestResults: batchResults
                });
            } catch (batchError) {
                batch.forEach((row, idx) => {
                    skippedRecords.push({
                        row,
                        reason: `AI processing failure: ${batchError.message}`,
                        originalIndex: i + idx
                    });
                });
                processedCount += batch.length;
                sendEvent('batch_error', {
                    batchIndex: i / batchSize,
                    processed: processedCount,
                    error: batchError.message
                });
            }

            await new Promise(resolve => setTimeout(resolve, 800)); // Rate limit buffer
        }

        sendEvent('complete', {
            total: totalRows,
            importedCount: successfulImported.length,
            skippedCount: skippedRecords.length,
            imported: successfulImported,
            skipped: skippedRecords
        });
    } catch (err) {
        sendEvent('fatal_error', { error: err.message });
    } finally {
        res.end();
    }
});

module.exports = router;
