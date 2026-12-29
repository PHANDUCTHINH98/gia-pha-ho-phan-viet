// Test Bản in 360×240 một tờ toàn họ: cây tổng hợp 943 người / 12 đời
// (số người từng đời như họ Phan Viết) phải vừa khổ, đủ người không trùng,
// chữ hoa >= 3,4mm, con xếp theo thu_tu, cụ hai vợ nối đủ hai vợ, PDF đúng
// khổ thật 3600×2400mm.
import { readFileSync } from 'node:fs';
import type { Member } from '../src/types/genealogy';
import { KHO_360, SAN_CHU_HOA_MM, chiaCotTen, xep360 } from '../src/features/in-moi/ban-in-360x240/xep360';
import { ve360 } from '../src/features/in-moi/ban-in-360x240/ve360';
import { PdfCtx, docTtf, ghiPdf } from '../src/features/in-moi/ban-in-vr6/pdfVector';

let failed = 0, passed = 0;
function check(name: string, cond: boolean, extra = '') {
  if (cond) passed += 1; else { failed += 1; console.error(`KHÔNG ĐẠT: ${name} ${extra}`); }
}

const DEM = [2, 2, 5, 17, 61, 92, 89, 185, 270, 165, 52, 3]; // tổng 943, 12 đời
const TEN = ['AN', 'BÌNH', 'CƯỜNG', 'DŨNG', 'ĐỨC', 'HÀ', 'HẢI', 'HÙNG', 'KHÁNH', 'LINH',
  'LONG', 'MINH', 'NAM', 'PHÚC', 'QUANG', 'SƠN', 'TÂM', 'THÀNH', 'THỊNH', 'TUẤN'];

function cayTongHop(): Member[] {
  const ms: Member[] = [];
  let dem = 0;
  const tao = (doi: number, vai: Member['vai_tro'], idBo: string, idChong: string, thuTu: number): Member => {
    dem += 1;
    const m = {
      id: `m${dem}`,
      ho_ten: vai === 'vo_dau' ? `NGUYỄN THỊ ${TEN[dem % TEN.length]}` : `PHAN VIẾT ${TEN[dem % TEN.length]}`,
      vai_tro: vai,
      gioi_tinh: vai === 'xuat_dinh' ? 'Nam' : 'Nu',
      doi, id_bo: idBo, id_chong: idChong, thu_tu: thuTu,
      trang_thai: doi <= 7 ? 'da_mat' : 'con_song',
      nam_sinh: doi >= 8 ? String(1950 + (dem % 60)) : '',
      ngay_mat: '', ngay_gio_am: '', thong_tin_chong: '', nghe_nghiep: '', noi_cong_tac: '',
      hoc_vi: '', hoc_ham: '', giai_thuong: '', so_dien_thoai: '', dia_chi: '', ghi_chu: '',
      chua_xac_minh: false, id_me: '', biet_danh: '', noi_an_tang: '', link_ban_do: '',
      hien_thi_in: true, xac_nhan: 'chua', xac_nhan_boi: '', xac_nhan_luc: null, version: 1,
    } as Member;
    ms.push(m);
    return m;
  };
  let traiDoiTruoc: Member[] = [];
  DEM.forEach((n, idx) => {
    const doi = idx + 1;
    const soVo = doi === 1 ? 1 : Math.round(n * 0.18);
    const soCon = n - soVo;
    const thuTuTheoBo = new Map<string, number>();
    const trai: Member[] = [];
    for (let i = 0; i < soCon; i++) {
      const bo = traiDoiTruoc.length ? traiDoiTruoc[i % traiDoiTruoc.length] : null;
      const tt = bo ? (thuTuTheoBo.get(bo.id) ?? 0) + 1 : i + 1;
      if (bo) thuTuTheoBo.set(bo.id, tt);
      const vai = i % 3 === 2 ? 'con_gai' : 'xuat_dinh';
      const con = tao(doi, vai, bo?.id ?? '', '', tt);
      if (vai === 'xuat_dinh') trai.push(con);
    }
    for (let i = 0; i < soVo; i++) {
      // Hai vợ đầu cùng một chồng (kiểm cụ hai vợ nối đủ); còn lại rải đều.
      const chong = i < 2 ? trai[0] : trai[i % trai.length];
      tao(doi, 'vo_dau', '', chong.id, i + 1);
    }
    traiDoiTruoc = trai;
  });
  return ms;
}

