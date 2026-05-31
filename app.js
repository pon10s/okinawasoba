// app.js — ランキング表示／詳細／登録・編集・削除／バックアップ
// データは Store（storage.js＝localStorage）を通して読み書きする。

// ----- スコア項目の定義（表示名） -----
const SCORE_LABELS = {
  noodle: "麺",
  meat: "肉",
  soup: "スープ",
};

// ----- 沖縄11市（あいうえお順）＋その他 -----
const OKINAWA_CITIES = [
  "石垣市", "糸満市", "浦添市", "うるま市", "沖縄市", "宜野湾市",
  "豊見城市", "名護市", "那覇市", "南城市", "宮古島市",
];
const OTHER_CITY = "その他";

// ----- 沖縄そばのSVGイラスト（ヘッダーと空状態で共用） -----
// 絵文字🍜に近い構図：箸・なると・ねぎ・麺・湯気。配色はサイトのトーンに合わせる。
function bowlSvg(size) {
  return `
  <svg class="bowl-svg" width="${size}" height="${size}" viewBox="0 0 64 64" aria-hidden="true">
    <!-- 湯気 -->
    <g fill="none" stroke="#E8A33D" stroke-width="2.3" stroke-linecap="round" opacity="0.6">
      <path d="M27 13c-3-2.6 1-5.4-2-8.4"/>
      <path d="M35 11c-3-2.6 1-5.4-2-8.4"/>
    </g>
    <!-- 箸（丼の上に斜めに渡す） -->
    <g stroke-linecap="round">
      <line x1="11" y1="26" x2="52" y2="8" stroke="#C68A4E" stroke-width="2.6"/>
      <line x1="12" y1="30" x2="53" y2="12" stroke="#C68A4E" stroke-width="2.6"/>
      <line x1="11" y1="26" x2="16" y2="23.8" stroke="#9C5E2E" stroke-width="2.6"/>
      <line x1="12" y1="30" x2="17" y2="27.8" stroke="#9C5E2E" stroke-width="2.6"/>
    </g>
    <!-- どんぶり本体 -->
    <path d="M6 27 H58 a2.5 2.5 0 0 1 2.5 2.7 A27 27 0 0 1 32 56 A27 27 0 0 1 3.5 29.7 A2.5 2.5 0 0 1 6 27 Z"
          fill="#FBF6EE" stroke="#9C5E2E" stroke-width="2.2" stroke-linejoin="round"/>
    <!-- スープ -->
    <path d="M9.5 30 H54.5 A22.5 22.5 0 0 1 32 49.5 A22.5 22.5 0 0 1 9.5 30 Z" fill="#E8A33D"/>
    <!-- 麺 -->
    <g fill="none" stroke="#FBE3A8" stroke-width="1.9" stroke-linecap="round">
      <path d="M14 33c5 3 10 3 15 0"/>
      <path d="M31 36c5 2 11 1 16 -2.5"/>
    </g>
    <!-- なると（渦巻きかまぼこ） -->
    <circle cx="23" cy="37" r="4" fill="#fff" stroke="#E0708A" stroke-width="1.3"/>
    <circle cx="23" cy="37" r="1.5" fill="none" stroke="#E0708A" stroke-width="1.1"/>
    <!-- 青ねぎ -->
    <circle cx="40" cy="35" r="1.8" fill="#7FA86B"/>
    <circle cx="44.5" cy="38.5" r="1.6" fill="#7FA86B"/>
    <!-- 帯（模様） -->
    <path d="M5 24.5 H59" stroke="#C8702D" stroke-width="2.1" stroke-linecap="round"/>
  </svg>`;
}

// ----- 記入済みか判定（null/undefined/空 は未記入。0 は記入済み） -----
function isEntered(val) {
  return typeof val === "number" && !Number.isNaN(val);
}

// ----- 記入済み項目の合計 -----
function sumEntered(shop) {
  return Object.values(shop.scores).reduce((a, b) => (isEntered(b) ? a + b : a), 0);
}

// ----- 総合点（保存値を優先。無ければ記入済みの合計） -----
function calcTotal(shop) {
  return isEntered(shop.total) ? shop.total : sumEntered(shop);
}

