/* 오답노트: 4분류 저장, 목록, 그림 지우개 */
import { $, showDialog, closeDialog, loadImage, confirmBox } from "./util.js";
import { notes } from "./db.js";
import { fillRich, fixNl } from "./rich.js";
import { exportPdf } from "./pdf.js";
import { CATS } from "./cats.js";
import { swipeSelect } from "./picker.js";
import { categoryBar, CAT_SHORT } from "./catbar.js";
import { exportBackup, readBackup, importBackup } from "./backup.js";
import { askMore } from "./noteask.js";


let curCat = 1; // 처음엔 "얻은 것 있음"
let catbar = null;
let sel = new Set(); // 꾹 눌러 고른 문제들 (id)
const selMode = () => sel.size > 0;
export const currentCat = () => curCat;

/** 문제 글 + 그림 + 질문/답을 저장 (원본 사진은 목록에서만 보임). 같은 id면 분류만 바뀜 */
export async function saveNote(n) {
  await notes.put({ id: n.id, t: n.t, cat: n.cat, text: n.text, tr: n.tr, ans: n.ans || "", memo: n.memo || "", keep: n.keep || [], img: n.img, qa: n.qa.map(x => ({ q: x.q, a: x.a, hl: x.hl || [] })), figs: n.figs.slice(), figs0: n.figs.slice() });
}

/* ── 그림 지우개 ── */
let figEdit = null;
const fcv = () => $("figCv");

async function openFigEdit(note, i) {
  figEdit = { note, i };
  const im = await loadImage(note.figs[i]), c = fcv();
  c.width = im.width; c.height = im.height; c.getContext("2d").drawImage(im, 0, 0);
  showDialog($("figDlg"));
}

function initFigEditor() {
  const c = fcv(); let last = null;
  const pos = e => { const b = c.getBoundingClientRect(); return { x: (e.clientX - b.left) * c.width / b.width, y: (e.clientY - b.top) * c.height / b.height } };
  const line = (a, b) => {
    const g = c.getContext("2d");
    g.strokeStyle = "#fff"; g.lineCap = g.lineJoin = "round"; g.lineWidth = +$("brush").value * c.width / 320;
    g.beginPath(); g.moveTo(a.x, a.y); g.lineTo(b.x, b.y); g.stroke();
  };
  c.onpointerdown = e => { c.setPointerCapture(e.pointerId); last = pos(e); line(last, last) };
  c.onpointermove = e => { if (!last) return; const p = pos(e); line(last, p); last = p };
  c.onpointerup = c.onpointercancel = () => { last = null };
  $("figReset").onclick = async () => { if (figEdit) fcv().getContext("2d").drawImage(await loadImage(figEdit.note.figs0[figEdit.i]), 0, 0) };
  $("figCancel").onclick = () => closeDialog($("figDlg"));
  $("figDone").onclick = async () => {
    if (!figEdit) return;
    figEdit.note.figs[figEdit.i] = fcv().toDataURL("image/jpeg", .88);
    await notes.put(figEdit.note);
    closeDialog($("figDlg")); renderNotes();
  };
}

/* ── 목록 ── */
const el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e };

/** 수정 화면: 문제 글, 질문, 답을 고치거나 지울 수 있음 (비우면 그 부분이 빠짐) */
function editCard(n, c) {
  c.textContent = "";
  const ta = (value, rows) => { const t = el("textarea", "ed"); t.value = value; t.rows = rows; t.addEventListener("input", () => { t.style.height = "auto"; t.style.height = t.scrollHeight + "px" }); return t };
  const body = ta(fixNl(n.tr || n.text || ""), 3), ansIn = ta(fixNl(n.ans || ""), 1), qas = (n.qa || []).map(x => ({ q: ta(fixNl(x.q), 1), a: ta(fixNl(x.a), 6) }));
  c.append(el("div", "note", "문제"), body, el("div", "note", "답 (모의고사 답지에 나와요)"), ansIn);
  qas.forEach(x => c.append(el("div", "note", "질문"), x.q, el("div", "note", "답 ([제목] 줄로 칸이 나뉘어요)"), x.a));
  const row = el("div", "row end mt"), cancel = el("button", "btn", "취소"), ok = el("button", "btn pri", "저장");
  cancel.type = ok.type = "button"; cancel.onclick = () => renderNotes();
  ok.onclick = async () => {
    if (n.tr) n.tr = body.value.trim(); else n.text = body.value.trim();
    n.ans = ansIn.value.trim();
    const old = n.qa || [];
    n.qa = qas.map((x, i) => { const a = x.a.value.trim(); return { q: x.q.value.trim(), a, hl: old[i] && old[i].a === a ? old[i].hl || [] : [] } }).filter(x => x.q || x.a);
    await notes.put(n); renderNotes();
  };
  row.append(cancel, ok); c.appendChild(row);
  c.querySelectorAll("textarea").forEach(t => { t.style.height = "auto"; t.style.height = Math.min(t.scrollHeight, 360) + "px" });
}

