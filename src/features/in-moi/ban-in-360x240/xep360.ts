// Bản in 360×240 một tờ toàn họ — xếp chỗ (hàm thuần, không phụ thuộc trình duyệt).
// Khổ thật 3600×2400mm, hàng ngang theo đời, tên viết dọc đọc từ dưới lên như
// bản in treo nhà thờ họ. Mỗi người một ô; vợ đứng cạnh chồng; con xếp theo
// thu_tu đã ghi (không theo năm sinh). Đường nối mỗi gia đình một màu, các
// đường ngang trong cùng khe đời được tách làn để không đè lên nhau.
// Chỉ GỌI membersForPrint có sẵn, không sửa file lõi nào.
import type { Member } from '../../../types/genealogy';
import { membersForPrint } from '../../../utils/printVisibility';

export const KHO_360 = { w: 3600, h: 2400 } as const;
/** Sàn chiều cao chữ hoa của tên (mm) — dưới mức này treo lên không đọc được. */
export const SAN_CHU_HOA_MM = 3.4;
/** Vùng cây: chừa hai câu đối hai bên, cuộn thư tiêu đề phía trên, chân trang dưới. */
export const VUNG_CAY = { x0: 390, x1: 3210, y0: 520, y1: 2310 } as const;

const MAU_DUONG = [
  '#c00000', '#e65100', '#f9a825', '#558b2f', '#00897b', '#0277bd', '#283593', '#6a1b9a',
  '#ad1457', '#4e342e', '#00695c', '#1565c0', '#4527a0', '#b71c1c', '#ef6c00', '#827717',
  '#2e7d32', '#00838f', '#283593', '#7b1fa2', '#c2185b', '#5d4037', '#37474f', '#880e4f',
];
/** Màu 9 nhánh đời IV (theo thứ tự trưởng nhánh), phân biệt rõ khi nhìn thoáng qua. */
export const MAU_NHANH = ['#c62828', '#ef6c00', '#f9a825', '#2e7d32', '#00897b', '#1565c0', '#283593', '#6a1b9a', '#ad1457'];

export interface O360 {
  member: Member;
  x: number; y: number; w: number; h: number;
  /** Chỉ số nhánh đời IV (0..8) để tô viền; -1 nếu không thuộc nhánh nào. */
  nhanh: number;
}
export interface Duong360 {
  loai: 'cha-con' | 'vo-chong';
  mau: string;
  /** id bố (cha-con) hoặc chồng (vo-chong); denIds: id các con / id vợ. */
  tuId: string;
  denIds: string[];
  /** Các đoạn thẳng [x1,y1,x2,y2] (mm). */
  doan: Array<[number, number, number, number]>;
}
export interface Xep360 {
  vua: boolean;
  lyDo?: string;
  kho: typeof KHO_360;
  o: O360[];
  duong: Duong360[];
  tong: number;
  soDoi: number;
  demTheoDoi: Record<number, number>;
  /** Cỡ chữ tên (mm, cỡ font) và chiều cao chữ hoa ước tính (mm). */
  coChuMm: number;
  chuHoaMm: number;
  /** Tên dài nhất (số ký tự) — quyết định cỡ chữ. */
  tenDaiNhat: number;
}

const tam = (o: O360) => o.x + o.w / 2;

/** Thứ tự duyệt cây: gốc theo đời/thu_tu, con theo thu_tu, vợ ngay sau chồng. */
function thuTuDuyet(ms: Member[]): Map<string, number> {
  const byId = new Map(ms.map((m) => [m.id, m]));
  const con = new Map<string, Member[]>();
  const vo = new Map<string, Member[]>();
  for (const m of ms) {
    if (m.vai_tro === 'vo_dau' && m.id_chong && byId.has(m.id_chong)) {
      const l = vo.get(m.id_chong) ?? []; l.push(m); vo.set(m.id_chong, l);
    } else if (m.id_bo && byId.has(m.id_bo)) {
      const l = con.get(m.id_bo) ?? []; l.push(m); con.set(m.id_bo, l);
    }
  }
  const xep = (a: Member, b: Member) => (a.thu_tu || 999) - (b.thu_tu || 999) || a.doi - b.doi;
  for (const l of con.values()) l.sort(xep);
  for (const l of vo.values()) l.sort(xep);
  const thuTu = new Map<string, number>();
  let dem = 0;
  const daTham = new Set<string>();
  const di = (m: Member) => {
    if (daTham.has(m.id)) return;
    daTham.add(m.id);
    thuTu.set(m.id, dem++);
    for (const w of vo.get(m.id) ?? []) if (!daTham.has(w.id)) { daTham.add(w.id); thuTu.set(w.id, dem++); }
    for (const c of con.get(m.id) ?? []) di(c);
  };
  const goc = ms
    .filter((m) => m.vai_tro !== 'vo_dau' && (!m.id_bo || !byId.has(m.id_bo)))
    .sort((a, b) => a.doi - b.doi || xep(a, b));
  for (const r of goc) di(r);
  // Người chưa nối vào cây / vợ chưa rõ chồng: xếp cuối theo đời, thu_tu.
  for (const m of [...ms].sort((a, b) => a.doi - b.doi || xep(a, b))) {
    if (!thuTu.has(m.id)) thuTu.set(m.id, dem++);
  }
  return thuTu;
}

