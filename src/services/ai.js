const { GoogleGenerativeAI } = require('@google/generative-ai');
const OpenAI = require('openai');

// Simple retry wrapper with backoff
async function retryWithBackoff(fn, retries = 3, delay = 1000) {
  try {
    return await fn();
  } catch (error) {
    if (retries <= 0) throw error;
    console.warn(`AI request failed. Retrying in ${delay}ms... (Retries left: ${retries})`, error);
    await new Promise((resolve) => setTimeout(resolve, delay));
    return retryWithBackoff(fn, retries - 1, delay * 2);
  }
}

class AIService {
  constructor() {
    const geminiKey = process.env.GEMINI_API_KEY;
    const openaiKey = process.env.OPENAI_API_KEY;

    this.geminiClient = geminiKey ? new GoogleGenerativeAI(geminiKey) : null;
    this.openaiClient = openaiKey ? new OpenAI({ apiKey: openaiKey }) : null;

    if (!this.geminiClient && !this.openaiClient) {
      console.warn('Warning: No API keys configured. Running backend in Heuristic Simulation Mode.');
    }
  }

  // Generate system instructions detailing extraction and mapping schemas
  generateSystemPrompt(headers) {
    return `You are a CRM Data Integration assistant.
Your task is to map a batch of CSV lead records into this strict CRM schema:
CSV Headers: ${JSON.stringify(headers)}

Target CRM Fields:
- created_at (convertible via 'new Date(created_at)')
- name (lead name)
- email (primary email address)
- country_code (e.g. '+91')
- mobile_without_country_code (main digits of the phone number)
- company (company name)
- city, state, country
- lead_owner
- crm_status (Must be EXACTLY: 'GOOD_LEAD_FOLLOW_UP', 'DID_NOT_CONNECT', 'BAD_LEAD', 'SALE_DONE', or '')
- crm_note (remarks, comments, plus any secondary emails/phones)
- data_source (Must be EXACTLY: 'leads_on_demand', 'meridian_tower', 'eden_park', 'varah_swamy', 'sarjapur_plots', or '')
- possession_time
- description

Rules:
1. Map source headers semantically to target fields.
2. If multiple emails or phones exist: Map the first to the primary field and append remaining values in crm_note as "Extra Email: ..." or "Extra Phone: ...".
3. Extract the country code (e.g., '+91' or '+1') into 'country_code' and place the remaining phone digits in 'mobile_without_country_code'.
4. Skip rows that have NEITHER email nor phone. Mark 'is_valid' to false, 'extracted' to null, and explain the 'reason'.

Respond ONLY with a valid JSON array of objects following this format:
[{
  "original_index": number (from '_row_index'),
  "is_valid": boolean,
  "reason": string (if invalid),
  "extracted": { ...CRM Fields... } or null
}]`;
  }

  async extractBatch(headers, rows, batchIndexOffset) {
    if (!this.geminiClient && !this.openaiClient) {
      return this.mockExtractBatch(headers, rows, batchIndexOffset);
    }

    try {
      const systemPrompt = this.generateSystemPrompt(headers);
      const userPrompt = `Batch records:\n${JSON.stringify(
        rows.map((row, idx) => ({ ...row, _row_index: batchIndexOffset + idx })),
        null,
        2
      )}`;

      if (this.geminiClient) {
        return await retryWithBackoff(() => this.extractWithGemini(systemPrompt, userPrompt));
      } else {
        return await retryWithBackoff(() => this.extractWithOpenAI(systemPrompt, userPrompt));
      }
    } catch (apiError) {
      console.error(`AI API failed: ${apiError.message}. Falling back to Heuristic Mode for this batch.`);
      return this.mockExtractBatch(headers, rows, batchIndexOffset);
    }
  }

  async extractWithGemini(systemPrompt, userPrompt) {
    const model = this.geminiClient.getGenerativeModel({
      model: process.env.GEMINI_MODEL || 'gemini-1.5-flash',
      generationConfig: { responseMimeType: 'application/json' },
    });

    const result = await model.generateContent({
      contents: [{ role: 'user', parts: [{ text: systemPrompt + '\n\n' + userPrompt }] }]
    });

    return this.parseJSONResponse(result.response.text());
  }

  async extractWithOpenAI(systemPrompt, userPrompt) {
    const completion = await this.openaiClient.chat.completions.create({
      model: process.env.OPENAI_MODEL || 'gpt-4o-mini',
      messages: [
        { role: 'system', content: systemPrompt },
        { role: 'user', content: userPrompt }
      ],
      response_format: { type: 'json_object' }
    });

    return this.parseJSONResponse(completion.choices[0].message.content || '[]');
  }

  parseJSONResponse(text) {
    const parsed = JSON.parse(text.trim());
    if (Array.isArray(parsed)) return parsed;
    for (const key of Object.keys(parsed)) {
      if (Array.isArray(parsed[key])) return parsed[key];
    }
    throw new Error('No JSON array found in LLM response');
  }

