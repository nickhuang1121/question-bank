# 證照題庫練習平台

這是一個可直接部署到 GitHub Pages 的純靜態題庫網站。`index.html` 是科目入口，每個科目各自擁有一個 HTML 頁面，並共用同一套 CSS 與 JavaScript 功能。

## 使用方式

直接開啟 `index.html` 選擇科目，或直接開啟單一科目頁面，例如 `100002A12.html`。

## 技術

- HTML5
- CSS3
- 原生 JavaScript
- localStorage

不需要 npm、Node server、後端或資料庫。

## 檔案結構

```text
index.html
100002A12.html
226004A13.html
B00010.html
css/
  style.css
js/
  app.js
  data/
    100002A12.js
    900120A10.js
    226004A13.js
    900060A18.js
    B00010.js
    compose.js
  reader.js
  quiz.js
  exam.js
  storage.js
  search.js
  ui.js
README.md
```

## 資料來源

資料檔採用「一份 Markdown 產生一份資料 JS」：

- `md/100002A12_題目答案備用.md`：美容乙級工作項目 01-04
- `md/900120A10_題目答案備用.md`：安全衛生共同科目，原始工作項目保留 01-02
- `md/226004A13_題目答案備用.md`：民俗調理業傳統整復推拿單一級工作項目 01-04
- `md/900060A18_題目答案備用.md`：職業安全衛生共同科目，原始工作項目保留 01
- `md/B00010_題目答案備用.md`：民俗調理業經絡調理職類不分級題庫，含 3 個工作項目與 4 個共同科目

`100002A12.html` 會同時載入兩份獨立資料，並透過 `js/data/compose.js` 在瀏覽器中組合成實際考試題庫。共同科目只在組合時改排為工作項目 05-06，原始 `900120A10.js` 不會被合併或改寫。

`226004A13.html` 也使用同一套組合機制，載入 `226004A13.js` 與 `900060A18.js`，並將職業安全衛生共同科目改排為工作項目 05。

`B00010.html` 載入單一獨立資料 `B00010.js`，其共同科目已在 Markdown 內依序整理為工作項目 04-07。

未來加入其他考試時，請讓每一份 PDF/Markdown 都維持獨立資料檔，再由考試頁的 `window.ExamPageConfig.sources` 決定要載入一份或多份題庫。

重新產生資料：

```bash
python3 scripts/build_html_data.py
```

這會產生純美容乙級本體的 `js/data/100002A12.js`。

產生共同科目資料：

```bash
python3 scripts/build_html_data.py \
  --md md/900120A10_題目答案備用.md \
  --bank-id 900120A10 \
  --title 美容美髮相關職類安全衛生共同科目不分級學科測試題庫 \
  --out html/js/data/900120A10.js
```

產生其他科目的資料：

```bash
python3 scripts/build_html_data.py \
  --md md/新的科目題庫.md \
  --bank-id NEW_BANK_ID \
  --title 新的科目題庫 \
  --out html/js/data/NEW_BANK_ID.js
```

新增科目時，建議複製既有科目頁面，例如 `100002A12.html`，只替換資料檔路徑：

```html
<script>
  window.ExamPageConfig = {
    bankId: 'NEW_BANK_ID',
    title: '新的科目題庫',
    sources: [
      { bankId: 'NEW_BANK_ID' }
    ]
  };
</script>
<script src="js/data/NEW_BANK_ID.js" defer></script>
<script src="js/data/compose.js" defer></script>
```

如果某個考試需要兩份以上題庫，請依序載入每一份資料，並在 `sources` 內設定順序。需要讓後一份題庫的工作項目接續時，可加上 `sectionStart`：

```html
<script>
  window.ExamPageConfig = {
    bankId: 'EXAM_ID',
    title: '組合型考試題庫',
    sources: [
      { bankId: 'PRIMARY_BANK' },
      { bankId: 'COMMON_BANK', sectionStart: 5 }
    ]
  };
</script>
<script src="js/data/PRIMARY_BANK.js" defer></script>
<script src="js/data/COMMON_BANK.js" defer></script>
<script src="js/data/compose.js" defer></script>
```

再把新科目加入 `index.html` 的科目列表。

## localStorage

保存項目：

- 閱讀位置
- 閱讀完成題目
- 收藏題
- 錯題本
- 答對/答錯次數
- 模擬考紀錄
- 模擬考已考過題目
- Dark Mode

儲存 key：

```text
readExam:<bankId>:v1
```

例如目前題庫的 key 是：

```text
readExam:100002A12:v1
```
