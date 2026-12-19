/**
 * Authentic messy Indian prescription canvas renderer + bounding-box cropper.
 * Supports: handwritten clinic slip, faded thermal print, low-light phone photo, multi-page PDF.
 */

const CANVAS_W = 780;
const CANVAS_H = 560;

export function renderPrescriptionCanvas(canvas, rx, page = 0, highlightedItemId = null) {
  if (!canvas || !rx) return;
  canvas.width = CANVAS_W;
  canvas.height = CANVAS_H;
  const ctx = canvas.getContext('2d');

  // If user uploaded their own image, draw it with bounding-box overlays
  if (rx.uploadedDataUrl) {
    const img = new Image();
    img.onload = () => {
      ctx.fillStyle = '#f8f7f2';
      ctx.fillRect(0, 0, CANVAS_W, CANVAS_H);
      const scale = Math.min(CANVAS_W / img.width, CANVAS_H / img.height);
      const dw = img.width * scale;
      const dh = img.height * scale;
      ctx.drawImage(img, (CANVAS_W - dw) / 2, (CANVAS_H - dh) / 2, dw, dh);
      drawOverlays(ctx, rx, page, highlightedItemId);
    };
    img.src = rx.uploadedDataUrl;
    return;
  }

  // Paper style by document type
  if (rx.docType === 'thermal') {
    const grad = ctx.createLinearGradient(0, 0, CANVAS_W, CANVAS_H);
    grad.addColorStop(0, '#f3f1ea');
    grad.addColorStop(0.5, '#e6e4dd');
    grad.addColorStop(1, '#dedbd2');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, CANVAS_W, CANVAS_H);
  } else if (rx.docType === 'phone_photo') {
    const grad = ctx.createRadialGradient(240, 220, 60, 420, 300, 560);
    grad.addColorStop(0, '#f6efe0');
    grad.addColorStop(0.7, '#d8cfb9');
    grad.addColorStop(1, '#b6ac97');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, CANVAS_W, CANVAS_H);
  } else if (rx.docType === 'pdf') {
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, CANVAS_W, CANVAS_H);
  } else {
    // Classic slightly warm clinic pad
    ctx.fillStyle = '#fcfaf2';
    ctx.fillRect(0, 0, CANVAS_W, CANVAS_H);
    // Faint horizontal ruling
    ctx.strokeStyle = 'rgba(130, 155, 175, 0.14)';
    ctx.lineWidth = 1;
    for (let y = 175; y < 530; y += 34) {
      ctx.beginPath();
      ctx.moveTo(40, y);
      ctx.lineTo(CANVAS_W - 40, y);
      ctx.stroke();
    }
    // Fold crease glare line
    const fold = ctx.createLinearGradient(0, 315, 0, 360);
    fold.addColorStop(0, 'rgba(0,0,0,0)');
    fold.addColorStop(0.5, 'rgba(255,255,255,0.65)');
    fold.addColorStop(1, 'rgba(0,0,0,0.04)');
    ctx.fillStyle = fold;
    ctx.fillRect(0, 315, CANVAS_W, 45);
  }

  // Slight tilt for phone photo
  ctx.save();
  if (rx.docType === 'phone_photo') {
    ctx.translate(CANVAS_W / 2, CANVAS_H / 2);
    ctx.rotate(-0.018);
    ctx.translate(-CANVAS_W / 2, -CANVAS_H / 2);
  }

  // Clinic letterhead
  const inkHeader = rx.docType === 'thermal' ? '#4a4f52' : rx.docType === 'pdf' ? '#0f5c52' : '#183b63';
  ctx.fillStyle = inkHeader;
  ctx.font = rx.docType === 'thermal' ? '600 22px "JetBrains Mono", monospace' : '700 26px "Plus Jakarta Sans", sans-serif';
  ctx.fillText(rx.clinicName || 'Clinic Prescription', 48, 62);

  ctx.fillStyle = rx.docType === 'thermal' ? '#6c7072' : '#536270';
  ctx.font = '500 13px "Inter", sans-serif';
  ctx.fillText(`Reg No: ${rx.regNo || 'WBMC-XXXX'}   ·   Date: ${rx.dateLabel || ''}   ·   Patient: ${rx.patientAge || ''}`, 48, 88);

  if (rx.pages > 1) {
    ctx.fillStyle = '#0f5c52';
    ctx.font = '700 12px "JetBrains Mono", monospace';
    ctx.fillText(`PAGE ${page + 1} OF ${rx.pages}`, CANVAS_W - 155, 62);
  }

  // Header divider
  ctx.strokeStyle = inkHeader;
  ctx.globalAlpha = rx.docType === 'thermal' ? 0.35 : 0.7;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(48, 108);
  ctx.lineTo(CANVAS_W - 48, 108);
  ctx.stroke();
  ctx.globalAlpha = 1;

  // Clinical note
  ctx.fillStyle = rx.docType === 'thermal' ? 'rgba(65,68,70,0.68)' : '#44505c';
  ctx.font = 'italic 13px Georgia, serif';
  ctx.fillText(`C/O & Notes: ${rx.rawNotes || ''}`, 48, 138);

  // Big Rx glyph
  ctx.fillStyle = inkHeader;
  ctx.font = 'italic 700 44px Georgia, serif';
  ctx.fillText('Rx', 48, 200);

  // Draw page items
  const pageItems = (rx.items || []).filter((it) => (it.bbox?.page || 0) === page);
  for (const item of pageItems) {
    const b = item.bbox || { x: 58, y: 240, w: 640, h: 66 };
    if (rx.docType === 'handwritten') {
      ctx.fillStyle = item.uncertainty === 'critical' ? 'rgba(22, 46, 104, 0.72)' : 'rgba(20, 48, 110, 0.88)';
      ctx.font = 'italic 600 24px "Segoe Print", "Bradley Hand", Georgia, serif';
      ctx.fillText(item.rawText, b.x + 14, b.y + 42);
      // Slight doctor underline scribble
      ctx.strokeStyle = 'rgba(20,48,110,0.22)';
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.moveTo(b.x + 12, b.y + 52);
      ctx.lineTo(b.x + Math.min(b.w - 40, 290), b.y + 50);
      ctx.stroke();
    } else if (rx.docType === 'thermal') {
      ctx.fillStyle = item.confidence < 0.75 ? 'rgba(55,58,60,0.52)' : 'rgba(42,45,48,0.74)';
      ctx.font = '500 20px "JetBrains Mono", monospace';
      ctx.fillText(item.rawText, b.x + 14, b.y + 42);
    } else if (rx.docType === 'phone_photo') {
      ctx.fillStyle = item.uncertainty === 'critical' ? 'rgba(30,28,40,0.68)' : 'rgba(20,25,36,0.88)';
      ctx.font = '600 22px "Inter", sans-serif';
      ctx.fillText(item.rawText, b.x + 14, b.y + 42);
    } else {
      ctx.fillStyle = '#0f172a';
      ctx.font = '600 19px "Inter", sans-serif';
      ctx.fillText(`•  ${item.rawText}`, b.x + 14, b.y + 40);
    }
  }

  // Doctor stamp / signature
  ctx.strokeStyle = rx.docType === 'thermal' ? 'rgba(60,65,70,0.35)' : 'rgba(15,92,82,0.55)';
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.ellipse(CANVAS_W - 145, 495, 78, 30, -0.06, 0, Math.PI * 2);
  ctx.stroke();
  ctx.fillStyle = rx.docType === 'thermal' ? 'rgba(60,65,70,0.5)' : 'rgba(15,92,82,0.72)';
  ctx.font = '700 11px "JetBrains Mono", monospace';
  ctx.fillText('VERIFIED STAMP', CANVAS_W - 193, 499);

  ctx.restore();

  // Draw OCR uncertainty bounding boxes on top
  drawOverlays(ctx, rx, page, highlightedItemId);
}

