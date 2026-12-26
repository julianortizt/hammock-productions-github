import PDFDocument from 'pdfkit';

export interface ContractPdfData {
  title: string;
  organizationName: string;
  artistName?: string;
  counterpartyName?: string;
  type: string;
  startDate?: string | null;
  endDate?: string | null;
  territory?: string | null;
  body: string;
  contractId: string;
}

/** Convierte el cuerpo contractual a PDF con numeración de páginas. */
export function renderContractPdf(data: ContractPdfData): Promise<Buffer> {
  return new Promise((resolve, reject) => {
    const doc = new PDFDocument({ size: 'A4', margin: 56, bufferPages: true });
    const chunks: Buffer[] = [];
    doc.on('data', (chunk: Buffer) => chunks.push(chunk));
    doc.on('end', () => resolve(Buffer.concat(chunks)));
    doc.on('error', reject);

    doc.font('Helvetica-Bold').fontSize(8).fillColor('#777777').text(data.organizationName.toUpperCase());
    doc.moveDown(0.5);
    doc.font('Helvetica-Bold').fontSize(16).fillColor('#111111').text(data.title);
    doc.moveDown(0.4);
    doc.font('Helvetica').fontSize(9).fillColor('#555555');
    doc.text(`Tipo: ${data.type}`);
    if (data.artistName) doc.text(`Artista: ${data.artistName}`);
    if (data.counterpartyName) doc.text(`Contraparte: ${data.counterpartyName}`);
    if (data.startDate || data.endDate) {
      doc.text(`Vigencia: ${data.startDate ?? '—'} a ${data.endDate ?? '—'}`);
    }
    if (data.territory) doc.text(`Territorio: ${data.territory}`);
    doc.text(`ID del contrato: ${data.contractId}`);
    doc.moveDown(1);
    doc.moveTo(56, doc.y).lineTo(539, doc.y).strokeColor('#dddddd').stroke();
    doc.moveDown(1);

    doc.font('Helvetica').fontSize(10).fillColor('#222222').text(data.body, {
      width: 483,
      align: 'justify',
      lineGap: 2,
    });

    const range = doc.bufferedPageRange();
    for (let i = range.start; i < range.start + range.count; i += 1) {
      doc.switchToPage(i);
      doc
        .font('Helvetica')
        .fontSize(7)
        .fillColor('#999999')
        .text(`Página ${i + 1} de ${range.count}`, 56, 800, { width: 483, align: 'center' });
    }
    doc.end();
  });
}