const ms = cayTongHop();
// Dữ liệu thật có tên dài 23 ký tự ở đời đông nhất: trước đây tên này kéo
// chữ hoa toàn tờ xuống 3,0mm < sàn và khóa nút tải. Đặt vài tên >=23 ký tự
// vào đời 9 (270 người) để kiểm tên dài chia 2 cột, chữ chính vẫn >= sàn.
const TEN_DAI = ['PHAN VIẾT TRƯƠNG THỊNH AN', 'NGUYỄN THỊ PHƯƠNG THẢO LINH', 'PHAN ĐỨC HOÀNG MINH TUẤN'];
const doi9 = ms.filter((m) => m.doi === 9);
TEN_DAI.forEach((ten, i) => { doi9[i * 37].ho_ten = ten; });
check('có tên >=23 ký tự ở đời đông nhất', TEN_DAI.every((s) => [...s].length >= 23));
check('cây tổng hợp 943 người', ms.length === 943, String(ms.length));
const xep = xep360(ms);
console.log(`  943 người/12 đời → vua=${xep.vua}, chữ hoa ${xep.chuHoaMm.toFixed(2)}mm, ${xep.o.length} ô, ${xep.duong.length} đường`);
check('vừa khổ 360×240', xep.vua, xep.lyDo ?? '');
check('khổ đúng 3600×2400mm', xep.kho.w === 3600 && xep.kho.h === 2400 && KHO_360.w === 3600);
check('đủ 943 ô, không trùng', xep.o.length === 943 && new Set(xep.o.map((o) => o.member.id)).size === 943);
check('12 đời', xep.soDoi === 12);
check('chữ hoa >= sàn 3,4mm', xep.chuHoaMm >= SAN_CHU_HOA_MM, xep.chuHoaMm.toFixed(2));
check('tên dài nhất >=23 ký tự vẫn vừa', xep.tenDaiNhat >= 23 && xep.vua, `tenDaiNhat=${xep.tenDaiNhat}`);
check('tên dài chia 2 cột', xep.tenHaiCot >= TEN_DAI.length, String(xep.tenHaiCot));
check('mọi ô chữ hoa >= sàn (kể cả tên dài)',
  xep.o.every((o) => o.coChuMm * 0.7 >= SAN_CHU_HOA_MM),
  `nhỏ nhất ${(xep.coChuNhoNhatMm * 0.7).toFixed(2)}mm`);
check('cột tên nào cũng lọt chiều cao ô',
  xep.o.every((o) => o.cotTen.every((c) => [...c].length * o.coChuMm * 0.92 + 16 <= o.h + 0.01)));
const oTenDai = xep.o.filter((o) => TEN_DAI.includes(o.member.ho_ten));
check('ô tên dài đủ 2 cột, giữ cỡ chữ chính',
  oTenDai.length === TEN_DAI.length && oTenDai.every((o) => o.cotTen.length === 2 && o.coChuMm === xep.coChuMm));
check('ghép 2 cột lại đúng tên gốc',
  oTenDai.every((o) => o.cotTen.join(' ') === o.member.ho_ten));
for (let d = 1; d <= 12; d++) check(`đời ${d} đủ ${DEM[d - 1]} người`, xep.demTheoDoi[d] === DEM[d - 1]);
check('mọi ô nằm trong tờ', xep.o.every((o) => o.x >= 0 && o.y >= 0 && o.x + o.w <= 3600 && o.y + o.h <= 2400));

// Con cùng bố xếp trái→phải theo thu_tu.
const oTheoId = new Map(xep.o.map((o) => [o.member.id, o]));
const conTheoBo = new Map<string, Member[]>();
for (const m of ms) if (m.id_bo) { const l = conTheoBo.get(m.id_bo) ?? []; l.push(m); conTheoBo.set(m.id_bo, l); }
let thuTuDung = true;
for (const con of conTheoBo.values()) {
  const xepCon = [...con].sort((a, b) => a.thu_tu - b.thu_tu);
  for (let i = 1; i < xepCon.length; i++) {
    if ((oTheoId.get(xepCon[i].id)?.x ?? 0) < (oTheoId.get(xepCon[i - 1].id)?.x ?? 0)) thuTuDung = false;
  }
}
check('con xếp theo thu_tu trái→phải', thuTuDung);

