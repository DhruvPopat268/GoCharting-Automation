const ExcelJS = require('exceljs');
const path = require('path');
const fs = require('fs');

const EXPORTS_DIR = path.join(__dirname, '..', 'exports');

function getTimestamp() {
  return new Date().toISOString().replace('T', '_').replace(/:/g, '-').split('.')[0];
}

async function generateExcel(allRows) {
  if (!fs.existsSync(EXPORTS_DIR)) fs.mkdirSync(EXPORTS_DIR, { recursive: true });

  const filename = `footprint_${getTimestamp()}.xlsx`;
  const filepath = path.join(EXPORTS_DIR, filename);

  const workbook = new ExcelJS.Workbook();
  workbook.creator = 'GoCharting Exporter';
  workbook.created = new Date();

  const sheet = workbook.addWorksheet('FootprintData');

  // Define columns
  sheet.columns = [
    { header: 'Candle_Time', key: 'Candle_Time', width: 20 },
    { header: 'Bid_Volume',  key: 'Bid_Volume',  width: 12 },
    { header: 'Ask_Volume',  key: 'Ask_Volume',  width: 12 },
  ];

  // Style header row
  sheet.getRow(1).eachCell(cell => {
    cell.font = { bold: true, color: { argb: 'FFFFFFFF' } };
    cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF2E4057' } };
    cell.alignment = { horizontal: 'center' };
    cell.border = {
      bottom: { style: 'medium', color: { argb: 'FF2E4057' } },
    };
  });

  // Add all rows
  allRows.forEach(row => sheet.addRow(row));

  // Alternate row colors for readability
  for (let i = 2; i <= allRows.length + 1; i++) {
    const fill = i % 2 === 0
      ? { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFF5F7FA' } }
      : { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFFFFFFF' } };
    sheet.getRow(i).eachCell(cell => { cell.fill = fill; });
  }

  // Freeze header row
  sheet.views = [{ state: 'frozen', ySplit: 1 }];

  // Auto filter
  sheet.autoFilter = {
    from: { row: 1, column: 1 },
    to: { row: 1, column: 3 },
  };

  await workbook.xlsx.writeFile(filepath);
  console.log(`[Excel] Generated: ${filename} (${allRows.length} rows)`);

  return { filename, filepath };
}

module.exports = { generateExcel };
