// Vẽ bản in 360×240 một tờ toàn họ lên PdfCtx (đơn vị mm, khổ thật
// 3600×2400). Nền là khung in sẵn của họ (print-frame, tỉ lệ 2:1) đặt đúng
// tỉ lệ giữa tờ — không kéo giãn rồng/câu đối; phần còn lại phủ màu kem.
// Tên viết dọc đọc từ dưới lên: PdfCtx không hỗ trợ xoay chữ nên xếp từng
// ký tự dọc theo ô, ký tự đầu ở dưới cùng. Con trai đỏ đậm, vợ đỏ nghiêng
// (màu đỏ sẫm), con gái nâu đen. Chỉ GỌI PdfCtx của ban-in-vr6.
import type { AnhJpeg, PdfCtx } from '../ban-in-vr6/pdfVector';
import { KHO_360, MAU_NHANH, VUNG_CAY, type O360, type Xep360 } from './xep360';

export interface ThongTin360 {
  tenHo?: string;
  nguoiLap?: string;
  nguoiThuThap?: string;
  ngay?: Date;
}

const FONT = '"Barlow Semi Condensed"';
const MAU_CON_TRAI = '#c00000';
const MAU_VO = '#a02c4a';
const MAU_CON_GAI = '#2b1a08';

function chuDoc(ctx: PdfCtx, text: string, cx: number, yDuoi: number, coChu: number, mau: string) {
  // Ký tự đầu tiên ở dưới cùng, đọc từ dưới lên.
  ctx.fillStyle = mau;
  ctx.font = `600 ${coChu}px ${FONT}`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'alphabetic';
  const kyTu = [...text.normalize('NFC')];
  kyTu.forEach((ch, i) => {
    if (ch === ' ') return;
    ctx.fillText(ch, cx, yDuoi - i * coChu * 0.92);
  });
}

function veO(ctx: PdfCtx, o: O360) {
  const coChu = o.coChuMm; // cỡ riêng của ô (tên dài 2 cột vẫn giữ cỡ chính)
  const m = o.member;
  ctx.fillStyle = '#fffdf4';
  ctx.fillRect(o.x, o.y, o.w, o.h);
  ctx.strokeStyle = o.nhanh >= 0 ? MAU_NHANH[o.nhanh] : '#8a5a16';
  ctx.lineWidth = o.nhanh >= 0 ? 0.55 : 0.4;
  ctx.beginPath();
  ctx.rect(o.x, o.y, o.w, o.h);
  ctx.stroke();
  const mau = m.vai_tro === 'vo_dau' ? MAU_VO : m.vai_tro === 'xuat_dinh' ? MAU_CON_TRAI : MAU_CON_GAI;
  const nam = (m.nam_sinh || '').trim();
  const caoTen = Math.max(...o.cotTen.map((c) => [...c].length)) * coChu * 0.92;
  // Tên neo đáy ô (đọc dưới lên); tên dài 2 cột đứng hai bên tâm ô, cột đầu
  // bên trái. Năm sinh ghi ngang nhỏ ở đỉnh ô nếu còn chỗ.
  const cx = o.x + o.w / 2;
  if (o.cotTen.length === 1) {
    chuDoc(ctx, o.cotTen[0], cx, o.y + o.h - 4, coChu, mau);
  } else {
    const lech = Math.min(o.w / 4, coChu * 0.75);
    chuDoc(ctx, o.cotTen[0], cx - lech, o.y + o.h - 4, coChu, mau);
    chuDoc(ctx, o.cotTen[1], cx + lech, o.y + o.h - 4, coChu, mau);
  }
  if (nam && o.y + o.h - 4 - caoTen > o.y + coChu * 1.1) {
    ctx.fillStyle = '#5d4037';
    ctx.font = `600 ${Math.max(2.8, coChu * 0.72)}px ${FONT}`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'top';
    ctx.fillText(nam, o.x + o.w / 2, o.y + 2);
  }
}