// Vợ nối đủ: mỗi vợ một đường; cụ hai vợ có đúng 2 đường vợ–chồng.
const soVo = ms.filter((m) => m.vai_tro === 'vo_dau').length;
const duongVo = xep.duong.filter((d) => d.loai === 'vo-chong');
check('mỗi vợ một đường nối', duongVo.length === soVo, `${duongVo.length}/${soVo}`);
const theoChong = new Map<string, number>();
for (const d of duongVo) theoChong.set(d.tuId, (theoChong.get(d.tuId) ?? 0) + 1);
check('có cụ hai vợ nối đủ 2 đường', [...theoChong.values()].some((v) => v === 2));
check('đường cha–con phủ mọi con có bố',
  xep.duong.filter((d) => d.loai === 'cha-con').reduce((a, d) => a + d.denIds.length, 0)
    === ms.filter((m) => m.id_bo).length);

// PDF đúng khổ thật.
const fonts = {
  'Barlow Condensed': docTtf(new Uint8Array(readFileSync('public/fonts/BarlowCondensed-SemiBold.ttf')), 'BarlowCondensed-SemiBold'),
  'Barlow Semi Condensed': docTtf(new Uint8Array(readFileSync('public/fonts/BarlowSemiCondensed-SemiBold.ttf')), 'BarlowSemiCondensed-SemiBold'),
};
const ctx = new PdfCtx(KHO_360.w, KHO_360.h, fonts, 'Barlow Semi Condensed');
ve360(ctx, xep, null, { ngay: new Date(2026, 11, 28) });
const pdf = await ghiPdf(ctx, async (b) => b, 'Gia pha 360x240');
const pdfText = new TextDecoder('latin1').decode(pdf);
check('PDF hợp lệ', pdfText.startsWith('%PDF')); const ve360Src = readFileSync('src/features/in-moi/ban-in-360x240/ve360.ts', 'utf8'); check('không phủ lớp trắng/ngà lớn che câu đối/rồng',   !ve360Src.includes('rgba(255,250,235') && !/fillRect\(VUNG_CAY\.x0 - 30, VUNG_CAY\.y0/.test(ve360Src));
check('MediaBox 3600×2400mm', pdfText.includes('/MediaBox [0 0 10204.724 6803.15]'),
  pdfText.match(/\/MediaBox \[[^\]]+\]/)?.[0] ?? 'không thấy MediaBox');

// Tên cực dài: chỉ thu nhỏ riêng tên đó, chữ chính toàn tờ không đổi.
const cucDai = chiaCotTen('PHAN VIẾT ' + 'TRƯƠNG '.repeat(8) + 'THỊNH', xep.coChuMm, xep.o[0].h);
check('tên cực dài chia 2 cột và thu nhỏ riêng', cucDai.cotTen.length === 2 && cucDai.coChuMm < xep.coChuMm);
const msCucDai = ms.map((m, i) => (i === 500 ? { ...m, ho_ten: 'PHAN VIẾT ' + 'TRƯƠNG '.repeat(8) + 'THỊNH' } : m));
const xepCucDai = xep360(msCucDai);
check('tên cực dài không khóa bản in, chữ chính vẫn >= sàn',
  xepCucDai.vua && xepCucDai.chuHoaMm >= SAN_CHU_HOA_MM && xepCucDai.coChuMm === xep.coChuMm);

// Họ quá đông thì báo không vừa thay vì vẽ tràn.
const quaDong = [...ms, ...ms.slice(0, 400).map((m, i) => ({ ...m, id: `x${i}`, doi: 9 }))];
check('quá đông báo không vừa', xep360(quaDong).vua === false);

console.log(`test-ban-in-360x240: ${passed} đạt, ${failed} không đạt`);
if (failed) process.exit(1);