// ----- 状態 -----
let currentSort = "total"; // "total" | "visited"

// ----- 並び替え（データは Store＝localStorage から取得） -----
function getSortedShops() {
  const shops = [...Store.getAll()];
  if (currentSort === "visited") {
    // 訪問日の新しい順。未入力は末尾へ。
    shops.sort((a, b) => {
      const da = a.visitedDate || "";
      const db = b.visitedDate || "";
      if (!da && !db) return 0;
      if (!da) return 1;
      if (!db) return -1;
      return db.localeCompare(da);
    });
  } else {
    shops.sort((a, b) => calcTotal(b) - calcTotal(a));
  }
  return shops;
}

// ----- ランキング一覧を描画 -----
function renderRanking() {
  const list = document.getElementById("ranking-list");
  const shops = getSortedShops();
  list.innerHTML = "";

  // 件数表示
  const countEl = document.getElementById("shop-count");
  if (countEl) countEl.textContent = shops.length > 0 ? `全 ${shops.length} 件` : "";

  // データが0件のときの案内
  if (shops.length === 0) {
    const empty = document.createElement("li");
    empty.className = "empty-state";
    empty.innerHTML = `
      <div class="empty-bowl">${bowlSvg(72)}</div>
      <p class="empty-title">まだお店が登録されていません</p>
      <p class="empty-text">右下の「＋」ボタンから、<br>食べた沖縄そばを記録しましょう。</p>
    `;
    list.appendChild(empty);
    return;
  }

  shops.forEach((shop, index) => {
    const rank = index + 1;
    const total = calcTotal(shop);
    const isFirst = currentSort === "total" && rank === 1;

    const rankClass = rank <= 3 ? " is-rank" + rank : "";
    const li = document.createElement("li");
    li.className = "shop-card" + (isFirst ? " is-first" : "") + rankClass;
    li.innerHTML = `
      ${shop.revisit ? '<span class="revisit-star" title="また行きたい" aria-label="また行きたい">★</span>' : ""}
      ${rankBadge(rank)}
      <div class="shop-info">
        <h2 class="shop-name">${escapeHtml(shop.name)}</h2>
        <p class="shop-meta">${escapeHtml(shop.area || "")}${shop.visitedDate ? " ・ " + shop.visitedDate : ""}</p>
      </div>
      <div class="shop-scores">${scoreChips(shop)}</div>
      <div class="shop-total">
        <span class="total-num">${total}</span><span class="total-max">/30</span>
      </div>
    `;
    li.addEventListener("click", () => openDetail(shop));
    list.appendChild(li);
  });
}

// ----- 一覧用：麺・肉・スープの点数（総合点の左に縦積み・未記入は出さない） -----
function scoreChips(shop) {
  return Object.keys(SCORE_LABELS)
    .filter((key) => isEntered(shop.scores[key]))
    .map((key) => {
      const val = shop.scores[key];
      return `<span class="chip"><span class="chip-label">${SCORE_LABELS[key]}</span><span class="chip-val">${val}</span></span>`;
    })
    .join("");
}

// ----- 順位バッジ：1〜3位はSVGメダル、4位以下は●番号バッジ -----
function rankBadge(rank) {
  if (rank <= 3) return `<div class="rank-badge">${medalSvg(rank)}</div>`;
  const big = String(rank).length >= 3 ? " is-big" : "";
  return `<div class="rank-badge"><span class="rank-num${big}">${rank}</span></div>`;
}

