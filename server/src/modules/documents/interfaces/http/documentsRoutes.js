// Documentos del backoffice: PDFs, envío por correo, sesiones de escaneo, importación y generación de contratos firmados.
// Puertos inyectados: `pool`, `upload` (multer), `signedDir`. Los lectores de Upya/SMTP se usan directamente (infraestructura).
import express from 'express';
import path from 'path';
import fs from 'fs';
import axios from 'axios';
import nodemailer from 'nodemailer';
import puppeteer from 'puppeteer';
import { createRequire } from 'module';
import { generateContractHTML, generateVoucherHTML } from '../../../../pdf-template.js';
import { paymentNumberLabel } from '../../../../services/paymentNumber.js';
import { validateContractImei } from '../../../../services/contractImei.js';
import { applyPlanToContract, refreshContractNextPayment, toDateOnly } from '../../../../services/nextPayment.js';

const require = createRequire(import.meta.url);
const PizZip = require('pizzip');
const Docxtemplater = require('docxtemplater');
const ImageModule = require('docxtemplater-image-module-free');

export const createDocumentsRouter = ({ pool, upload, signedDir }) => {
  const SIGNED_DIR = signedDir;
  const router = express.Router();
  router.post('/send-document', async (req, res) => {
    console.log('>>> Request: POST /api/backoffice/send-document', req.body);
    const { to, type, id, tenantId } = req.body;
    
    if (!process.env.EMAIL_USER || !process.env.EMAIL_PASS) {
      return res.status(500).json({ error: 'Configuración de email (EMAIL_USER/EMAIL_PASS) no encontrada' });
    }

    try {
      let pdfBuffer;
      let filename;

      const browser = await puppeteer.launch({ 
        executablePath: process.env.PUPPETEER_EXECUTABLE_PATH || undefined, 
        args: ['--no-sandbox', '--disable-setuid-sandbox'] 
      });
      const page = await browser.newPage();

      if (type === 'payment') {
        const [payments] = await pool.query(
          'SELECT p.*, c.name as client_name, c.client_number, ch.contract_number FROM payments p LEFT JOIN client_history c ON p.client_id = c.upya_id LEFT JOIN contract_history ch ON p.contract_id = ch.contract_number WHERE p.id = ? AND p.tenant_id = ?',
          [id, tenantId]
        );
        if (payments.length === 0) throw new Error('Pago no encontrado');
        const p = payments[0];
        const payNumber = await paymentNumberLabel(pool, tenantId, p);
        const html = generateVoucherHTML({
          clientName: p.client_name || '---', clientNumber: p.client_number || '---',
          amount: p.amount, method: p.method, status: p.status, paymentDate: p.payment_date,
          contractNumber: p.contract_id, transactionId: p.transaction_id || `P-${p.id}`, tenantName: 'Bantos', paymentNumber: payNumber
        });
        await page.setContent(html);
        pdfBuffer = await page.pdf({ format: 'A4', printBackground: true });
        filename = `Voucher_Pago_${id}.pdf`;
      } else {
        const [contracts] = await pool.query('SELECT * FROM contract_history WHERE upya_id = ? AND tenant_id = ?', [id, tenantId]);
        if (contracts.length === 0) throw new Error('Contrato no encontrado');
        const c = contracts[0];
        const html = generateContractHTML(c);
        await page.setContent(html);
        pdfBuffer = await page.pdf({ format: 'A4', printBackground: true });
        filename = `Contrato_${id}.pdf`;
      }

      await browser.close();

      let smtpConfig = {
        service: process.env.EMAIL_SERVICE || 'gmail',
        auth: { user: process.env.EMAIL_USER, pass: process.env.EMAIL_PASS }
      };
      let fromEmail = process.env.EMAIL_USER;

      try {
        const [settings] = await pool.query('SELECT smtp_host, smtp_port, smtp_user, smtp_pass, smtp_secure FROM tenant_settings WHERE tenant_id = ?', [tenantId]);
        if (settings.length > 0 && settings[0].smtp_host && settings[0].smtp_user && settings[0].smtp_pass) {
          smtpConfig = {
            host: settings[0].smtp_host,
            port: settings[0].smtp_port || 587,
            secure: settings[0].smtp_secure === 1,
            auth: { user: settings[0].smtp_user, pass: settings[0].smtp_pass }
          };
          fromEmail = settings[0].smtp_user;
        }
      } catch (err) {
        console.warn('Could not fetch tenant smtp settings, falling back to default', err.message);
      }

      const transporter = nodemailer.createTransport(smtpConfig);

      const mailOptions = {
        from: fromEmail,
        to,
        subject: `Se adjunta documento: ${type === 'payment' ? 'Voucher de Pago' : 'Contrato'}`,
        text: `Se adjunta documento: ${type === 'payment' ? 'Voucher de Pago' : 'Contrato'}.\nPuede visualizarlo en el archivo adjunto.`,
        attachments: [{ filename, content: pdfBuffer }]
      };

      await transporter.sendMail(mailOptions);
      res.json({ success: true });
    } catch (e) {
      console.error('Error enviando correo:', e);
      res.status(500).json({ error: e.message });
    }
  });

  router.post('/upload', upload.single('file'), (req, res) => {
    if (!req.file) return res.status(400).json({ error: 'No file uploaded' });
    const url = `https://bantos.cloud/datacenter-api/uploads/${req.file.filename}`;
    res.json({ success: true, url });
  });

  router.get('/payments/:id/pdf', async (req, res) => {
    const { id } = req.params;
    const { tenantId } = req.query;

    try {
      const [payments] = await pool.query(
        `SELECT p.*, c.name as client_name, c.client_number, ch.contract_number
         FROM payments p
         LEFT JOIN client_history c ON p.client_id = c.upya_id
         LEFT JOIN contract_history ch ON p.contract_id = ch.contract_number
         WHERE p.id = ? AND p.tenant_id = ?`,
        [id, tenantId]
      );

      if (payments.length === 0) return res.status(404).send('Payment not found');
      const p = payments[0];

      const browser = await puppeteer.launch({ 
        executablePath: process.env.PUPPETEER_EXECUTABLE_PATH || undefined,
        args: ['--no-sandbox', '--disable-setuid-sandbox'],
        headless: 'new'
      });
      const page = await browser.newPage();
      const payNumber = await paymentNumberLabel(pool, tenantId, p);
      const html = generateVoucherHTML({
        clientName: p.client_name || '---',
        clientNumber: p.client_number || '---',
        amount: p.amount,
        method: p.method,
        status: p.status,
        paymentDate: p.payment_date,
        contractNumber: p.contract_id,
        transactionId: p.transaction_id || `P-${p.id}`,
        tenantName: 'Play Cell',
        paymentNumber: payNumber
      });

      await page.setContent(html, { waitUntil: 'networkidle0' });
      const pdf = await page.pdf({ 
        format: 'A4', 
        printBackground: true,
        margin: { top: '10mm', right: '10mm', bottom: '10mm', left: '10mm' }
      });
      await browser.close();

      res.contentType('application/pdf');
      res.set('Content-Length', pdf.length);
      res.set('Content-Disposition', 'inline; filename="voucher.pdf"');
      res.end(pdf);
    } catch (err) {
      console.error(err);
      res.status(500).send('Error generating PDF');
    }
  });

  router.get('/contracts/:id/pdf', async (req, res) => {
    const { id } = req.params;
    const tenantId = req.query.tenantId || 'c-romel';
    
    try {
      // 1. Obtener datos básicos de la DB
      const [rows] = await pool.query(
        `SELECT ch.*, cl.name, cl.email, cl.client_number as cn, cl.upya_id as cid
         FROM contract_history ch 
         LEFT JOIN client_history cl ON (ch.client_id = cl.upya_id OR (ch.client_number = cl.client_number AND ch.client_number IS NOT NULL)) 
         AND ch.tenant_id = cl.tenant_id
         WHERE ch.upya_id = ? AND ch.tenant_id = ?`,
        [id, tenantId]
      );

      if (rows.length === 0) return res.status(404).send('Contrato no encontrado');
      const con = rows[0];
      console.log(`[PDF] Generating for contract: ${con.contract_number} (upya_id: ${id})`);

      // 2. Intentar enriquecer con datos frescos de Upya (especialmente assets e info de perfil)
      let upyaData = {};
      try {
        const upyaSearch = await axios.post('https://data.upya.io/data/search/contracts', 
          { query: { _id: id }, limit: 1 },
          { auth: { username: process.env.UPYA_USER, password: process.env.UPYA_PASS } }
        );
        upyaData = upyaSearch.data?.[0] || {};
      } catch (err) {
        console.warn('[PDF] No se pudo obtener data extra de Upya:', err.message);
      }

      let asset = {};
      try {
        // 2. Obtener lista de assets e identificar el vinculado a este contrato
        const assetList = await axios.post('https://data.upya.io/data/search/assets', 
          { query: {}, limit: 1000 },
          { auth: { username: process.env.UPYA_USER, password: process.env.UPYA_PASS } }
        );
        
        console.log(`[PDF] Total assets in Upya: ${assetList.data?.length || 0}`);

        // Buscar por número de contrato o por número de cliente
        asset = assetList.data.find(a => {
          const matchContract = a.contract?.contractNumber === con.contract_number && con.contract_number;
          const matchClient = a.ownedBy?.clientNumber === con.cn && con.cn;
          return matchContract || matchClient;
        }) || {};
        
        if (asset.serialNumber) {
          console.log(`[PDF] Match found: SN=${asset.serialNumber}, IMEI=${asset.paygNumber}`);
        } else {
          console.log(`[PDF] No asset match found for contract ${con.contract_number} or client ${con.cn}`);
        }
      } catch (err) {
        console.warn('[PDF] Error buscando assets:', err.message);
      }

      const client = upyaData.client || {};
      const profile = client.profile || {};
      const product = upyaData.product || {};
      const pricing = upyaData.pricingSchedule || {};

      const data = {
        fullName: con.name || `${profile.firstName || ''} ${profile.lastName || ''}`.trim(),
        address: `${profile.address || ''}, ${profile.city || ''}`.trim(),
        phoneNumber: client.contact?.mobile || '',
        personId: profile.gvtId || '',
        brand: product.name?.split(' ')[0] || 'Play Cell',
        model: con.product_name || product.name || 'Generic Model',
        imei: asset.paygNumber || asset.imei1 || '123456789012345',
        serialNumber: asset.serialNumber || `SN-${Math.floor(Math.random() * 1000000).toString().padStart(6, '0')}`,
        paygNumber: asset.paygNumber || '123456789012345',
        upfrontpayment: pricing.upfrontPayment || con.paid_value || 0,
        totalcost: con.total_value || upyaData.totalCost || 0,
        terms: con.deal_name || upyaData.dealName || '',
        repayment: pricing.recurrentPayment ? `$${pricing.recurrentPayment} ${pricing.freq === 30 ? 'Mensual' : 'cada ' + pricing.freq + ' días'}` : 'Según calendario',
        signature: con.signature_image || con.signature_data,
        date: con.created_at_upya || con.synced_at
      };

      // 3. Generar HTML
      const html = generateContractHTML(data);

      // 4. Usar Puppeteer para generar PDF
      const browser = await puppeteer.launch({ 
        executablePath: process.env.PUPPETEER_EXECUTABLE_PATH || undefined,
        args: ['--no-sandbox', '--disable-setuid-sandbox'],
        headless: 'new'
      });
      const page = await browser.newPage();
      await page.setContent(html, { waitUntil: 'networkidle0' });
      const pdf = await page.pdf({ 
        format: 'A4', 
        margin: { top: '15mm', right: '15mm', bottom: '15mm', left: '15mm' },
        printBackground: true
      });
      await browser.close();

      res.contentType('application/pdf');
      res.setHeader('Content-Disposition', 'inline; filename="contrato.pdf"');
      res.send(Buffer.from(pdf));

    } catch (e) {
      console.error('[PDF Error]:', e);
      res.status(500).send(e.message);
    }
  });

  // Scan sessions memory store
  const scanSessions = new Map();

  router.post('/scan-session/create', (req, res) => {
    const { clientName, tenantId } = req.body;
    const sessionId = `SCAN-${Date.now()}-${Math.random().toString(36).substring(2, 7)}`;
    const sessionData = {
      sessionId,
      clientName: clientName || 'Cliente',
      tenantId: tenantId || 'c-romel',
      idFront: null,
      proofAddress: null,
      selfie: null,
      createdAt: Date.now()
    };
    scanSessions.set(sessionId, sessionData);
    res.json({ success: true, sessionId, session: sessionData });
  });

  router.get('/scan-session/:sessionId', (req, res) => {
    const { sessionId } = req.params;
    const sessionData = scanSessions.get(sessionId);
    if (!sessionData) {
      return res.status(404).json({ error: 'Sesión no encontrada o expirada' });
    }
    res.json({ success: true, session: sessionData });
  });

  router.post('/scan-session/:sessionId/upload', (req, res) => {
    const { sessionId } = req.params;
    const { field, image } = req.body;
    const sessionData = scanSessions.get(sessionId);
    if (!sessionData) {
      return res.status(404).json({ error: 'Sesión no encontrada o expirada' });
    }

    if (field === 'idFront') {
      sessionData.idFront = image;
    } else if (field === 'proofAddress') {
      sessionData.proofAddress = image;
    } else if (field === 'selfie') {
      sessionData.selfie = image;
    }

    scanSessions.set(sessionId, sessionData);
    res.json({ success: true, session: sessionData });
  });

  router.post('/contracts/import-and-sign', upload.single('file'), async (req, res) => {
    try {
      const { client_id, signatureData, client_name, email, tenantId } = req.body;
      const file = req.file;

      if (!file || !signatureData) {
        return res.status(400).json({ error: 'Archivo y firma son requeridos.' });
      }

      const id = `CTR-IMP-${Date.now()}`;
      const signatureBase64 = signatureData.replace(/^data:image\/\w+;base64,/, "");
      const signatureBuffer = Buffer.from(signatureBase64, 'base64');
      const signaturePath = path.join(SIGNED_DIR, `sig-${Date.now()}.png`);
      fs.writeFileSync(signaturePath, signatureBuffer);

      let outputPath = '';
      let outputFilename = '';

      if (file.mimetype === 'application/vnd.openxmlformats-officedocument.wordprocessingml.document') {
        // Proceso para DOCX usando docxtemplater
        const content = fs.readFileSync(file.path, 'binary');
        const zip = new PizZip(content);

        const opts = {
          centered: false,
          getImage: (tagValue) => fs.readFileSync(tagValue),
          getSize: () => [200, 100]
        };

        const doc = new Docxtemplater(zip, {
          modules: [new ImageModule(opts)]
        });

        doc.setData({
          signature: signaturePath,
          clientName: client_name || 'Cliente',
          date: new Date().toLocaleDateString()
        });

        doc.render();

        const buf = doc.getZip().generate({ type: 'nodebuffer' });
        outputFilename = `CONTRATO_FIRMADO_${Date.now()}.docx`;
        outputPath = path.join(SIGNED_DIR, outputFilename);
        fs.writeFileSync(outputPath, buf);
      } else {
        outputFilename = `CONTRATO_IMPORTADO_${Date.now()}_${file.originalname}`;
        outputPath = path.join(SIGNED_DIR, outputFilename);
        fs.copyFileSync(file.path, outputPath);
      }

      // Guardar en DB con tenantId
      await pool.query(
        'INSERT INTO contract_history (upya_id, tenant_id, contract_number, client_id, product_name, deal_name, total_value, paid_value, status, signature_image, created_by_user_id, org_id) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)',
        [id, tenantId, outputFilename, client_id || null, 'Documento Importado', 'Importación Directa', 0, 0, 'FIRMADO', signatureData, req.body.userId || null, req.body.orgId || null]
      );

      // Enviar Email si hay correo
      if (email) {
        let smtpConfig = {
          service: process.env.EMAIL_SERVICE || 'gmail',
          auth: { user: process.env.EMAIL_USER, pass: process.env.EMAIL_PASS }
        };
        let fromEmail = process.env.EMAIL_USER;

        try {
          const [settings] = await pool.query('SELECT smtp_host, smtp_port, smtp_user, smtp_pass, smtp_secure FROM tenant_settings WHERE tenant_id = ?', [tenantId]);
          if (settings.length > 0 && settings[0].smtp_host && settings[0].smtp_user && settings[0].smtp_pass) {
            smtpConfig = {
              host: settings[0].smtp_host,
              port: settings[0].smtp_port || 587,
              secure: settings[0].smtp_secure === 1,
              auth: { user: settings[0].smtp_user, pass: settings[0].smtp_pass }
            };
            fromEmail = settings[0].smtp_user;
          }
        } catch (err) {
          console.warn('Could not fetch tenant smtp settings, falling back to default', err.message);
        }

        if (smtpConfig.auth?.user) {
          const transporter = nodemailer.createTransport(smtpConfig);

          const mailOptions = {
            from: fromEmail,
            to: email,
            subject: 'Tu Contrato Firmado de Bantos',
            text: `Hola ${client_name || 'Cliente'},\n\nAdjunto encontrarás tu contrato firmado.\n\nSaludos,\nEquipo Bantos.`,
            attachments: [{ filename: outputFilename, path: outputPath }]
          };

          await transporter.sendMail(mailOptions);
        }
      }

      res.json({ success: true, id, filename: outputFilename });
    } catch (error) {
      console.error('Error en importación y firma:', error);
      res.status(500).json({ error: error.message });
    }
  });

  router.post('/contracts/generate-and-sign', async (req, res) => {
    try {
      const { contractData, signatureData, tenantId } = req.body;

      // 0. El IMEI es obligatorio: garantiza la vinculación IMEI <-> contrato desde el alta
      let contractImei;
      try {
        contractImei = await validateContractImei(
          pool, tenantId,
          contractData?.imei || contractData?.serial_number || contractData?.serialNumber,
          { required: true, excludeIds: [contractData?.upya_id], clientNumber: contractData?.client_number }
        );
      } catch (vErr) { return res.status(vErr.status || 400).json({ error: vErr.message }); }
      
      // 1. Save signature
      const signatureBase64 = signatureData.replace(/^data:image\/\w+;base64,/, "");
      const signatureBuffer = Buffer.from(signatureBase64, 'base64');
      const signaturePath = path.join(SIGNED_DIR, `sig-${Date.now()}.png`);
      fs.writeFileSync(signaturePath, signatureBuffer);

      // 2. Load default template
      const templatePath = path.join(process.cwd(), 'contracts', 'template.docx');
      if (!fs.existsSync(templatePath)) {
        return res.status(404).json({ error: 'Plantilla base no encontrada en /contracts/template.docx' });
      }

      const content = fs.readFileSync(templatePath, 'binary');
      const zip = new PizZip(content);
      const opts = {
        centered: false,
        getImage: (tagValue) => fs.readFileSync(tagValue),
        getSize: () => [200, 100]
      };

      const doc = new Docxtemplater(zip, {
        modules: [new ImageModule(opts)]
      });

      // 3. Render data from manual form
      doc.render({
        signature: signaturePath,
        clientName: contractData.client_name || 'Cliente',
        productName: contractData.product_name || 'N/A',
        dealName: contractData.deal_name || 'N/A',
        totalValue: contractData.total_value || 0,
        date: new Date().toLocaleDateString(),
        contractId: contractData.upya_id || 'N/A'
      });

      const buf = doc.getZip().generate({ type: 'nodebuffer' });
      const outputFilename = `CONTRATO_GENERADO_${Date.now()}.docx`;
      const outputPath = path.join(SIGNED_DIR, outputFilename);
      fs.writeFileSync(outputPath, buf);

      // 4. Update/Save Client and Contract in DB with tenantId
      const upya_id = contractData.upya_id || `CTR-GEN-${Date.now()}`;
      const userId = req.body.userId || null;
      const orgId = req.body.orgId || null;
      const clientNumber = contractData.client_number || `C-${Date.now()}`;
      const clientId = contractData.client_id || `CLI-${Date.now()}`;

      // Upsert Client
      await pool.query(
        `INSERT INTO client_history 
         (upya_id, client_number, tenant_id, name, phone, reference_contact, entity, client_id_front, client_proof_address, client_selfie, external_id, signing_date)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, NOW())
         ON DUPLICATE KEY UPDATE 
         name=VALUES(name), phone=VALUES(phone), reference_contact=VALUES(reference_contact), client_id_front=VALUES(client_id_front), client_proof_address=VALUES(client_proof_address), client_selfie=VALUES(client_selfie), external_id=COALESCE(VALUES(external_id), external_id)`,
         [clientId, clientNumber, tenantId, contractData.client_name || 'Cliente', contractData.phone || '', contractData.referenceName || '', contractData.idType || '', contractData.idFront || null, contractData.proofAddress || null, contractData.selfie || null, contractData.document_number || null]
      );

      await pool.query(
        `INSERT INTO contract_history 
         (upya_id, tenant_id, contract_number, client_id, client_number, product_name, deal_name, total_value, paid_value, status, signature_image, created_by_user_id, org_id, imei, document_number, id_type) 
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?) 
         ON DUPLICATE KEY UPDATE 
         imei=COALESCE(VALUES(imei), imei), document_number=COALESCE(VALUES(document_number), document_number), id_type=COALESCE(VALUES(id_type), id_type), contract_number=VALUES(contract_number), status=VALUES(status), signature_image=VALUES(signature_image),
         client_id=VALUES(client_id), client_number=VALUES(client_number), product_name=VALUES(product_name), deal_name=VALUES(deal_name),
         total_value=VALUES(total_value), paid_value=VALUES(paid_value)`,
        [upya_id, tenantId, contractData.contract_number || outputFilename, clientId, clientNumber, contractData.product_name || null, contractData.deal_name || null, contractData.total_value || 0, contractData.paid_value || 0, 'FIRMADO', signatureData, userId, orgId, contractImei, contractData.document_number || null, contractData.idType || null]
      );

      try {
        await pool.query('UPDATE contract_history SET registration_date = COALESCE(registration_date, ?) WHERE upya_id = ? AND tenant_id = ?', [toDateOnly(new Date()), upya_id, tenantId]);
        await applyPlanToContract(pool, tenantId, upya_id, { planName: contractData.deal_name });
        await refreshContractNextPayment(pool, tenantId, upya_id);
      } catch (pErr) { console.error('Error calculando plan/pr\u00f3ximo pago del contrato generado:', pErr.message); }

      res.json({ success: true, id: upya_id, filename: outputFilename, client_id: clientId });
    } catch (error) {
      console.error('Error generando contrato:', error);
      res.status(500).json({ error: error.message });
    }
  });

  return router;
};
