/**
 * Lightweight zero-dependency valid PDF 1.4 generator for verified tax invoices & credit notes.
 */
function escapePdfText(str) {
  return String(str || '')
    .replace(/[^\x20-\x7E]/g, ' ')
    .replace(/\\/g, '\\\\')
    .replace(/\(/g, '\\(')
    .replace(/\)/g, '\\)');
}

export function generateInvoicePdfBuffer(invoice) {
  const lines = [
    `${invoice.businessName || 'KAVRON'} - TAX INVOICE / RECEIPT`,
    `----------------------------------------------------------------`,
    `Invoice No:       ${invoice.invoiceNumber}`,
    `Record Type:      ${invoice.recordType || 'TAX_INVOICE'}`,
    `Issue Date:       ${new Date(invoice.issuedAt || invoice.createdAt).toLocaleDateString()}`,
    `Payment Status:   ${invoice.paymentStatus} (${invoice.verificationSource || 'VERIFIED'})`,
    `----------------------------------------------------------------`,
    `Billed To:        ${invoice.customerName}`,
    `Customer Email:   ${invoice.customerEmail}`,
    `Project ID:       ${invoice.projectId}`,
    `Description:      ${invoice.description}`,
    `Gateway Ref / ID: ${invoice.gatewayRef || invoice.paymentId}`,
    `----------------------------------------------------------------`,
    `Base Amount:      INR ${Number(invoice.subtotalInr || invoice.amountInr).toLocaleString('en-IN')}`,
    `Applicable Tax:   INR ${Number(invoice.taxAmountInr || 0).toLocaleString('en-IN')} (${Number(invoice.taxPercent || 0)}% GST)`,
    `Total Paid:       INR ${Number(invoice.totalAmountInr || invoice.amountInr).toLocaleString('en-IN')}`,
    `Remaining Bal:    INR ${Number(invoice.remainingBalanceInr || 0).toLocaleString('en-IN')}`,
    `----------------------------------------------------------------`,
    `Business:         ${invoice.businessDetails || 'KAVRON Digital Solutions, India'}`,
    `Note: Computer-generated invoice issued exclusively for verified payment.`
  ];

  const streamOps = ['BT', '/F1 11 Tf', '50 750 Td', '16 TL'];
  lines.forEach((line, idx) => {
    const escaped = escapePdfText(line);
    if (idx === 0) {
      streamOps.push(`(${escaped}) Tj`);
    } else {
      streamOps.push(`T* (${escaped}) Tj`);
    }
  });
  streamOps.push('ET');
  const streamContent = streamOps.join('\n');

  const objects = [];
  const addObj = (body) => {
    objects.push(body);
    return objects.length;
  };

  addObj('<< /Type /Catalog /Pages 2 0 R >>');
  addObj('<< /Type /Pages /Kids [3 0 R] /Count 1 >>');
  addObj('<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Contents 4 0 R /Resources << /Font << /F1 5 0 R >> >> >>');
  addObj(`<< /Length ${Buffer.byteLength(streamContent, 'utf8')} >>\nstream\n${streamContent}\nendstream`);
  addObj('<< /Type /Font /Subtype /Type1 /BaseFont /Courier >>');

  let pdf = '%PDF-1.4\n';
  const offsets = [0];
  objects.forEach((body, idx) => {
    offsets.push(Buffer.byteLength(pdf, 'utf8'));
    pdf += `${idx + 1} 0 obj\n${body}\nendobj\n`;
  });

  const xrefOffset = Buffer.byteLength(pdf, 'utf8');
  pdf += `xref\n0 ${objects.length + 1}\n`;
  pdf += '0000000000 65535 f \n';
  for (let i = 1; i <= objects.length; i++) {
    pdf += `${String(offsets[i]).padStart(10, '0')} 00000 n \n`;
  }
  pdf += `trailer\n<< /Size ${objects.length + 1} /Root 1 0 R >>\nstartxref\n${xrefOffset}\n%%EOF\n`;
  return Buffer.from(pdf, 'utf8');
}