// 金・銀・銅のグラデーションSVGメダル（リボン付き）
function medalSvg(rank) {
  const palette = {
    1: { a: "#FCE89B", b: "#E0A93B", c: "#B5791E", ribbon: "#D94F4F" },
    2: { a: "#EFF2F5", b: "#B9C2CC", c: "#8A96A3", ribbon: "#6D8AB0" },
    3: { a: "#F2C9A0", b: "#CD8E54", c: "#9C5E2E", ribbon: "#7FA86B" },
  }[rank];
  const id = "g" + rank;
  return `
    <svg class="medal" viewBox="0 0 40 48" width="40" height="48" aria-hidden="true">
      <defs>
        <linearGradient id="${id}" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stop-color="${palette.a}"/>
          <stop offset="0.55" stop-color="${palette.b}"/>
          <stop offset="1" stop-color="${palette.c}"/>
        </linearGradient>
      </defs>
      <path d="M13 2 L20 22 L13 24 L7 6 Z" fill="${palette.ribbon}" opacity="0.9"/>
      <path d="M27 2 L33 6 L27 24 L20 22 Z" fill="${palette.ribbon}"/>
      <circle cx="20" cy="32" r="13" fill="url(#${id})" stroke="${palette.c}" stroke-width="1.2"/>
      <circle cx="20" cy="32" r="9" fill="none" stroke="#fff" stroke-opacity="0.45" stroke-width="1"/>
      <text x="20" y="36.5" text-anchor="middle" font-size="11" font-weight="900"
            fill="#fff" fill-opacity="0.95" font-family="'Zen Maru Gothic',sans-serif">${rank}</text>
    </svg>`;
}

// ----- 詳細モーダル -----
function openDetail(shop) {
  const total = calcTotal(shop);
  const body = document.getElementById("detail-body");

  const scoreRows = Object.keys(SCORE_LABELS)
    .filter((key) => isEntered(shop.scores[key]))
    .map((key) => {
      const val = shop.scores[key];
      return `
      <div class="score-row">
        <span class="score-label">${SCORE_LABELS[key]}</span>
        <span class="score-bar-wrap"><span class="score-bar" style="width:${val * 10}%"></span></span>
        <span class="score-val">${val} / 10</span>
      </div>
    `;
    }).join("");

  // 全部未記入のときは細項目を出さず、控えめな注記を出す
  const scoreSection = scoreRows || '<p class="detail-noscore">細項目（麺・肉・スープ）は未記入</p>';

  const mapLink = shop.mapUrl
    ? `<a class="detail-map-link" href="${escapeHtml(shop.mapUrl)}" target="_blank" rel="noopener noreferrer">
         <svg viewBox="0 0 24 24" width="15" height="15" aria-hidden="true"><path fill="currentColor" d="M12 2a7 7 0 0 0-7 7c0 5 7 13 7 13s7-8 7-13a7 7 0 0 0-7-7Zm0 9.5A2.5 2.5 0 1 1 12 6a2.5 2.5 0 0 1 0 5.5Z"/></svg>
         Googleマップで開く
       </a>`
    : "";

  body.innerHTML = `
    <h2 class="detail-name">${escapeHtml(shop.name)}</h2>
    ${shop.area ? `<p class="detail-meta">${escapeHtml(shop.area)}</p>` : ""}
    ${mapLink}
    ${shop.comment ? `<p class="detail-comment">${escapeHtml(shop.comment)}</p>` : ""}
    ${scoreSection}
    <div class="detail-total">
      <span>総合点</span>
      <span><span class="total-num">${total}</span> / 30</span>
    </div>
    <p class="detail-extra">
      訪問日：${shop.visitedDate || "—"}
      ${shop.revisit ? '<span class="revisit-mark"><span class="revisit-star">★</span>また行きたい</span>' : ""}
    </p>
    <div class="detail-foot">
      <div class="detail-foot-left">
        <button type="button" class="icon-btn" id="edit-btn">編集</button>
        <button type="button" class="icon-btn icon-btn-danger" id="delete-btn">削除</button>
      </div>
      <button type="button" class="share-btn" id="share-btn">
        <svg viewBox="0 0 24 24" width="16" height="16" aria-hidden="true"><path fill="currentColor" d="M18 16a3 3 0 0 0-2.4 1.2l-6.1-3.1a3 3 0 0 0 0-2.2l6.1-3.1a3 3 0 1 0-.7-1.8l-6.1 3.1a3 3 0 1 0 0 5.8l6.1 3.1A3 3 0 1 0 18 16Z"/></svg>
        共有
      </button>
    </div>
  `;

  body.querySelector("#share-btn").addEventListener("click", () => shareShop(shop));
  body.querySelector("#edit-btn").addEventListener("click", () => { closeDetail(); openForm(shop); });
  body.querySelector("#delete-btn").addEventListener("click", () => confirmDelete(shop));

  document.getElementById("detail-modal").hidden = false;
}

