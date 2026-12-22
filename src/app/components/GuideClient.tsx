"use client";

import Link from "next/link";
import { useLocale } from "./LocaleContext";

export function GuideClient() {
  const { locale } = useLocale();
  const isJa = locale === "ja";

  return (
    <main className="container">
      <header className="header">
        <div>
          <h1 className="title">
            {isJa ? "PoE2 Toolkit 使い方ガイド" : "PoE2 Toolkit User Guide"}
          </h1>
          <p className="subtitle">
            {isJa
              ? "相場確認・ファーム収益比較・ビルド強化の3機能を連携して使うためのガイド"
              : "How to combine Price Tracking, Farm Comparison, and Build Calculations"}
          </p>
        </div>
        <div className="controls-top">
          <Link href="/" className="btn-ghost">
            {isJa ? "価格推移へ" : "Price Tracker"}
          </Link>
          <Link href="/farms" className="btn-ghost">
            {isJa ? "ファーム比較へ" : "Farm Comparator"}
          </Link>
          <Link href="/builds" className="btn-primary">
            {isJa ? "ビルド計算機へ" : "Build Calculator"}
          </Link>
        </div>
      </header>

      <section className="panel-box guide-section">
        <h2 className="section-title" style={{ marginBottom: "12px" }}>
          {isJa
            ? "1. 3つの機能のつながり（おすすめ活用フロー）"
            : "1. How the 3 Tools Work Together"}
        </h2>
        <div className="flow-grid">
          <div className="flow-card">
            <span className="flow-step">STEP 1</span>
            <h3 className="flow-title">
              {isJa ? "相場を把握する" : "Check Market Prices"}
            </h3>
            <p className="flow-desc">
              {isJa
                ? "価格推移タブで Divine / Exalted / Chaos の最新レートと、値上がり中のカレンシー・オーメン・ルーンを確認します。"
                : "Check current Divine / Exalted / Chaos rates and trending currencies, omens, and runes in Price Tracker."}
            </p>
            <Link href="/" className="quick-guide-link">
              {isJa ? "価格推移を開く →" : "Open Price Tracker →"}
            </Link>
          </div>

          <div className="flow-card">
            <span className="flow-step">STEP 2</span>
            <h3 className="flow-title">
              {isJa ? "稼げるファームを選ぶ" : "Compare Farm Profit"}
            </h3>
            <p className="flow-desc">
              {isJa
                ? "ファーム比較タブで周回ログを記録すると、Step 1 の最新相場と自動連携して「今いちばん時給が高い手法」がランキング化されます。"
                : "Log your farming runs in Farm Comparator. Latest snapshots from Step 1 automatically calculate real-time Profit/h and ROI."}
            </p>
            <Link href="/farms" className="quick-guide-link">
              {isJa ? "ファーム比較を開く →" : "Open Farm Comparator →"}
            </Link>
          </div>

          <div className="flow-card">
            <span className="flow-step">STEP 3</span>
            <h3 className="flow-title">
              {isJa ? "稼いだ資産でビルドを強化" : "Plan Build Upgrades"}
            </h3>
            <p className="flow-desc">
              {isJa
                ? "ビルド計算機の診断で「防御の穴」と「一番伸びるステータス」を特定し、購入候補の装備を Ctrl+C で貼って Before / After 比較してから購入します。"
                : "Use the Upgrade Advisor to spot defensive gaps and top stats, then paste candidate gear with Ctrl+C to compare Before / After before buying."}
            </p>
            <Link href="/builds" className="quick-guide-link">
              {isJa ? "ビルド計算機を開く →" : "Open Build Calc →"}
            </Link>
          </div>
        </div>
      </section>

      <section className="panel-box guide-section">
        <h2 className="section-title" style={{ marginBottom: "12px" }}>
          {isJa
            ? "2. 画面ごとの最短スタート手順"
            : "2. Quick Start by Feature"}
        </h2>
        <div className="guide-two-col">
          <div className="guide-card">
            <h3 className="sub-title">
              {isJa ? "価格推移 (Price Tracker)" : "Price Tracker"}
            </h3>
            <ol className="guide-ol">
              <li>
                {isJa
                  ? "右上の言語スイッチ（日本語 / EN）と通貨軸（Divine / Exalted / Chaos）を好みに合わせます。"
                  : "Pick your preferred language (日本語 / EN) and currency axis (Divine / Exalted / Chaos)."}
              </li>
              <li>
                {isJa
                  ? "検索欄（日本語・英語両対応）またはカテゴリタブで対象アイテムを探します。"
                  : "Filter with the search bar (supports EN & JA) or category tabs."}
              </li>
              <li>
                {isJa
                  ? "アイテム名をクリックすると、3通貨カード・推移グラフ・取得履歴テーブルが見られます。"
                  : "Click an item to inspect its 3-currency cards, price chart, and snapshot history."}
              </li>
            </ol>
          </div>

          <div className="guide-card">
            <h3 className="sub-title">
              {isJa ? "ファーム比較 (Farm Comparator)" : "Farm Comparator"}
            </h3>
            <ol className="guide-ol">
              <li>
                {isJa
                  ? "既存のプリセット手法を開くか、「+ 新規手法を追加」で自分のファーム手法を登録します。"
                  : "Open a preset strategy or register your own via '+ Add Strategy'."}
              </li>
              <li>
                {isJa
                  ? "詳細画面の「+ 周回ログを記録」で、周回数・合計時間・投入コスト・獲得ドロップを入力します（10周まとめて記録推奨）。"
                  : "Click '+ Log Runs' to record batched runs, total duration, input costs, and drops."}
              </li>
              <li>
                {isJa
                  ? "相場アイテムはプルダウンから選択、レア装備売却などは「手動」行で金額入力すれば自動で通貨換算されます。"
                  : "Select tracked items from the dropdown, or use 'Manual' rows for rare gear sales."}
              </li>
            </ol>
          </div>

          <div className="guide-card">
            <h3 className="sub-title">
              {isJa ? "ビルド計算機 (Build Calculator)" : "Build Calculator"}
            </h3>
            <ol className="guide-ol">
              <li>
                {isJa
                  ? "プリセットを開くか、「+ 新規ビルド作成」でキャラの基本設定を作ります。"
                  : "Open a preset or create a profile with '+ New Build'."}
              </li>
              <li>
                {isJa
                  ? "「1. メインスキル」「2. 装備」「3. パッシブ」「4. 計算条件」を入力し、上部の DPS / Max Hit / EHP を確認します。"
                  : "Fill in Skill, Equipment, Passives, and Config to compute DPS, Max Hit, and EHP live."}
              </li>
              <li>
                {isJa
                  ? "「火力・防御の上げ方診断」の「仮追加」や「5. Before / After 装備比較」で更新候補をテストし、確定したら右上の「変更を保存」を押します。"
                  : "Test upgrades with Advisor 'Test' buttons or '5. Before / After Swap', then click 'Save Changes'."}
              </li>
            </ol>
          </div>

          <div className="guide-card">
            <h3 className="sub-title">
              {isJa
                ? "ゲーム内アイテム Ctrl+C 取り込みのコツ"
                : "Tips for In-Game Ctrl+C Item Import"}
            </h3>
            <ol className="guide-ol">
              <li>
                {isJa
                  ? "PoE2のゲーム画面（日本語・英語どちらでもOK）で装備にカーソルを合わせて Ctrl+C を押します。"
                  : "Hover any gear piece in PoE2 (English or Japanese client) and press Ctrl+C."}
              </li>
              <li>
                {isJa
                  ? "「2. 装備スロット」または「5. Before / After 装備比較」のテキスト欄に貼り付けて「解析」を押します。"
                  : "Paste it into the Equipment tab or Before / After Swap tab and click Parse."}
              </li>
              <li>
                {isJa
                  ? "武器のローカル物理増加や防具のローカルES増加など、ヘッダー数値に反映済みの行は二重計上を防ぐため自動で除外されます。未対応行があれば手動で1行追加してください。"
                  : "Local mods already baked into weapon/armour header stats are automatically skipped to prevent double-counting. Add any unparsed lines manually if needed."}
              </li>
            </ol>
          </div>
        </div>
      </section>

      <section className="panel-box guide-section">
        <h2 className="section-title" style={{ marginBottom: "12px" }}>
          {isJa
            ? "3. 指標・PoE2 計算仕様の早見表"
            : "3. Metrics & PoE2 Mechanics Glossary"}
        </h2>
        <div className="table-wrap" style={{ border: "none" }}>
          <table className="table">
            <thead>
              <tr>
                <th>{isJa ? "用語 / 指標" : "Term / Metric"}</th>
                <th>{isJa ? "意味と見方" : "Meaning & How to Read"}</th>
              </tr>
            </thead>
            <tbody>
              <tr>
                <td>
                  <strong>Max Hit</strong>
                  <span className="unit">{isJa ? "一撃耐え" : "One-shot limit"}</span>
                </td>
                <td className="wrap-cell">
                  {isJa
                    ? "回避やブロックが発動しなかったときに「単発ヒットで何ダメージまで耐えられるか」。即死を防ぐための最重要指標です。"
                    : "Maximum single raw hit you can survive without evading or blocking. The most reliable anti-one-shot metric."}
                </td>
              </tr>
              <tr>
                <td>
                  <strong>Average EHP</strong>
                  <span className="unit">{isJa ? "実質耐久" : "Effective HP"}</span>
                </td>
                <td className="wrap-cell">
                  {isJa
                    ? "回避（Evasion）とブロック（Block）による期待値を含めた実質耐久力。マップ雑魚戦の安定感を示しますが、ボスの一撃死対策は Max Hit とセットで見てください。"
                    : "Expected survivability including Evasion and Block avoidance. Great for mapping feel, but always check alongside Max Hit."}
                </td>
              </tr>
              <tr>
                <td>
                  <strong>Armour & {isJa ? "想定敵ヒット" : "Enemy Hit"}</strong>
                </td>
                <td className="wrap-cell">
                  {isJa
                    ? "PoE2 のアーマーは敵のヒットが大きいほど軽減率が下がります。「4. 計算条件」の想定敵ヒットダメージを雑魚想定 (1,500) やボス強攻撃想定 (4,000) に変えて確認できます。"
                    : "Armour mitigates smaller hits better than huge slams. Adjust 'Expected Enemy Hit' in Config (e.g. 1,500 vs 4,000) to test both."}
                </td>
              </tr>
              <tr>
                <td>
                  <strong>{isJa ? "PoE2 ダメージ変換" : "PoE2 Damage Conversion"}</strong>
                </td>
                <td className="wrap-cell">
                  {isJa
                    ? "PoE2 仕様に準拠し、変換されたダメージには「変換後の属性の増加 (Increased / More)」のみが適用されます（変換元属性の二重スケーリングは行いません）。"
                    : "Follows PoE2 rules: converted damage only scales with modifiers to the final damage type (no PoE1-style double-dipping)."}
                </td>
              </tr>
              <tr>
                <td>
                  <strong>Exposure vs Penetration</strong>
                </td>
                <td className="wrap-cell">
                  {isJa
                    ? "Penetration（耐性貫通）は敵耐性を 0% 未満には下げられませんが、Exposure（曝露）は 0% 未満のマイナス耐性まで下げられます。"
                    : "Penetration cannot reduce enemy resistance below 0%, whereas Exposure can push resistance into negative values."}
                </td>
              </tr>
              <tr>
                <td>
                  <strong>24h (DB) / 7d (Source) / Low</strong>
                </td>
                <td className="wrap-cell">
                  {isJa
                    ? "24h (DB) は本ツールが保存した24時間前スナップショットとの比較、7d (Source) は poe.ninja 由来の7日間推移です。Low は取引量が少ないアイテムへの注意表示です。"
                    : "24h (DB) compares against your local snapshot from ~24h ago; 7d (Source) is poe.ninja's 7-day trend. 'Low' warns of low trade volume."}
                </td>
              </tr>
              <tr>
                <td>
                  <strong>ROI / {isJa ? "サンプル少" : "Low sample"}</strong>
                </td>
                <td className="wrap-cell">
                  {isJa
                    ? "ROI = (純利益 ÷ 総コスト) × 100%。元手が少ないほど高くなります。累計5周未満の手法には「サンプル少」バッジが付きます。"
                    : "ROI = (Net Profit / Total Cost) × 100%. Strategies with fewer than 5 recorded runs display a 'Low sample' badge."}
                </td>
              </tr>
            </tbody>
          </table>
        </div>
      </section>

      <section className="panel-box guide-section">
        <h2 className="section-title" style={{ marginBottom: "10px" }}>
          {isJa
            ? "4. ローカル運用コマンド早見表"
            : "4. Local Maintenance Commands"}
        </h2>
        <p className="subtitle" style={{ marginBottom: "12px" }}>
          {isJa
            ? "相場取得や自動スケジュールの確認は、プロジェクトフォルダで以下のコマンドを実行します。"
            : "Run these commands in the project folder to manage price snapshots and schedules."}
        </p>
        <div className="cmd-list">
          <div className="cmd-row">
            <code>npm run fetch:prices</code>
            <span className="muted">
              {isJa
                ? "最新相場を全15カテゴリ今すぐ手動取得"
                : "Manually fetch latest prices across all 15 categories"}
            </span>
          </div>
          <div className="cmd-row">
            <code>npm run backfill:ja</code>
            <span className="muted">
              {isJa
                ? "DB内アイテムの日本語名を辞書から一括補完"
                : "Backfill Japanese item names into the local database"}
            </span>
          </div>
          <div className="cmd-row">
            <code>npm run schedule:status</code>
            <span className="muted">
              {isJa
                ? "4時間おきの自動取得（launchd）の稼働状態と直近ログを確認"
                : "Check 4-hour auto-fetch (launchd) status and recent logs"}
            </span>
          </div>
          <div className="cmd-row">
            <code>npm run schedule:uninstall</code>
            <span className="muted">
              {isJa
                ? "自動取得スケジュールを停止・解除（再開は schedule:install）"
                : "Stop and remove the auto-fetch schedule (re-enable with schedule:install)"}
            </span>
          </div>
        </div>
      </section>
    </main>
  );
}