function card(n) {
  const c = el("div", "nc"), top = el("div", "top"), left = el("span", "tl");
  c.dataset.id = n.id;
  // 메모는 카드 맨 위. 눌러서 고치고, 아이콘으로 새로 적음
  const memoWrap = el("div", "memo-wrap");
  const paintMemo = () => {
    memoWrap.textContent = "";
    if (!n.memo) return;
    const b = el("div", "memo-box"); fillRich(b, n.memo); b.onclick = e => { if (!getSelection().toString()) editMemo() }; memoWrap.appendChild(b);
  };
  const editMemo = () => {
    memoWrap.textContent = "";
    const ta = el("textarea", "ed"); ta.value = n.memo || ""; ta.rows = 3; ta.placeholder = "메모";
    const fit = () => { ta.style.height = "auto"; ta.style.height = Math.min(ta.scrollHeight, 260) + "px" }; ta.addEventListener("input", fit);
    const row = el("div", "row end"), no = el("button", "btn", "취소"), ok = el("button", "btn pri", "저장");
    no.type = ok.type = "button"; no.onclick = paintMemo;
    ok.onclick = async () => { n.memo = ta.value.trim(); await notes.put(n); paintMemo() };
    row.append(no, ok); memoWrap.append(ta, row); setTimeout(() => { fit(); ta.focus() }, 0);
  };
  c.appendChild(memoWrap); paintMemo();
  // 끌어서 남긴 글 (문제 글 아래에 모아 보임, × 로 뺌)
  const keepWrap = el("div", "keep-wrap");
  const paintKeep = () => {
    keepWrap.textContent = "";
    if (!n.keep?.length) return;
    const box = el("div", "keep-box");
    n.keep.forEach(k => {
      const row = el("div", "keep-item"), t = el("div", "keep-t"); fillRich(t, k.t);
      const x = el("button", "x", "×"); x.type = "button"; x.setAttribute("aria-label", "남긴 글 빼기");
      x.onclick = async () => { n.keep = n.keep.filter(y => y.id !== k.id); await notes.put(n); paintKeep() };
      row.append(t, x); box.appendChild(row);
    });
    keepWrap.appendChild(box);
  };
  const mark = el("span", "selmark"); mark.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M7 12.5l3.2 3.2L17 8.8"/></svg>';
  left.append(mark, new Date(n.t).toLocaleDateString("ko-KR", { month: "long", day: "numeric" })); top.appendChild(left);
  c.classList.toggle("sel", sel.has(n.id));
  const del = el("button", "x", "×"); del.type = "button"; del.setAttribute("aria-label", "삭제");
  del.onclick = async () => {
    if (await confirmBox({ title: "진짜 삭제할까요?", msg: "삭제하면 되돌릴 수 없어요." })) { await notes.del(n.id); renderNotes() }
  };
  const edit = el("button", "x", ""); edit.type = "button"; edit.setAttribute("aria-label", "수정");
  edit.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 20h4L19 9a2.1 2.1 0 0 0-3-3L5 17z"/><path d="M14.5 7.5l3 3"/></svg>';
  edit.onclick = () => editCard(n, c);
  const askBtn = el("button", "x", ""); askBtn.type = "button"; askBtn.setAttribute("aria-label", "이 문제에 질문하기");
  askBtn.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 5h14a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2h-7l-4 3.5V17H5a2 2 0 0 1-2-2V7a2 2 0 0 1 2-2z"/></svg>';
  const memoBtn = el("button", "x", ""); memoBtn.type = "button"; memoBtn.setAttribute("aria-label", "메모");
  memoBtn.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="4" y="4" width="16" height="16" rx="3"/><path d="M12 8.5v7M8.5 12h7"/></svg>';
  memoBtn.onclick = editMemo;
  const acts = el("span", "acts"); acts.append(askBtn, memoBtn, edit, del); top.appendChild(acts); c.appendChild(top);
  const pt = el("div", "pt"); fillRich(pt, n.tr || n.text || (n.img ? "(사진 문제)" : "")); c.appendChild(pt);
  c.appendChild(keepWrap); paintKeep();

  const dt = el("details"); dt.appendChild(el("summary", null, "자세히"));
  if (n.figs?.length) {
    const fw = el("div", "figs");
    n.figs.forEach((f, i) => {
      const w = el("span"), im = new Image(); im.alt = "문제 그림"; im.src = f; w.appendChild(im);
      const eb = el("button", "lk", "지우개"); eb.type = "button"; eb.onclick = () => openFigEdit(n, i); w.appendChild(eb);
      fw.appendChild(w);
    });
    dt.appendChild(fw);
  }
  (n.qa || []).forEach(x => {
    dt.appendChild(el("div", "q", "Q. " + x.q)); const a = el("div");
    fillRich(a, x.a, { pager: true, lines: true, hl: x.hl, ctx: {
      getHl: () => x.hl || (x.hl = []),
      setHl: list => { x.hl = list; notes.put(n) },
      addKeep: async text => { if (!text) return ""; n.keep = [...(n.keep || []), { id: "k" + Date.now().toString(36) + Math.random().toString(36).slice(2, 5), t: text }]; await notes.put(n); paintKeep(); return "오답노트에 남겼어요" },
      addMemo: async text => { if (!text) return ""; n.memo = n.memo ? n.memo + "\n" + text : text; await notes.put(n); paintMemo(); return "메모에 넣었어요" },
    } });
    dt.appendChild(a);
  });
  if (n.img) {
    const od = el("div", "note orig", "원본 사진 (PDF에는 안 들어가요)"), im = new Image(); im.alt = "원본 사진"; im.src = n.img; od.appendChild(im); dt.appendChild(od);
  }
  // 그 자리에서 더 질문하기: 답이 이 카드에 이어 붙음
  const form = el("form", "nq-form"), inp = el("input"), send = el("button", "btn pri", "질문"), st = el("div", "note nq-st");
  inp.type = "text"; inp.placeholder = "이 문제에서 더 궁금한 점"; inp.setAttribute("aria-label", "이 문제에 질문하기"); inp.autocomplete = "off"; send.type = "submit";
  form.append(inp, send); dt.append(form, st);
  form.onsubmit = async e => {
    e.preventDefault();
    const q = inp.value.trim();
    if (!q || send.disabled) return;
    send.disabled = true; st.textContent = "답을 쓰는 중…";
    try {
      const a = await askMore(n, q);
      n.qa = [...(n.qa || []), { q, a, hl: [] }]; await notes.put(n);
      const nc = card(n); nc.querySelector("details").open = true; c.replaceWith(nc); // 새 답이 보이게 카드를 다시 그림
      nc.querySelector(".nq-form input")?.focus({ preventScroll: true });
    } catch (err) { st.textContent = err.message || "문제가 생겼어요."; send.disabled = false }
  };
  askBtn.onclick = () => { dt.open = true; c.scrollIntoView({ block: "nearest" }); setTimeout(() => inp.focus(), 50) };
  c.appendChild(dt);
  return c;
}