function drawOverlays(ctx, rx, page, highlightedItemId) {
  const pageItems = (rx.items || []).filter((it) => (it.bbox?.page || 0) === page);
  for (const item of pageItems) {
    const b = item.bbox;
    if (!b) continue;
    const isHi = highlightedItemId === item.id;
    const color =
      item.verified
        ? '#059669'
        : item.uncertainty === 'critical'
          ? '#b91c1c'
          : item.uncertainty === 'review'
            ? '#d97706'
            : '#059669';

    ctx.save();
    ctx.strokeStyle = color;
    ctx.lineWidth = isHi ? 3.5 : 2;
    if (!item.verified) ctx.setLineDash([7, 4]);
    ctx.strokeRect(b.x, b.y, b.w, b.h);
    ctx.fillStyle = color;
    ctx.globalAlpha = isHi ? 0.14 : 0.06;
    ctx.fillRect(b.x, b.y, b.w, b.h);
    ctx.globalAlpha = 1;
    ctx.setLineDash([]);

    // Confidence tag badge
    const label = `${item.verified ? '✓ VERIFIED' : item.uncertainty === 'critical' ? '⚠ CRITICAL' : 'REVIEW'} ${Math.round(item.confidence * 100)}%`;
    ctx.fillStyle = color;
    ctx.fillRect(b.x + b.w - 134, b.y - 20, 134, 20);
    ctx.fillStyle = '#fff';
    ctx.font = '700 10.5px "JetBrains Mono", monospace';
    ctx.fillText(label, b.x + b.w - 127, b.y - 6);
    ctx.restore();
  }
}

/**
 * Generates a zoomed crop thumbnail canvas for a specific line item's region.
 */
export function renderCropThumbnail(targetCanvas, sourceCanvas, bbox) {
  if (!targetCanvas || !sourceCanvas || !bbox) return;
  const ctx = targetCanvas.getContext('2d');
  targetCanvas.width = 460;
  targetCanvas.height = 54;
  ctx.fillStyle = '#faf9f4';
  ctx.fillRect(0, 0, targetCanvas.width, targetCanvas.height);

  try {
    ctx.drawImage(
      sourceCanvas,
      Math.max(0, bbox.x - 4),
      Math.max(0, bbox.y - 4),
      Math.min(sourceCanvas.width - bbox.x, bbox.w + 8),
      Math.min(sourceCanvas.height - bbox.y, bbox.h + 8),
      0,
      0,
      targetCanvas.width,
      targetCanvas.height
    );
  } catch {
    // ignore cross-origin or empty canvas safely
  }
}