function closeDetail() {
  document.getElementById("detail-modal").hidden = true;
}

// ----- 共有：そのお店の内容を共有（対応端末は共有シート、非対応はコピー） -----
function buildShareText(shop) {
  const total = calcTotal(shop);
  const lines = [`${shop.name}（総合点 ${total}/30）`];
  if (shop.area) lines.push(shop.area);
  const entered = Object.keys(SCORE_LABELS).filter((k) => isEntered(shop.scores[k]));
  if (entered.length) {
    lines.push(entered.map((k) => `${SCORE_LABELS[k]}${shop.scores[k]}`).join(" / "));
  }
  if (shop.comment) lines.push(shop.comment);
  if (shop.mapUrl) lines.push(shop.mapUrl);
  lines.push("― 森田元教授の沖縄そばランキング");
  return lines.join("\n");
}

async function shareShop(shop) {
  const text = buildShareText(shop);
  // 1) 共有シート（スマホ等）
  if (navigator.share) {
    try {
      await navigator.share({ title: shop.name, text });
      return;
    } catch (e) {
      if (e && e.name === "AbortError") return; // ユーザーがキャンセル
      // それ以外は下のコピーにフォールバック
    }
  }
  // 2) クリップボードにコピー
  if (await copyToClipboard(text)) {
    showToast("内容をコピーしました📋");
  } else {
    showToast("コピーできませんでした");
  }
}

// クリップボードへコピー（新APIを試し、ダメなら旧式にフォールバック）
async function copyToClipboard(text) {
  try {
    if (navigator.clipboard && window.isSecureContext) {
      await navigator.clipboard.writeText(text);
      return true;
    }
  } catch (e) { /* 下の旧式へ */ }
  try {
    const ta = document.createElement("textarea");
    ta.value = text;
    ta.style.position = "fixed";
    ta.style.opacity = "0";
    document.body.appendChild(ta);
    ta.select();
    const ok = document.execCommand("copy");
    document.body.removeChild(ta);
    return ok;
  } catch (e) {
    return false;
  }
}

// ----- トースト（軽い通知） -----
let toastTimer = null;
function showToast(message) {
  let el = document.getElementById("toast");
  if (!el) {
    el = document.createElement("div");
    el.id = "toast";
    el.className = "toast";
    document.body.appendChild(el);
  }
  el.textContent = message;
  el.classList.add("is-show");
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => el.classList.remove("is-show"), 2200);
}

