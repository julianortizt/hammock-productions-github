import PDFDocument from 'pdfkit';

export interface QuotePdfData {
  number: string;
  issuedAt: Date;
  validUntil?: string | null;
  currency: string;
  lineItems: Array<{ description: string; quantity: number; unitPrice: number }>;
  subtotal: number;
  taxPercent: number;
  taxes: number;
  total: number;
  terms?: string | null;
  organizationName: string;
  organizationTaxId?: string | null;
  organizationEmail?: string | null;
  artistName: string;
  eventName: string;
  eventDate: string;
  clientName: string;
  clientCompany?: string | null;
  clientEmail?: string | null;
}

function money(value: number, currency: string): string {
  return `${currency} ${value.toLocaleString('es-CO', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
}

/** Genera una cotización en PDF real (no una imagen de relleno). */
export function renderQuotePdf(data: QuotePdfData): Promise<Buffer> {
  return new Promise((resolve, reject) => {
    const doc = new PDFDocument({ size: 'A4', margin: 50 });
    const chunks: Buffer[] = [];
    doc.on('data', (chunk: Buffer) => chunks.push(chunk));
    doc.on('end', () => resolve(Buffer.concat(chunks)));
    doc.on('error', reject);

    doc.font('Helvetica-Bold').fontSize(20).fillColor('#1a1a1a').text(data.organizationName, { align: 'left' });
    doc.moveDown(0.2);
    doc.font('Helvetica').fontSize(9).fillColor('#555555');
    if (data.organizationTaxId) doc.text(`NIT / Tax ID: ${data.organizationTaxId}`);
    if (data.organizationEmail) doc.text(data.organizationEmail);
    doc.moveDown(1);

    doc.font('Helvetica-Bold').fontSize(15).fillColor('#1a1a1a').text(`Cotización ${data.number}`);
    doc.font('Helvetica').fontSize(10).fillColor('#333333');
    doc.text(`Fecha de emisión: ${data.issuedAt.toISOString().slice(0, 10)}`);
    if (data.validUntil) doc.text(`Válida hasta: ${data.validUntil}`);
    doc.moveDown(0.8);

    doc.font('Helvetica-Bold').fontSize(10).text('Cliente');
    doc.font('Helvetica').text(data.clientName);
    if (data.clientCompany) doc.text(data.clientCompany);
    if (data.clientEmail) doc.text(data.clientEmail);
    doc.moveDown(0.6);
    doc.font('Helvetica-Bold').text('Evento');
    doc.font('Helvetica').text(`${data.eventName} — ${data.eventDate}`);
    doc.text(`Artista: ${data.artistName}`);
    doc.moveDown(1);

    const tableTop = doc.y;
    const columns = [50, 300, 360, 440];
    doc.font('Helvetica-Bold').fontSize(9).fillColor('#1a1a1a');
    doc.text('Descripción', columns[0]!, tableTop);
    doc.text('Cant.', columns[1]!, tableTop, { width: 50, align: 'right' });
    doc.text('Valor unit.', columns[2]!, tableTop, { width: 70, align: 'right' });
    doc.text('Total', columns[3]!, tableTop, { width: 95, align: 'right' });
    doc.moveTo(50, tableTop + 14).lineTo(545, tableTop + 14).strokeColor('#cccccc').stroke();

    let y = tableTop + 22;
    doc.font('Helvetica').fontSize(9).fillColor('#333333');
    for (const item of data.lineItems) {
      const description = doc.text(item.description, columns[0]!, y, { width: 240 });
      doc.text(String(item.quantity), columns[1]!, y, { width: 50, align: 'right' });
      doc.text(money(item.unitPrice, data.currency), columns[2]!, y, { width: 70, align: 'right' });
      doc.text(money(item.quantity * item.unitPrice, data.currency), columns[3]!, y, { width: 95, align: 'right' });
      y = Math.max(y + 18, description.y + 14);
    }

    doc.moveTo(50, y + 4).lineTo(545, y + 4).strokeColor('#cccccc').stroke();
    y += 12;
    const totalsX = 360;
    doc.font('Helvetica').fontSize(9).fillColor('#333333');
    doc.text('Subtotal', totalsX, y, { width: 90, align: 'right' });
    doc.text(money(data.subtotal, data.currency), 450, y, { width: 95, align: 'right' });
    doc.text(`Impuestos (${data.taxPercent}%)`, totalsX, y + 16, { width: 90, align: 'right' });
    doc.text(money(data.taxes, data.currency), 450, y + 16, { width: 95, align: 'right' });
    doc.font('Helvetica-Bold').fontSize(10).text('Total', totalsX, y + 34, { width: 90, align: 'right' });
    doc.text(money(data.total, data.currency), 450, y + 34, { width: 95, align: 'right' });

    if (data.terms) {
      doc.moveDown(3);
      doc.font('Helvetica-Bold').fontSize(9).fillColor('#1a1a1a').text('Condiciones');
      doc.font('Helvetica').fontSize(8).fillColor('#555555').text(data.terms, { width: 495 });
    }

    doc
      .font('Helvetica')
      .fontSize(7)
      .fillColor('#999999')
      .text(
        'Documento generado por la plataforma Hammock Productions. Las cifras no incluyen impuestos distintos a los indicados. Cotización sujeta a contrato firmado.',
        50,
        760,
        { width: 495, align: 'center' },
      );

    doc.end();
  });
}
