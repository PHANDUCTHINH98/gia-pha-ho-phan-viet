// Thẻ "Bản in 360×240 một tờ toàn họ" trong mục Kiểu in mới.
// Họ đông không vừa 360×240 thì in một tờ lớn 360×240cm treo nhà thờ họ:
// hàng ngang theo đời, tên dọc đọc từ dưới lên, mỗi đường nối một màu.
// Tái dùng PdfCtx/docTtf/ghiPdf của ban-in-vr6; các thẻ in cũ không đổi.
import { useMemo, useState } from 'react';
import { Download, Expand } from 'lucide-react';
import type { AppSettings, Member } from '../../../types/genealogy';
import { downloadBlob } from '../../../utils/printExport';
import { PdfCtx, docTtf, ghiPdf, type AnhJpeg } from '../ban-in-vr6/pdfVector';
import { KHO_360, xep360 } from './xep360';
import { ve360 } from './ve360';

interface Props {
  members: Member[];
  settings?: AppSettings;
  calligraphyLeft?: string;
  calligraphyRight?: string;
}

// Dùng chung tên người lập / thu thập với thẻ Bản in 360×240 mới.
const KEY_LAP = 'gia_pha_vr6_nguoi_lap';
const KEY_THU = 'gia_pha_vr6_nguoi_thu_thap';
const KHUNG = ['/images/print-frame-hd.jpg', '/images/print-frame.webp'];
const mb = (n: number) => `${(n / 1048576).toFixed(1).replace('.', ',')}MB`;
const doi = () => new Promise<void>((r) => setTimeout(r, 30));

function taiAnh(src: string): Promise<HTMLImageElement | null> {
  return new Promise((resolve) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => resolve(null);
    img.src = src;
  });
}
async function taiKhungJpeg(): Promise<AnhJpeg | null> {
  for (const src of KHUNG) {
    const img = await taiAnh(src);
    if (!img) continue;
    const c = document.createElement('canvas');
    c.width = img.naturalWidth;
    c.height = img.naturalHeight;
    c.getContext('2d')!.drawImage(img, 0, 0);
    const blob = await new Promise<Blob | null>((r) => c.toBlob(r, 'image/jpeg', 0.92));
    if (!blob) continue;
    const out = { jpeg: new Uint8Array(await blob.arrayBuffer()), width: c.width, height: c.height };
    c.width = 0; c.height = 0;
    return out;
  }
  return null;
}
async function taiFont() {
  const [cond, semi] = await Promise.all(
    ['/fonts/BarlowCondensed-SemiBold.ttf', '/fonts/BarlowSemiCondensed-SemiBold.ttf'].map(async (u) => {
      const r = await fetch(u);
      if (!r.ok) throw new Error('Chưa tải được font in, thử lại');
      return new Uint8Array(await r.arrayBuffer());
    }),
  );
  return {
    'Barlow Condensed': docTtf(cond, 'BarlowCondensed-SemiBold'),
    'Barlow Semi Condensed': docTtf(semi, 'BarlowSemiCondensed-SemiBold'),
  };
}

export function BanIn360x240({ members, settings }: Props) {
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState('');
  const xep = useMemo(() => xep360(members), [members]);

  const tai = async () => {
    if (!xep.vua) return;
    setBusy(true);
    try {
      setMsg('Đang tải font và khung in…');
      await doi();
      const [fonts, khung] = await Promise.all([taiFont(), taiKhungJpeg()]);
      setMsg('Đang vẽ bản in 360×240…');
      await doi();
      const ctx = new PdfCtx(KHO_360.w, KHO_360.h, fonts, 'Barlow Semi Condensed');
      ve360(ctx, xep, khung, {
        tenHo: settings?.ten_ho,
        nguoiLap: localStorage.getItem(KEY_LAP) ?? '',
        nguoiThuThap: localStorage.getItem(KEY_THU) ?? '',
        ngay: new Date(),
      });
      const pdf = await ghiPdf(ctx, undefined, 'Gia pha 360x240 mot to toan ho');
      const blob = new Blob([pdf as BlobPart], { type: 'application/pdf' });
      downloadBlob(blob, 'ban-in-gia-pha-360x240cm.pdf');
      setMsg(`Đã tải ban-in-gia-pha-360x240cm.pdf (${mb(blob.size)}). Dặn nhà in: in đúng 100% khổ 360×240cm, không thu vừa trang, không cắt viền.`);
    } catch (err: unknown) {
      setMsg(`Không tạo được PDF: ${err instanceof Error ? err.message : 'lỗi không rõ.'}`);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="rounded-xl border border-stone-200 bg-white p-3 flex flex-col sm:col-span-2">
      <div className="font-bold text-sm text-stone-800">Bản in 360×240 một tờ toàn họ</div>
      <p className="text-xs text-stone-600 mt-1">
        Một tờ lớn 360×240cm treo nhà thờ họ: hàng ngang theo đời, tên dọc đọc từ dưới lên,
        con trai chữ đỏ đậm, vợ cạnh chồng chữ đỏ, mỗi đường nối một màu. Trước khi đặt in nhớ đo tường đủ 3,6m × 2,4m.
      </p>
      <div className="text-sm text-stone-700 mt-2">
        {xep.tong} người • {xep.soDoi} đời • chữ hoa tên khoảng {xep.chuHoaMm.toFixed(1).replace('.', ',')}mm
        {xep.tenHaiCot > 0 && ` • ${xep.tenHaiCot} tên dài chia 2 cột`}
      </div>
      {!xep.vua && <div className="text-sm text-red-800 mt-1">{xep.lyDo}</div>}
      <button
        type="button"
        onClick={tai}
        disabled={busy || !xep.vua}
        className="mt-2 self-start px-4 py-2 rounded-xl bg-red-800 hover:bg-red-900 disabled:opacity-50 text-white text-sm font-bold inline-flex items-center gap-2 cursor-pointer"
      >
        <Expand className="w-4 h-4" /> <Download className="w-4 h-4" /> Tải PDF 360×240
      </button>
      {msg && <div className="text-sm text-stone-700 mt-2">{msg}</div>}
    </div>
  );
}