  // Pure JS Heuristic Mock mapper if no API keys are present
  mockExtractBatch(headers, rows, batchIndexOffset) {
    return rows.map((row, idx) => {
      const originalIndex = batchIndexOffset + idx;
      let name = '', email = '', phone = '', company = '', city = '', state = '', country = '';
      let status = '', notes = '', source = '', possession = '', desc = '', owner = '', dateVal = '';

      for (const [key, value] of Object.entries(row)) {
        const lowerKey = key.toLowerCase().replace(/[\s_-]/g, '');
        const valStr = String(value !== undefined && value !== null ? value : '').trim();

        if ((lowerKey.includes('name') && !lowerKey.includes('company') && !lowerKey.includes('owner') && !lowerKey.includes('agent')) || lowerKey === 'lead') {
          name = valStr;
        } else if (lowerKey.includes('email') || lowerKey.includes('mail')) {
          email = valStr;
        } else if (lowerKey.includes('phone') || lowerKey.includes('mobile') || lowerKey.includes('contact')) {
          phone = valStr;
        } else if (lowerKey.includes('company') || lowerKey.includes('org')) {
          company = valStr;
        } else if (lowerKey.includes('city')) {
          city = valStr;
        } else if (lowerKey.includes('state')) {
          state = valStr;
        } else if (lowerKey.includes('country')) {
          country = valStr;
        } else if (lowerKey.includes('status')) {
          status = valStr;
        } else if (lowerKey.includes('note') || lowerKey.includes('remark') || lowerKey.includes('comment')) {
          notes = valStr;
        } else if (lowerKey.includes('source')) {
          source = valStr;
        } else if (lowerKey.includes('possession')) {
          possession = valStr;
        } else if (lowerKey.includes('desc')) {
          desc = valStr;
        } else if (lowerKey.includes('owner')) {
          owner = valStr;
        } else if (lowerKey.includes('date') || lowerKey.includes('created')) {
          dateVal = valStr;
        }
      }

      // Map Statuses
      let crmStatus = '';
      const lowerStatus = status.toLowerCase();
      if (lowerStatus.includes('follow') || lowerStatus.includes('good')) crmStatus = 'GOOD_LEAD_FOLLOW_UP';
      else if (lowerStatus.includes('connect') || lowerStatus.includes('busy')) crmStatus = 'DID_NOT_CONNECT';
      else if (lowerStatus.includes('bad') || lowerStatus.includes('notinterest')) crmStatus = 'BAD_LEAD';
      else if (lowerStatus.includes('sale') || lowerStatus.includes('done') || lowerStatus.includes('won')) crmStatus = 'SALE_DONE';

      // Map Data Sources
      let dataSource = '';
      const lowerSource = source.toLowerCase().replace(/[\s_-]/g, '');
      if (lowerSource.includes('demand')) dataSource = 'leads_on_demand';
      else if (lowerSource.includes('meridian')) dataSource = 'meridian_tower';
      else if (lowerSource.includes('eden')) dataSource = 'eden_park';
      else if (lowerSource.includes('varah')) dataSource = 'varah_swamy';
      else if (lowerSource.includes('sarjapur')) dataSource = 'sarjapur_plots';

      // Split emails and phones
      let primaryEmail = email;
      let primaryPhone = phone;
      let extraNotes = '';

      if (email.includes(',')) {
        const emails = email.split(',').map(e => e.trim());
        primaryEmail = emails[0];
        extraNotes += `Extra Email: ${emails.slice(1).join(', ')}. `;
      }
      if (phone.includes(',')) {
        const phones = phone.split(',').map(p => p.trim());
        primaryPhone = phones[0];
        extraNotes += `Extra Phone: ${phones.slice(1).join(', ')}. `;
      }

      // Separate Country Code
      let countryCode = '';
      let mobileNumber = primaryPhone;
      if (primaryPhone.startsWith('+')) {
        const match = primaryPhone.match(/^(\+\d{1,3})\s*(.*)$/);
        if (match) {
          countryCode = match[1];
          mobileNumber = match[2].replace(/\D/g, '');
        }
      }

      const isValid = !!(primaryEmail || mobileNumber);
      const crmNote = [notes, extraNotes.trim()].filter(Boolean).join(' | ');

      return {
        original_index: originalIndex,
        is_valid: isValid,
        reason: isValid ? undefined : 'Row has neither email nor mobile phone number.',
        extracted: isValid ? {
          created_at: dateVal || new Date().toISOString().replace('T', ' ').substring(0, 19),
          name,
          email: primaryEmail,
          country_code: countryCode,
          mobile_without_country_code: mobileNumber,
          company,
          city,
          state,
          country,
          lead_owner: owner,
          crm_status: crmStatus,
          crm_note: crmNote || undefined,
          data_source: dataSource || undefined,
          possession_time: possession,
          description: desc
        } : null
      };
    });
  }
}

module.exports = AIService;
