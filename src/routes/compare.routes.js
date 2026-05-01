const express = require('express');
const router = express.Router();
const pool = require('../db');
const fs = require('fs');
const path = require('path');
const OpenAI = require('openai');

require('dotenv').config();

const openai = new OpenAI({
  apiKey: process.env.OPENAI_API_KEY
});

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

    // 🔒 ВАЖЛИВО: додаємо company_id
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
      return res.json({ error: "Need at least 2 images" });
    }

    // 📦 групування по сторонах
    const bySide = {};

    data.forEach(item => {
      if (!bySide[item.side]) {
        bySide[item.side] = [];
      }
      bySide[item.side].push(item);
    });

    let results = [];

    for (const side of Object.keys(bySide)) {

      if (bySide[side].length < 2) continue;

      // беремо 2 останніх фото
      const [img1, img2] = bySide[side];

      // 🔥 file_path вже повний (не треба __dirname)
      const imgPath1 = img1.file_path;
      const imgPath2 = img2.file_path;

      // 🛑 перевірка існування файлів
      if (!fs.existsSync(imgPath1) || !fs.existsSync(imgPath2)) {
        console.warn('File missing:', imgPath1, imgPath2);
        continue;
      }

      const base64_1 = fs.readFileSync(imgPath1, { encoding: 'base64' });
      const base64_2 = fs.readFileSync(imgPath2, { encoding: 'base64' });

      // 🤖 AI запит
      const response = await openai.chat.completions.create({
        model: "gpt-4o-mini",
        messages: [
          {
            role: "user",
            content: [
              {
                type: "text",
                text: `Порівняй ці два фото контейнера (${side} сторона).
Скажи:
1) Чи є нові пошкодження
2) Якщо є — які саме (царапини, вмятини, іржа)
3) Ігноруй різний ракурс і освітлення
Відповідай коротко.`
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

      const aiText = response.choices?.[0]?.message?.content || "No response";

      results.push({
        side,
        result: aiText
      });
    }

    if (results.length === 0) {
      return res.json({ error: "No comparable sides" });
    }

    res.json({
      success: true,
      results
    });

  } catch (error) {
    console.error(error);
    res.status(500).json({ error: "AI server error" });
  }
});

module.exports = router;