// ----- HTMLエスケープ（ダミーでも習慣として安全に） -----
function escapeHtml(str) {
  return String(str)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

// =====================================================================
//  登録・編集フォーム
// =====================================================================
function f(id) { return document.getElementById(id); }

// 場所プルダウンの中身を作る
function buildAreaOptions() {
  const sel = f("f-area");
  sel.innerHTML =
    '<option value="">（選択しない）</option>' +
    OKINAWA_CITIES.map((c) => `<option value="${c}">${c}</option>`).join("") +
    `<option value="${OTHER_CITY}">${OTHER_CITY}（手入力）</option>`;
}

// フォームを開く（shop を渡すと編集、無ければ新規）
function openForm(shop) {
  const isEdit = !!shop;
  f("form-title").textContent = isEdit ? "お店を編集" : "お店を追加";
  f("f-id").value = isEdit ? shop.id : "";
  f("f-name").value = isEdit ? shop.name || "" : "";
  f("f-map").value = isEdit ? shop.mapUrl || "" : "";
  f("f-date").value = isEdit ? shop.visitedDate || "" : "";
  f("f-comment").value = isEdit ? shop.comment || "" : "";
  f("f-revisit").checked = isEdit ? !!shop.revisit : false;

  // 場所：該当する市があれば選択、なければ「その他」＋手入力
  const area = isEdit ? shop.area || "" : "";
  if (area && !OKINAWA_CITIES.includes(area)) {
    f("f-area").value = OTHER_CITY;
    f("f-area-other").value = area;
  } else {
    f("f-area").value = area;
    f("f-area-other").value = "";
  }
  toggleAreaOther();

  // 細項目
  const sc = isEdit ? shop.scores || {} : {};
  f("f-noodle").value = isEntered(sc.noodle) ? sc.noodle : "";
  f("f-meat").value = isEntered(sc.meat) ? sc.meat : "";
  f("f-soup").value = isEntered(sc.soup) ? sc.soup : "";

  // 総合点（編集時は保存値、新規は空）
  f("f-total").value = isEdit && isEntered(shop.total) ? shop.total : "";

  hideFormError();
  syncTotalFromScores();
  f("form-modal").hidden = false;
  setTimeout(() => f("f-name").focus(), 50);
}

function closeForm() { f("form-modal").hidden = true; }

// 「その他」選択時だけ手入力欄を出す
function toggleAreaOther() {
  f("f-area-other-wrap").hidden = f("f-area").value !== OTHER_CITY;
}

// 細項目の入力状態（"all" 3つ入力 / "none" 3つ空 / "partial" 中途半端）
function scoreInputState() {
  const vals = ["f-noodle", "f-meat", "f-soup"].map((id) => f(id).value.trim());
  const filled = vals.filter((v) => v !== "").length;
  if (filled === 0) return "none";
  if (filled === 3) return "all";
  return "partial";
}

// 細項目3つ揃っていれば総合点を自動セット（読み取り専用）。空なら手入力可。
function syncTotalFromScores() {
  const total = f("f-total");
  const hint = f("f-total-hint");
  const state = scoreInputState();
  if (state === "all") {
    const sum = ["f-noodle", "f-meat", "f-soup"].reduce((a, id) => a + Number(f(id).value), 0);
    total.value = sum;
    total.readOnly = true;
    total.classList.add("is-auto");
    hint.textContent = "（自動計算）";
  } else {
    total.readOnly = false;
    total.classList.remove("is-auto");
    hint.textContent = state === "none" ? "（手入力）" : "";
  }
}

function showFormError(msg) {
  const el = f("form-error");
  el.textContent = msg;
  el.hidden = false;
}
function hideFormError() { f("form-error").hidden = true; }

// http/https のURLだけ許可（不正は弾く）
function sanitizeUrl(url) {
  const u = (url || "").trim();
  if (!u) return "";
  try {
    const parsed = new URL(u);
    if (parsed.protocol === "http:" || parsed.protocol === "https:") return u;
  } catch (e) { /* 不正 */ }
  return null; // null = 不正
}

// 0〜max の整数として読む（空は null）
function readIntOrNull(value, max) {
  const v = value.trim();
  if (v === "") return null;
  const n = Number(v);
  if (!Number.isInteger(n) || n < 0 || n > max) return NaN; // NaN = 範囲外
  return n;
}

// フォーム送信
function onFormSubmit(e) {
  e.preventDefault();
  hideFormError();

  const name = f("f-name").value.trim();
  if (!name) { showFormError("店名を入力してください。"); return; }

  // 場所
  let area = f("f-area").value;
  if (area === OTHER_CITY) area = f("f-area-other").value.trim();
  if (area === "") area = "";

  // マップURL
  const mapUrl = sanitizeUrl(f("f-map").value);
  if (mapUrl === null) { showFormError("マップのリンクは http/https のURLにしてください。"); return; }

  // 細項目
  const state = scoreInputState();
  if (state === "partial") {
    showFormError("麺・肉・スープは3つすべて入力するか、すべて空にしてください。");
    return;
  }
  let scores = { noodle: null, meat: null, soup: null };
  if (state === "all") {
    const n = readIntOrNull(f("f-noodle").value, 10);
    const m = readIntOrNull(f("f-meat").value, 10);
    const s = readIntOrNull(f("f-soup").value, 10);
    if ([n, m, s].some((x) => Number.isNaN(x))) {
      showFormError("麺・肉・スープは 0〜10 の数字で入力してください。");
      return;
    }
    scores = { noodle: n, meat: m, soup: s };
  }

  // 総合点
  const total = readIntOrNull(f("f-total").value, 30);
  if (total === null) { showFormError("総合点を入力してください。"); return; }
  if (Number.isNaN(total)) { showFormError("総合点は 0〜30 の数字で入力してください。"); return; }
  if (state === "all") {
    const sum = scores.noodle + scores.meat + scores.soup;
    if (sum !== total) { showFormError("点数が合いません（麺・肉・スープの合計と総合点が一致しません）。"); return; }
  }

  // 保存データ
  const data = {
    name, area,
    mapUrl: mapUrl || "",
    visitedDate: f("f-date").value || "",
    comment: f("f-comment").value.trim(),
    revisit: f("f-revisit").checked,
    scores, total,
  };

  const id = f("f-id").value;
  if (id) {
    Store.update(id, data);
    showToast("更新しました");
  } else {
    Store.add(data);
    showToast("追加しました");
  }
  closeForm();
  renderRanking();
}

// =====================================================================
//  削除（確認ダイアログ）
// =====================================================================
let pendingDeleteId = null;

function confirmDelete(shop) {
  pendingDeleteId = shop.id;
  f("confirm-message").textContent = `「${shop.name}」を本当に削除しますか？`;
  f("confirm-modal").hidden = false;
}
function closeConfirm() { f("confirm-modal").hidden = true; pendingDeleteId = null; }
function doDelete() {
  if (pendingDeleteId) {
    Store.remove(pendingDeleteId);
    showToast("削除しました");
  }
  closeConfirm();
  closeDetail();
  renderRanking();
}

// =====================================================================
//  バックアップ（書き出し・読み込み）
// =====================================================================
function exportData() {
  const data = JSON.stringify(Store.getAll(), null, 2);
  const blob = new Blob([data], { type: "application/json" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  const stamp = new Date().toISOString().slice(0, 10);
  a.href = url;
  a.download = `沖縄そばランキング_backup_${stamp}.json`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
  showToast("バックアップを書き出しました");
}

function importData(file) {
  const reader = new FileReader();
  reader.onload = () => {
    try {
      const parsed = JSON.parse(reader.result);
      if (!Array.isArray(parsed)) throw new Error("形式が違います");
      if (!confirm(`${parsed.length}件のデータを読み込みます。今のデータは置き換えられます。よろしいですか？`)) return;
      Store.save(parsed);
      renderRanking();
      showToast("読み込みました");
    } catch (e) {
      showToast("読み込みに失敗しました（JSON形式を確認）");
    }
  };
  reader.readAsText(file);
}

// =====================================================================
//  初期化・イベント登録
// =====================================================================
function init() {
  // ヘッダーのロゴ（空状態と同じSVGを使う）
  const titleBowl = document.getElementById("title-bowl");
  if (titleBowl) titleBowl.innerHTML = bowlSvg(46);

  buildAreaOptions();

  // 並び替えボタン
  document.querySelectorAll(".sort-btn").forEach((btn) => {
    btn.addEventListener("click", () => {
      currentSort = btn.dataset.sort;
      document.querySelectorAll(".sort-btn").forEach((b) => b.classList.remove("is-active"));
      btn.classList.add("is-active");
      renderRanking();
    });
  });

  // 詳細モーダルを閉じる
  document.querySelectorAll("[data-close]").forEach((el) => {
    el.addEventListener("click", closeDetail);
  });
  // フォームモーダルを閉じる
  document.querySelectorAll("[data-form-close]").forEach((el) => {
    el.addEventListener("click", closeForm);
  });
  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape") { closeDetail(); closeForm(); closeConfirm(); }
  });

  // FAB（新規追加）
  f("fab-add").addEventListener("click", () => openForm(null));

  // フォーム
  f("shop-form").addEventListener("submit", onFormSubmit);
  f("f-area").addEventListener("change", toggleAreaOther);
  ["f-noodle", "f-meat", "f-soup"].forEach((id) => {
    f(id).addEventListener("input", syncTotalFromScores);
  });

  // 確認ダイアログ
  f("confirm-cancel").addEventListener("click", closeConfirm);
  f("confirm-ok").addEventListener("click", doDelete);

  // バックアップ
  f("export-btn").addEventListener("click", exportData);
  f("import-btn").addEventListener("click", () => f("import-file").click());
  f("import-file").addEventListener("change", (e) => {
    if (e.target.files && e.target.files[0]) importData(e.target.files[0]);
    e.target.value = ""; // 同じファイルを再選択できるように
  });

  renderRanking();
}

document.addEventListener("DOMContentLoaded", init);