/** 선택 상태를 화면에 반영 (선택이 있으면 선택 모드) */
function paintSel() {
  const list = $("noteList");
  list.classList.toggle("sel-mode", selMode());
  list.querySelectorAll(".nc").forEach(c => c.classList.toggle("sel", sel.has(c.dataset.id)));
  $("selSheet").classList.toggle("hide", !selMode()); $("exportBar").classList.toggle("hide", selMode()); $("backupBar").classList.toggle("hide", selMode());
  $("selCount").textContent = sel.size + "개 선택";
}
function toggleSel(id, on) { if (on ?? !sel.has(id)) sel.add(id); else sel.delete(id); paintSel() }

async function renderNotes() {
  const all = (await notes.all()).sort((a, b) => b.t - a.t);
  const cnt = {}; all.forEach(x => { cnt[x.cat] = (cnt[x.cat] || 0) + 1 }); catbar.setCounts(cnt);
  const list = $("noteList"), mine = all.filter(x => x.cat === curCat);
  list.textContent = "";
  if (!mine.length) list.appendChild(el("div", "note", "저장된 문제가 없어요."));
  else mine.forEach(n => list.appendChild(card(n)));
  sel = new Set([...sel].filter(id => mine.some(n => n.id === id))); paintSel();
}

export function initNotes() {
  initFigEditor();
  // 분류 선택: 아이콘 아래 이름이 있는 버튼 (눌러서 선택)
  catbar = categoryBar({ value: curCat, showCount: true, onChange: cat => { curCat = cat; sel.clear(); renderNotes() } });
  $("noteTabs").replaceChildren(catbar.el);
  swipeSelect($("pdfScope"), "PDF 범위 (위아래로 쓸어서 선택)");
  $("btnNote").onclick = async () => { $("pdfMsg").textContent = ""; await renderNotes(); showDialog($("noteDlg")) };
  $("noteClose").onclick = () => closeDialog($("noteDlg"));
  const run = mode => exportPdf(mode, { scope: $("pdfScope").value, cat: curCat, setMsg: t => { $("pdfMsg").textContent = t }, busy: b => { $("pdfExam").disabled = $("pdfNote").disabled = $("pdfVar").disabled = b } });
  $("pdfExam").onclick = () => run("exam");
  $("pdfNote").onclick = () => run("note");
  $("pdfVar").onclick = () => run("variant");
  initSelection(); initBackup();
}

