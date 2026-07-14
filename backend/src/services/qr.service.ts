import QRCode from 'qrcode';
import archiver from 'archiver';
import sharp from 'sharp';
import fs from 'fs';
import path from 'path';
import { Pool } from 'pg';
import { config } from '../config/config';
import { AsskService } from './assk.service';

export class QrService {
  private asskService: AsskService;

  constructor(private db: Pool) {
    this.asskService = new AsskService(db);
  }

  private getFeedbackUrl(kioskId: string): string {
    const baseUrl = process.env.FRONTEND_URL || 'http://localhost:3001';
    return `${baseUrl}/feedback/submit?kiosk_id=${encodeURIComponent(kioskId)}`;
  }

  async generateForCenter(centerId: string, format: 'png' | 'base64' = 'png') {
    const center = await this.asskService.getCenterById(centerId);
    if (!center) throw new Error('ASSK center not found');

    const url = this.getFeedbackUrl(center.kiosk_id);
    const qrDir = path.join(config.upload.path, 'qr-codes');
    if (!fs.existsSync(qrDir)) {
      fs.mkdirSync(qrDir, { recursive: true });
    }

    const filename = `qr-${center.kiosk_id}.png`;
    const filePath = path.join(qrDir, filename);
    const publicUrl = `/static/qr-codes/${filename}`;

    await QRCode.toFile(filePath, url, {
      width: 400,
      margin: 2,
      color: { dark: '#1e3a5f', light: '#ffffff' },
    });

    // Bake the identifying details below the QR so a printed copy can be told
    // apart from every other kiosk's QR. If composition fails for any reason
    // (e.g. a font/SVG issue), keep the bare QR — generation must not break.
    try {
      const labeled = await this.composeLabeledQr(filePath, center);
      fs.writeFileSync(filePath, labeled);
    } catch (err) {
      console.error('QR label composition failed; using bare QR:', err);
    }

    await this.asskService.updateQrCode(centerId, publicUrl);

    if (format === 'base64') {
      const buffer = fs.readFileSync(filePath);
      return {
        center_id: centerId,
        kiosk_id: center.kiosk_id,
        url,
        qr_code_url: publicUrl,
        base64: `data:image/png;base64,${buffer.toString('base64')}`,
      };
    }

    return {
      center_id: centerId,
      kiosk_id: center.kiosk_id,
      url,
      qr_code_url: publicUrl,
      download_url: publicUrl,
    };
  }

  private xmlEscape(value: unknown): string {
    return String(value ?? '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&apos;');
  }

  /**
   * The QR label must always be in English, regardless of what script (or
   * corrupted bytes) the source record happens to hold — strip anything
   * that isn't printable ASCII, and fall back to "N/A" if nothing usable
   * remains (e.g. a Marathi-only name, or a value mangled to literal "?"s).
   */
  private toEnglishLabel(value: unknown): string {
    const raw = String(value ?? '').trim();
    if (!raw || /^\?+$/.test(raw)) return 'N/A';
    const asciiOnly = raw.replace(/[^\x20-\x7E]/g, '').trim();
    return asciiOnly || 'N/A';
  }

  /**
   * Compose a print-ready PNG: the QR on top, then the kiosk's identifying
   * details (Kiosk-Id, VLE Name, District, Taluka, Village/City) on separate
   * lines below it. Used so downloaded / printed QRs are distinguishable.
   */
  private async composeLabeledQr(qrFilePath: string, center: any): Promise<Buffer> {
    const qrSize = 400;
    const fields: Array<[string, string]> = [
      ['Kiosk-Id', this.toEnglishLabel(center.kiosk_id)],
      ['VLE Name', this.toEnglishLabel(center.vle_name)],
      ['District', this.toEnglishLabel(center.district_name)],
      ['Taluka', this.toEnglishLabel(center.taluka_name)],
      ['Village/City', this.toEnglishLabel(center.village_name)],
    ];

    const fontSize = 23;
    const lineHeight = 38;
    const padTop = 32;
    const padBottom = 24;
    const panelHeight = padTop + fields.length * lineHeight + padBottom;
    const totalHeight = qrSize + panelHeight;

    const textEls = fields
      .map(([label, value], i) => {
        const y = qrSize + padTop + i * lineHeight;
        return (
          `<text x="${qrSize / 2}" y="${y}" text-anchor="middle" ` +
          `font-family="Arial, Helvetica, sans-serif" font-size="${fontSize}" fill="#1e3a5f">` +
          `<tspan font-weight="bold">${this.xmlEscape(label)}:&#160;</tspan>` +
          `<tspan fill="#334155">${this.xmlEscape(value)}</tspan>` +
          `</text>`
        );
      })
      .join('');

    const svg =
      `<svg width="${qrSize}" height="${totalHeight}" xmlns="http://www.w3.org/2000/svg">` +
      `<rect width="${qrSize}" height="${totalHeight}" fill="#ffffff"/>` +
      `<line x1="24" y1="${qrSize + 6}" x2="${qrSize - 24}" y2="${qrSize + 6}" stroke="#e2e8f0" stroke-width="1"/>` +
      textEls +
      `</svg>`;

    const qrBuffer = fs.readFileSync(qrFilePath);
    return sharp(Buffer.from(svg))
      .composite([{ input: qrBuffer, top: 0, left: 0 }])
      .png()
      .toBuffer();
  }

  async generateBulk(centerIds: string[], format: 'png' | 'base64' = 'base64') {
    const results = [];
    for (const id of centerIds) {
      try {
        results.push(await this.generateForCenter(id, format));
      } catch (error: any) {
        results.push({ center_id: id, error: error.message });
      }
    }
    return results;
  }

  /**
   * Generate (or re-generate) the PNG for each center and bundle them into a
   * single in-memory ZIP buffer. Used by the "Download ZIP" action so an admin
   * can grab every QR for a District/Taluka/Village in one click.
   */
  async generateZip(centerIds: string[]): Promise<Buffer> {
    const qrDir = path.join(config.upload.path, 'qr-codes');
    const entries: Array<{ filePath: string; archiveName: string }> = [];

    for (const id of centerIds) {
      try {
        const result = await this.generateForCenter(id, 'png');
        const filename = `qr-${result.kiosk_id}.png`;
        entries.push({ filePath: path.join(qrDir, filename), archiveName: filename });
      } catch {
        // Skip centers that fail to generate; the rest still get zipped.
      }
    }

    return new Promise<Buffer>((resolve, reject) => {
      const archive = archiver('zip', { zlib: { level: 6 } });
      const chunks: Buffer[] = [];
      archive.on('data', (chunk: Buffer) => chunks.push(chunk));
      archive.on('end', () => resolve(Buffer.concat(chunks)));
      archive.on('error', reject);

      for (const entry of entries) {
        if (fs.existsSync(entry.filePath)) {
          archive.file(entry.filePath, { name: entry.archiveName });
        }
      }
      archive.finalize();
    });
  }

  async resolveKioskFromQrData(data: string) {
    try {
      const parsed = JSON.parse(data);
      if (parsed.kiosk_id) {
        return this.asskService.getCenterByKioskId(parsed.kiosk_id);
      }
      if (parsed.assk_center_id) {
        return this.asskService.getCenterById(parsed.assk_center_id);
      }
    } catch {
      // URL or plain kiosk id
      const kioskMatch = data.match(/kiosk_id=([^&]+)/);
      if (kioskMatch) {
        return this.asskService.getCenterByKioskId(decodeURIComponent(kioskMatch[1]));
      }
      return this.asskService.getCenterByKioskId(data.trim());
    }
    return null;
  }
}
