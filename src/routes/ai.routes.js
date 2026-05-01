const express = require('express');
const fs = require('fs');
const OpenAI = require('openai');
const pool = require('../db');

require('dotenv').config();

const router = express.Router();

const openai = new OpenAI({
  apiKey: process.env.OPENAI_API_KEY
});

// 🤖 Простий AI чек (DAMAGE / OK)
router.get('/:container', async (req, res) => {
  try {
    const { container } = req.params;
    const companyId = req.companyId;

    if (!companyId) {
      return res.status(400).json({ error: 'companyId missing' });
    }

    if (!container) {
      return res.status(400).json({ error: 'container is required' });
    }

    // 🔒 беремо тільки свою компанію
    const result = await pool.query(
      `SELECT * 
       FROM inspections 
       WHERE container = $1 
       AND company_id = $2
       ORDER BY created_at DESC`,
      [container, companyId]
    );

    const data = result.rows;

    if (data.length < 2) {
      return res.json({ error: 'Need 2 images' });
    }

    // беремо 2 останніх фото (будь-які)
    const img1 = data[1];
    const img2 = data[0];

    if (!fs.existsSync(img1.file_path) || !fs.existsSync(img2.file_path)) {
      return res.status(404).json({ error: 'File not found' });
    }

    const base64_1 = fs.readFileSync(img1.file_path, { encoding: 'base64' });
    const base64_2 = fs.readFileSync(img2.file_path, { encoding: 'base64' });

    const response = await openai.chat.completions.create({
      model: "gpt-4o-mini",
      messages: [
        {
          role: "user",
          content: [
            {
              type: "text",
              text: "Порівняй ці два фото контейнера. Ігноруй ракурс, освітлення та обрізку. Скажи тільки: чи є нові пошкодження (царапини, вм'ятини). Відповідь: DAMAGE або OK."
            },
            {
              type: "image_url",
              image_url: {
                url: `data:image/jpeg;base64,${base64_1}`
              }
            },
            {
              type: "image_url",
              image_url: {
                url: `data:image/jpeg;base64,${base64_2}`
              }
            }
          ]
        }
      ]
    });

    const resultText = response.choices?.[0]?.message?.content || 'No response';

    res.json({
      result: resultText
    });

  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'AI error' });
  }
});

module.exports = router;