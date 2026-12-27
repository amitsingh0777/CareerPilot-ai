export function pdf() {
  let data = "%PDF-1.4\n";
  const text =
    "BT /F1 14 Tf 50 700 Td (Alex built React apps with JavaScript and Git) Tj ET";
  let xref = "xref\n0 6\n0000000000 65535 f \n";
  const objects = [
    "<< /Type /Catalog /Pages 2 0 R >>",
    "<< /Type /Pages /Kids [3 0 R] /Count 1 >>",
    "<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Resources << /Font << /F1 4 0 R >> >> /Contents 5 0 R >>",
    "<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>",
    "<< /Length " + text.length + " >>\nstream\n" + text + "\nendstream",
  ];
  objects.forEach((obj, i) => {
    xref += String(data.length).padStart(10, "0") + " 00000 n \n";
    data += i + 1 + " 0 obj\n" + obj + "\nendobj\n";
  });
  return Buffer.from(
    data +
      xref +
      "trailer\n<< /Root 1 0 R /Size 6 >>\nstartxref\n" +
      data.length +
      "\n%%EOF",
  );
}
