import puppeteer from 'puppeteer-core';
import dotenv from 'dotenv';

dotenv.config();

const sleep = (ms) => new Promise(r => setTimeout(r, ms));
const CURRENCY_RE = /^[A-Z]{3}\s?-?[\d,.]+$/;
const DATE_RE = /\b(Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec)[a-z]*\.? \d{1,2},? \d{4}|\d{4}-\d{2}-\d{2}|\d{1,2}\/\d{1,2}\/\d{4}/;

/**
 * Extrae los pagos de Upya CONTRATO POR CONTRATO (vista de detalle).
 *
 * 1. Inicia sesión en manage.upya.io
 * 2. Recorre todas las páginas de contracts-view y obtiene número de contrato + URL de detalle
 * 3. Visita cada detalle y extrae las filas que contienen un monto con moneda y una fecha
 *
 * @param {string} username
 * @param {string} password
 * @param {object} opts { limit, only: [contractNumbers], headless, onProgress }
 * @returns {Promise<{contracts: Array, errors: Array}>}
 */
export async function scrapeUpyaContractPayments(username, password, opts = {}) {
  const { limit = Infinity, only = null, onProgress = () => {} } = opts;
  const MAX_PAGES = parseInt(process.env.UPYA_SCRAPER_MAX_PAGES || '500', 10);
  const executablePath = process.env.CHROMIUM_PATH || '/usr/bin/chromium-browser';
  const errors = [];
  const out = [];

  const browser = await puppeteer.launch({
    executablePath,
    args: ['--no-sandbox', '--disable-setuid-sandbox', '--disable-dev-shm-usage', '--disable-gpu']
  });

  try {
    const page = await browser.newPage();
    await page.setViewport({ width: 1366, height: 900 });

    console.log('[UpyaPayments] Iniciando sesión...');
    await page.goto('https://manage.upya.io/login', { waitUntil: 'networkidle2' });
    await page.type('input[type="text"]', username);
    await page.type('input[type="password"]', password);
    await page.click('button[type="submit"]');
    await sleep(8000);
    if (page.url().includes('/login')) throw new Error('Login en Upya fallido (sigue en /login). Revisa credenciales.');

    // ---- 1. Listado de contratos (todas las páginas) ----
    await page.goto('https://manage.upya.io/contracts-view', { waitUntil: 'networkidle2', timeout: 60000 });
    await sleep(4000);

    const contractIndex = new Map(); // contractNumber -> { url, row }
    for (let pageNum = 1; pageNum <= MAX_PAGES; pageNum++) {
      const rows = await page.evaluate(() => {
        const grids = Array.from(document.querySelectorAll('div')).filter(d => d.children.length >= 2);
        if (!grids.length) return [];
        const best = grids.sort((a, b) => b.children.length - a.children.length)[0];
        return Array.from(best.children).map(row => {
          const cols = row.innerText.split('\n').map(t => t.trim()).filter(Boolean);
          const link = Array.from(row.querySelectorAll('a[href]')).find(a => a.href.includes('contract')) || row.querySelector('a[href]');
          return { cols, url: link ? link.href : null };
        });
      });

      let added = 0;
      for (const r of rows) {
        const num = r.cols.find(c => /^[A-Z0-9]{8,15}$/.test(c) && !/^\d+$/.test(c));
        if (!num || contractIndex.has(num)) continue;
        contractIndex.set(num, { url: r.url, row: r.cols });
        added++;
      }
      console.log(`[UpyaPayments] contracts-view página ${pageNum}: ${added} contratos nuevos (total ${contractIndex.size})`);
      // Indicador "page X / Y" de Upya
      const pg = await page.evaluate(() => {
        const m = document.body.innerText.match(/page (\d+) \/ (\d+)/i);
        return m ? { cur: +m[1], total: +m[2] } : null;
      });
      if (pg) console.log(`[UpyaPayments]   indicador Upya: página ${pg.cur} / ${pg.total}`);
      if (pg && pg.cur >= pg.total) break;
      if (!pg && added === 0 && pageNum > 1) break;

      // El control "siguiente" en Upya es un ícono <i class="fas fa-angle-right">
      const clicked = await page.evaluate(() => {
        const icon = document.querySelector('i.fa-angle-right');
        if (!icon) return false;
        (icon.closest('button, a, [role="button"]') || icon).click();
        return true;
      });
      if (!clicked) { console.warn('[UpyaPayments] No se encontró el control de página siguiente'); break; }
      await sleep(5000);
    }

    // ---- 2. Detalle por contrato ----
    let targets = Array.from(contractIndex.entries());
    if (only?.length) targets = targets.filter(([n]) => only.includes(n));
    targets = targets.slice(0, limit);

    let i = 0;
    for (const [contractNumber, info] of targets) {
      i++;
      onProgress(i, targets.length, contractNumber);
      const detailUrl = `https://manage.upya.io/contract/id=${encodeURIComponent(contractNumber)}`;
      const entry = { contractNumber, url: detailUrl, listRow: info.row, payments: [], summary: null, error: null };

      try {
        await page.goto(detailUrl, { waitUntil: 'networkidle2', timeout: 45000 });
        await sleep(3000);

        // Abrir la pestaña "Payments" dentro de "Lists"
        await page.evaluate(() => {
          const tab = Array.from(document.querySelectorAll('button, a, div, li, span'))
            .find(el => el.children.length === 0 && /^payments$/i.test(el.textContent.trim()));
          if (tab) tab.click();
        });
        await sleep(2500);

        const lines = await page.evaluate(() =>
          document.body.innerText.split('\n').map(t => t.trim()).filter(Boolean));

        // Resumen del contrato (para conciliar)
        const after = (label) => { const k = lines.indexOf(label); return k >= 0 ? lines[k + 1] : null; };
        entry.summary = {
          paid: lines.find(l => /^[A-Z]{3} [\d,.]+ paid$/.test(l)) || null,
          left: lines.find(l => /^[A-Z]{3} [\d,.]+ left$/.test(l)) || null,
          upfront: after('Upfront payment'),
          repayment: after('Repayment'),
          signingDate: after('Signing date')
        };

        // Lista: a partir de "Lists", patrón [PAYMENT?] fecha, monto, método, estado
        const start = lines.indexOf('Lists');
        const L = start >= 0 ? lines.slice(start) : lines;
        const AMT = /^[A-Z]{3}\s?-?[\d,.]+$/;
        const DT = /^(Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec)[a-z]*\.? \d{1,2}, \d{4}/;
        for (let k = 0; k < L.length - 1; k++) {
          if (DT.test(L[k]) && AMT.test(L[k + 1])) {
            const prev = L[k - 1] || '';
            // En la vista de eventos solo tomar los de categoría PAYMENT
            if (/^[A-Z_]{4,}$/.test(prev) && prev !== 'PAYMENT') continue;
            entry.payments.push([L[k], L[k + 1], L[k + 2] || '', L[k + 3] || '', prev]);
            k += 1;
          }
        }
      } catch (err) {
        entry.error = err.message;
        errors.push(entry);
      }
      out.push(entry);
    }


    return { contracts: out, errors };
  } finally {
    await browser.close();
  }
}

/** Convierte una fila cruda de pago del detalle a un objeto normalizado. */
export function parseDetailPaymentRow(cols, contractNumber) {
  const amountStr = cols.find(c => CURRENCY_RE.test(c)) || '';
  const [, currency = null] = amountStr.match(/^([A-Z]{3})/) || [];
  const amount = parseFloat(amountStr.replace(/[^0-9.-]+/g, '')) || 0;
  const dateStr = cols.find(c => DATE_RE.test(c)) || null;
  const d = dateStr ? new Date(dateStr) : null;
  const method = cols.find(c => /^(CASH|MOBILE_MONEY|CARD|BANK_TRANSFER|WEB|EXTERNAL|MANUAL|TRANSFER)$/i.test(c)) || null;
  const status = cols.find(c => /^(ACCEPTED|PENDING|REJECTED|COMPLETED|FAILED|CANCELLED|REVERSED)$/i.test(c)) || null;
  const transactionId = cols.find(c => /^\d{8,12}$/.test(c)) || null;
  return {
    contractNumber,
    transactionId,
    amount,
    currency,
    method: method ? method.toUpperCase() : null,
    status: status ? status.toUpperCase() : null,
    paymentDate: d && !isNaN(d) ? d : null,
    raw: cols
  };
}