export function ve360(ctx: PdfCtx, xep: Xep360, khung: AnhJpeg | null, info: ThongTin360 = {}): void {
  // Nền nen-full-hd.jpg (5415x3610, tỉ lệ 3:2 đúng khổ 360x240) đặt cân giữa, giữ nguyên tỉ lệ — không kéo giãn rồng/trống đồng/câu đối/cuộn thư; chữ tiêu đề có sẵn trong ảnh nên không vẽ đè.
  ctx.fillStyle = '#f7ead0';
  ctx.fillRect(0, 0, KHO_360.w, KHO_360.h);
  if (khung) { const tiLe = Math.min(KHO_360.w / khung.width, KHO_360.h / khung.height); const rw = khung.width * tiLe; const rh = khung.height * tiLe; ctx.drawImage(khung, (KHO_360.w - rw) / 2, (KHO_360.h - rh) / 2, rw, rh); }
  // Bỏ lớp phủ trắng/ngà lớn trên vùng cây (trước đây che một phần câu đối và cắt phần dưới 
  // Không phủ lớp ngà lên vùng cây: PdfCtx bỏ qua alpha nên lớp mờ thành trắng đục, che câu đối/rồng.
  // Chữ nằm trong ô trắng riêng, đường nối có quầng kem nên nền/câu đối/rồng hiện đủ.

  // Nhãn đời bên trái vùng cây.
  ctx.fillStyle = '#7f1d1d';
  ctx.font = `600 11px ${FONT}`;
  ctx.textAlign = 'right';
  ctx.textBaseline = 'middle';
  const dois = Object.keys(xep.demTheoDoi).map(Number).sort((a, b) => a - b);
  const pitch = dois.length ? (VUNG_CAY.y1 - VUNG_CAY.y0) / dois.length : 0;
  dois.forEach((doi, i) => {
    ctx.fillText(`Đời ${doi}`, VUNG_CAY.x0 - 42, VUNG_CAY.y0 + i * pitch + pitch / 2);
  });

  // Đường nối: quầng kem dưới, lõi màu trên — mỗi gia đình một màu.
  for (const vong of [0, 1]) {
    for (const d of xep.duong) {
      ctx.strokeStyle = vong === 0 ? '#fff8e1' : d.mau;
      ctx.lineWidth = vong === 0 ? 1.7 : 1.05;
      ctx.lineCap = 'round';
      ctx.beginPath();
      for (const [x1, y1, x2, y2] of d.doan) { ctx.moveTo(x1, y1); ctx.lineTo(x2, y2); }
      ctx.stroke();
    }
  }

  for (const o of xep.o) veO(ctx, o);

  // Chú thích dưới trái vùng cây.
  const ngay = info.ngay ?? new Date();
  const dong = [
    'Mỗi đường nối một màu • Chữ dọc đọc từ dưới lên • Chữ đỏ đậm: con trai • Chữ đỏ nghiêng: vợ',
    `${xep.tong} người, ${xep.soDoi} đời • Khổ in 360×240cm, in đúng 100%`,
    ...(info.nguoiLap || info.nguoiThuThap
      ? [`Người lập: ${info.nguoiLap || '…'} • Người thu thập: ${info.nguoiThuThap || '…'} • Ngày ${ngay.getDate()}/${ngay.getMonth() + 1}/${ngay.getFullYear()}`]
      : []),
  ];
  ctx.fillStyle = '#fff8e1';
  ctx.fillRect(VUNG_CAY.x0 - 30, KHO_360.h - 92, 1180, 30 + dong.length * 17);
  ctx.strokeStyle = '#c62828';
  ctx.lineWidth = 0.6;
  ctx.beginPath();
  ctx.rect(VUNG_CAY.x0 - 30, KHO_360.h - 92, 1180, 30 + dong.length * 17);
  ctx.stroke();
  ctx.fillStyle = '#7f1d1d';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'top';
  dong.forEach((s, i) => {
    ctx.font = `600 ${i === 0 ? 12.5 : 11}px ${FONT}`;
    ctx.fillText(s, VUNG_CAY.x0 - 12, KHO_360.h - 80 + i * 17);
  });
}