/** Nhánh đời IV của một người: leo id_bo tới đời 4, lấy thứ tự trong các trưởng nhánh. */
function nhanhCua(ms: Member[], byId: Map<string, Member>): Map<string, number> {
  const truong = ms
    .filter((m) => m.doi === 4 && m.vai_tro === 'xuat_dinh')
    .sort((a, b) => (a.thu_tu || 999) - (b.thu_tu || 999));
  const chiSo = new Map(truong.map((m, i) => [m.id, i % MAU_NHANH.length]));
  const out = new Map<string, number>();
  for (const m of ms) {
    let cur: Member | undefined = m.vai_tro === 'vo_dau' ? byId.get(m.id_chong) : m;
    const seen = new Set<string>();
    while (cur && cur.doi > 4 && cur.id_bo && !seen.has(cur.id)) { seen.add(cur.id); cur = byId.get(cur.id_bo); }
    out.set(m.id, cur && cur.doi === 4 ? (chiSo.get(cur.id) ?? -1) : -1);
  }
  return out;
}

export function xep360(allMembers: Member[]): Xep360 {
  const ms = membersForPrint(allMembers);
  const byId = new Map(ms.map((m) => [m.id, m]));
  const demTheoDoi: Record<number, number> = {};
  for (const m of ms) demTheoDoi[m.doi] = (demTheoDoi[m.doi] ?? 0) + 1;
  const dois = Object.keys(demTheoDoi).map(Number).sort((a, b) => a - b);
  const soDoi = dois.length ? Math.max(...dois) : 0;
  const tenDaiNhat = ms.reduce((a, m) => Math.max(a, [...m.ho_ten.normalize('NFC')].length), 0);
  const rongVung = VUNG_CAY.x1 - VUNG_CAY.x0;
  const caoVung = VUNG_CAY.y1 - VUNG_CAY.y0;
  const dongDongNhat = Math.max(1, ...dois.map((d) => demTheoDoi[d]));
  const slot = rongVung / dongDongNhat;
  const pitch = dois.length ? caoVung / dois.length : caoVung;
  const khe = Math.min(42, pitch * 0.3); // khe giữa hai hàng đời để đi đường nối
  const caoO = pitch - khe;
  // Cỡ chữ: chữ hoa >= sàn; tên dài nhất + năm sinh phải lọt chiều cao ô.
  // Ký tự xếp dọc, mỗi ký tự cao ~0,92 cỡ chữ; chừa 16mm cho năm sinh/phụ.
  const coTheoCao = (caoO - 16) / Math.max(1, tenDaiNhat * 0.92);
  const coChuMm = Math.min(5.6, coTheoCao);
  const chuHoaMm = coChuMm * 0.7;
  const ket: Xep360 = {
    vua: true, kho: KHO_360, o: [], duong: [], tong: ms.length, soDoi,
    demTheoDoi, coChuMm, chuHoaMm, tenDaiNhat,
  };
  if (ms.length === 0) { ket.vua = false; ket.lyDo = 'Chưa có dữ liệu gia phả để in.'; return ket; }
  if (slot < 7) {
    ket.vua = false;
    ket.lyDo = `Đời đông nhất ${dongDongNhat} người, mỗi ô chỉ còn ${slot.toFixed(1)}mm ngang — không vừa khổ 360×240. Hãy dùng Bộ tranh theo chi.`;
    return ket;
  }
  if (chuHoaMm < SAN_CHU_HOA_MM) {
    ket.vua = false;
    ket.lyDo = `Tên dài nhất ${tenDaiNhat} ký tự khiến chữ hoa chỉ còn ${chuHoaMm.toFixed(1)}mm (sàn ${SAN_CHU_HOA_MM}mm) — không vừa khổ 360×240. Hãy dùng Bộ tranh theo chi.`;
    return ket;
  }

  const thuTu = thuTuDuyet(ms);
  const nhanh = nhanhCua(ms, byId);
  const oTheoId = new Map<string, O360>();
  dois.forEach((doi, hang) => {
    const hangNguoi = ms
      .filter((m) => m.doi === doi)
      .sort((a, b) => (thuTu.get(a.id) ?? 0) - (thuTu.get(b.id) ?? 0));
    const n = hangNguoi.length;
    // Hàng thưa: ô rộng tối đa 64mm và cụm căn giữa; hàng đông: trải hết vùng cây.
    const slotHang = Math.min(rongVung / Math.max(1, n), 64);
    const batDau = VUNG_CAY.x0 + (rongVung - slotHang * n) / 2;
    const y = VUNG_CAY.y0 + hang * pitch;
    hangNguoi.forEach((m, i) => {
      const o: O360 = {
        member: m,
        x: batDau + i * slotHang + Math.max(0.6, slotHang * 0.06),
        y,
        w: slotHang - Math.max(1.2, slotHang * 0.12),
        h: caoO,
        nhanh: nhanh.get(m.id) ?? -1,
      };
      ket.o.push(o);
      oTheoId.set(m.id, o);
    });
  });

  // Đường cha–con: mỗi gia đình một màu; làn ngang trong khe đời tách bằng
  // tô màu khoảng (gia đình có khoảng ngang chồng nhau nhận làn riêng).
  const conCua = new Map<string, Member[]>();
  for (const m of ms) {
    if (m.vai_tro !== 'vo_dau' && m.id_bo && byId.has(m.id_bo)) {
      const l = conCua.get(m.id_bo) ?? []; l.push(m); conCua.set(m.id_bo, l);
    }
  }
  let mauDem = 0;
  const giaDinhTheoKhe = new Map<number, Array<{ bo: O360; con: O360[] }>>();
  for (const [boId, con] of conCua) {
    const bo = oTheoId.get(boId);
    const oCon = con.map((c) => oTheoId.get(c.id)).filter((o): o is O360 => !!o);
    if (!bo || oCon.length === 0) continue;
    const kheIdx = dois.indexOf(bo.member.doi);
    const l = giaDinhTheoKhe.get(kheIdx) ?? []; l.push({ bo, con: oCon }); giaDinhTheoKhe.set(kheIdx, l);
  }
  for (const [kheIdx, giaDinh] of [...giaDinhTheoKhe].sort((a, b) => a[0] - b[0])) {
    const yTren = VUNG_CAY.y0 + kheIdx * pitch + caoO; // đáy hàng bố
    const yDuoi = yTren + khe; // đỉnh hàng con
    const khoang = giaDinh.map((g) => {
      const xs = [tam(g.bo), ...g.con.map(tam)];
      return { g, x0: Math.min(...xs), x1: Math.max(...xs), lan: 0 };
    }).sort((a, b) => a.x0 - b.x0);
    const lanX1: number[] = [];
    for (const k of khoang) {
      let lan = lanX1.findIndex((x1) => x1 < k.x0 - 2);
      if (lan < 0) { lan = lanX1.length; lanX1.push(k.x1); } else lanX1[lan] = k.x1;
      k.lan = lan;
    }
    const soLan = Math.max(1, lanX1.length);
    for (const k of khoang) {
      const yLan = yTren + (khe * (k.lan + 1)) / (soLan + 1);
      const mau = MAU_DUONG[(mauDem++ * 7) % MAU_DUONG.length];
      const doan: Duong360['doan'] = [[tam(k.g.bo), yTren, tam(k.g.bo), yLan]];
      const xs = [tam(k.g.bo), ...k.g.con.map(tam)];
      doan.push([Math.min(...xs), yLan, Math.max(...xs), yLan]);
      for (const c of k.g.con) doan.push([tam(c), yLan, tam(c), yDuoi]);
      ket.duong.push({ loai: 'cha-con', mau, tuId: k.g.bo.member.id, denIds: k.g.con.map((c) => c.member.id), doan });
    }
  }

  // Đường vợ–chồng: nối đủ mọi vợ (kể cả cụ hai vợ), đi trên đỉnh ô trong khe
  // phía trên hàng để không cắt chữ; vợ kề chồng thì nối thẳng ngang giữa ô.
  for (const m of ms) {
    if (m.vai_tro !== 'vo_dau' || !m.id_chong) continue;
    const chong = oTheoId.get(m.id_chong);
    const vo = oTheoId.get(m.id);
    if (!chong || !vo) continue;
    const mau = MAU_DUONG[(mauDem++ * 7) % MAU_DUONG.length];
    const keNhau = Math.abs(tam(vo) - tam(chong)) < Math.max(chong.w, vo.w) * 2.2 && vo.y === chong.y;
    if (keNhau) {
      const y = chong.y + chong.h / 2;
      ket.duong.push({ loai: 'vo-chong', mau, tuId: m.id_chong, denIds: [m.id], doan: [[tam(chong), y, tam(vo), y]] });
    } else {
      const yLan = Math.min(chong.y, vo.y) - 6;
      ket.duong.push({
        loai: 'vo-chong', mau, tuId: m.id_chong, denIds: [m.id],
        doan: [
          [tam(chong), chong.y, tam(chong), yLan],
          [tam(chong), yLan, tam(vo), yLan],
          [tam(vo), yLan, tam(vo), vo.y],
        ],
      });
    }
  }
  return ket;
}