/* ── 꾹 눌러서 여러 개 고르기 → 삭제 / 그 문제들만 변형 문제 만들기 ── */
function initSelection() {
  const list = $("noteList");
  let timer = null, sx = 0, sy = 0, suppress = false;
  const cancel = () => { clearTimeout(timer); timer = null };
  list.addEventListener("pointerdown", e => {
    const c = e.target.closest(".nc");
    if (!c || e.target.closest("button, textarea, input, .rich-root, .memo-box")) return;
    sx = e.clientX; sy = e.clientY; cancel();
    timer = setTimeout(() => { timer = null; suppress = true; toggleSel(c.dataset.id, true) }, 500);
  });
  list.addEventListener("pointermove", e => { if (timer && Math.hypot(e.clientX - sx, e.clientY - sy) > 10) cancel() });
  for (const t of ["pointerup", "pointercancel", "pointerleave"]) list.addEventListener(t, () => {
    cancel();
    // 꾹 누른 뒤 손을 뗄 때 오는 클릭은 무시. 터치에서는 클릭이 안 올 수도 있어서 잠시 뒤 해제
    if (suppress) setTimeout(() => { suppress = false }, 300);
  });
  list.addEventListener("contextmenu", e => { if (e.target.closest(".nc")) e.preventDefault() });
  // 선택 모드에서는 카드를 누르면 선택/해제, 꾹 누른 직후의 클릭은 무시
  list.addEventListener("click", e => {
    const c = e.target.closest(".nc");
    if (suppress) { suppress = false; e.preventDefault(); e.stopPropagation(); return }
    if (!selMode() || !c) return;
    e.preventDefault(); e.stopPropagation(); toggleSel(c.dataset.id);
  }, true);
  $("selCancel").onclick = () => { sel.clear(); paintSel() };
  // 꾹 눌러 고른 문제들의 분류(난이도)를 한꺼번에 바꿈
  const mover = categoryBar({ onChange: async cat => {
    const ids = [...sel]; if (!ids.length) return;
    for (const id of ids) { const n = await notes.get(id); if (n) { n.cat = cat; await notes.put(n) } }
    curCat = cat; catbar.select(cat); sel.clear(); mover.select(null);
    await renderNotes(); $("pdfMsg").textContent = `${ids.length}개를 '${CAT_SHORT[cat]}'(으)로 옮겼어요.`;
  } });
  $("selCat").appendChild(mover.el);
  $("selDel").onclick = async () => {
    const n = sel.size;
    if (!n || !(await confirmBox({ title: "진짜 삭제할까요?", msg: `선택한 ${n}개를 삭제하면 되돌릴 수 없어요.` }))) return;
    for (const id of [...sel]) await notes.del(id);
    sel.clear(); renderNotes();
  };
  // 고른 문제들만 모의고사 / 변형 모의고사 / 오답노트 PDF로
  const runSel = mode => {
    if (!sel.size) return;
    exportPdf(mode, { ids: new Set(sel), scope: "cat", cat: curCat, setMsg: t => { $("pdfMsg").textContent = t },
      busy: b => { for (const id of ["selExam", "selVar", "selNote", "selDel", "selExport"]) $(id).disabled = b } });
  };
  $("selExam").onclick = () => runSel("exam");
  $("selVar").onclick = () => runSel("variant");
  $("selNote").onclick = () => runSel("note");
}

/* ── 백업 파일: 전체/꾹 눌러 고른 문제 내보내기, 파일에서 불러오기 ── */
function initBackup() {
  const msg = t => { $("pdfMsg").textContent = t };
  const run = async ids => {
    try { const n = await exportBackup(ids); msg(`${n}개를 백업 파일로 저장했어요.`) } catch (e) { msg(e.message || "백업하지 못했어요.") }
  };
  $("bkExport").onclick = () => run(null);
  $("selExport").onclick = () => { if (sel.size) run(new Set(sel)) };
  $("bkImport").onclick = () => $("bkFile").click();
  $("bkFile").onchange = async e => {
    const f = e.target.files[0]; e.target.value = "";
    if (!f) return;
    try {
      const list = await readBackup(f);
      if (!(await confirmBox({ title: "백업을 불러올까요?", msg: `${list.length}개의 문제를 불러와요. 같은 문제는 백업 내용으로 바뀌어요.`, ok: "불러오기" }))) return;
      await importBackup(list); await renderNotes(); msg(`${list.length}개를 불러왔어요.`);
    } catch (err) { msg(err.message || "불러오지 못했어요.") }
  };
}
