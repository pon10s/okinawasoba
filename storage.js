// storage.js — データの保存・読み込み層（localStorage）
// 画面（app.js）はここ（Store）を通してデータを読み書きする。
// フェーズ3の登録・編集フォームから add / update / remove を使う想定。

const Store = {
  // 保存キー。データ構造を変えたら末尾の番号を上げる（v1 → v2 …）
  KEY: "morita-soba-ranking/shops/v1",

  // localStorage から読む（無ければ null）
  load() {
    try {
      const raw = localStorage.getItem(this.KEY);
      return raw ? JSON.parse(raw) : null;
    } catch (e) {
      console.warn("データの読み込みに失敗しました", e);
      return null;
    }
  },

  // localStorage へ保存（成功したら true）
  save(shops) {
    try {
      localStorage.setItem(this.KEY, JSON.stringify(shops));
      return true;
    } catch (e) {
      console.error("データの保存に失敗しました", e);
      return false;
    }
  },

  // 全件取得。初回（未保存）はサンプルで初期化して保存する
  getAll() {
    let shops = this.load();
    if (!shops) {
      // 初回はダミーデータを種として入れる（typeof で sample.js の有無を確認）
      shops = typeof SAMPLE_SHOPS !== "undefined" ? deepCopy(SAMPLE_SHOPS) : [];
      this.save(shops);
    }
    return shops;
  },

  // 1件追加（id が無ければ採番）
  add(shop) {
    const shops = this.getAll();
    if (!shop.id) shop.id = genId();
    shops.push(shop);
    this.save(shops);
    return shop;
  },

  // 1件更新（id で探して patch をマージ）
  update(id, patch) {
    const shops = this.getAll();
    const i = shops.findIndex((s) => s.id === id);
    if (i === -1) return null;
    shops[i] = Object.assign({}, shops[i], patch);
    this.save(shops);
    return shops[i];
  },

  // 1件削除
  remove(id) {
    const shops = this.getAll().filter((s) => s.id !== id);
    this.save(shops);
  },

  // 全消去（保存をリセット。次回 getAll でサンプルが再投入される）
  clear() {
    try { localStorage.removeItem(this.KEY); } catch (e) { /* noop */ }
  },
};

// ----- ユーティリティ -----
function genId() {
  return "shop-" + Date.now().toString(36) + "-" + Math.random().toString(36).slice(2, 7);
}

function deepCopy(obj) {
  return JSON.parse(JSON.stringify(obj));
}
