const express = require('express');
const router = express.Router();
const PDFDocument = require('pdfkit');
const pool = require('../db');
const auth = require('../middleware/auth.middleware');
const path = require('path');

// 🌍 LANGUAGE
function getLang(req) {
  const h = req.headers['accept-language'] || '';
  if (h.startsWith('pl')) return 'pl';
  if (h.startsWith('uk')) return 'uk';
  return 'en';
}

const T = {
  en: {
    title: 'CARGO INSPECTION REPORT',
    company: 'Company',
    container: 'Container',
    date: 'Date',
    inspection: 'Inspection',
    gps: 'GPS',
    driver: 'Driver',
    email: 'Email',
    signature: 'Driver Signature',
    generated: 'Report generated for'
  },
  pl: {
    title: 'RAPORT INSPEKCJI',
    company: 'Firma',
    container: 'Kontener',
    date: 'Data',
    inspection: 'Inspekcja',
    gps: 'GPS',
    driver: 'Kierowca',
    email: 'Email',
    signature: 'Podpis kierowcy',
    generated: 'Raport wygenerowany dla'
  },
  uk: {
    title: 'ЗВІТ ІНСПЕКЦІЇ',
    company: 'Компанія',
    container: 'Контейнер',
    date: 'Дата',
    inspection: 'Інспекція',
    gps: 'GPS',
    driver: 'Водій',
    email: 'Email',
    signature: 'Підпис водія',
    generated: 'Звіт створено для'
  }
};

router.get('/:container', auth, async (req, res) => {
  try {
    const { container } = req.params;
    const companyId = req.companyId;

    const lang = getLang(req);
    const t = T[lang] || T.en;

    // 📦 DATA
    const result = await pool.query(
      `SELECT i.*, u.first_name, u.last_name, u.email
       FROM inspections i
       LEFT JOIN users u ON i.driver_id = u.id
       WHERE i.container = $1 AND i.company_id = $2
       ORDER BY i.created_at DESC`,
      [container, companyId]
    );

    if (!result.rows.length) {
      return res.status(404).send('No data');
    }

    const companyRes = await pool.query(
      `SELECT * FROM companies WHERE id = $1`,
      [companyId]
    );

    const company = companyRes.rows[0] || {};

    // 🔥 GROUP BY INSPECTION
    const grouped = {};
    result.rows.forEach(r => {
      if (!grouped[r.inspection_id]) grouped[r.inspection_id] = [];
      grouped[r.inspection_id].push(r);
    });

    const doc = new PDFDocument({ margin: 40 });

    res.setHeader('Content-Type', 'application/pdf');
    doc.pipe(res);

    // ================= HEADER =================
    doc.fontSize(20).text(t.title, { align: 'center' });

    doc.moveDown();

    doc.fontSize(11)
      .text(`${t.company}: ${company.name || 'N/A'}`)
      .text(`${t.container}: ${container}`)
      .text(`${t.date}: ${new Date().toLocaleString()}`);

    doc.moveDown();

    let y = doc.y;

    // ================= INSPECTIONS =================
    for (const id of Object.keys(grouped)) {

      const items = grouped[id];
      const first = items[0];

      const boxHeight = 140 + Math.ceil(items.length / 3) * 110;

      if (y + boxHeight > 750) {
        doc.addPage();
        y = 40;
      }

      // 🔲 BOX
      doc.roundedRect(40, y, 520, boxHeight, 6).stroke();

      // 🧾 HEADER
      doc.fontSize(12)
        .text(`${t.inspection}: ${id}`, 50, y + 10);

      doc.fontSize(10)
        .fillColor('#555')
        .text(`${t.date}: ${new Date(first.created_at).toLocaleString()}`, 50, y + 30)
        .text(`${t.gps}: ${first.location || 'N/A'}`, 50, y + 45);

      const driver = first.first_name
        ? `${first.first_name} ${first.last_name}`
        : 'Unknown';

      doc.text(`${t.driver}: ${driver}`, 50, y + 60)
         .text(`${t.email}: ${first.email || '-'}`, 50, y + 75);

      doc.fillColor('black');

      // 📸 GRID
      let imgX = 50;
      let imgY = y + 100;

      items.forEach((img, index) => {

        try {
          const imgPath = path.join(__dirname, '../../', img.file_path);

          doc.image(imgPath, imgX, imgY, {
            width: 150,
            height: 90
          });

          doc.fontSize(8)
             .fillColor('#666')
             .text(img.side, imgX, imgY + 95);

          doc.fillColor('black');

        } catch {
          doc.text('No image', imgX, imgY);
        }

        imgX += 170;

        if ((index + 1) % 3 === 0) {
          imgX = 50;
          imgY += 110;
        }
      });

      y += boxHeight + 20;
    }

// ================= SIGNATURE (ПІД ВСІМА РАМКАМИ) =================

let bottomY = y + 40;

// якщо не влазить — нова сторінка
if (bottomY > 700) {
  doc.addPage();
  bottomY = 60;
}

// лінія підпису
doc.moveTo(50, bottomY + 20)
   .lineTo(300, bottomY + 20)
   .stroke();

// текст підпису
doc.fontSize(10)
   .text(t.signature, 50, bottomY + 25);


// ================= FOOTER (ПІСЛЯ КОНТЕНТУ) =================

let footerY = bottomY + 80;

// якщо не влазить — нова сторінка
if (footerY > doc.page.height - 60) {
  doc.addPage();
  footerY = 60;
}

doc.fontSize(9)
   .fillColor('gray')
   .text(
     `${t.generated} ${company.name || 'company'} — CargoProof`,
     50,
     footerY,
     { align: 'center', width: 500 }
   );

doc.fillColor('black');

    doc.end();

  } catch (err) {
    console.error(err);
    res.status(500).send('PDF error');
  }
});

module.exports = router;