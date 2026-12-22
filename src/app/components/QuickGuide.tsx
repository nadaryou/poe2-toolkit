"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import type { Locale } from "@/core/i18n/types";
import { useLocale } from "./LocaleContext";

export type QuickGuidePageKey = "prices" | "farms" | "builds" | "buildDetail";

interface GuideContent {
  title: string;
  steps: string[];
  tip: string;
}

const GUIDE_CONTENT: Record<QuickGuidePageKey, Record<Locale, GuideContent>> = {
  prices: {
    ja: {
      title: "価格推移のクイックガイド",
      steps: [
        "右上の通貨ボタン（Divine / Exalted / Chaos）で全アイテムの表示基準を一括切替できます。",
        "検索欄は日本語・英語どちらでも絞り込み可能。カテゴリタブでカレンシー・ルーン・オーメン等を切り替えられます。",
        "アイテム名をクリックすると、24h / 7d / 30d の価格推移グラフとスナップショット履歴を確認できます。",
      ],
      tip: "「Low」バッジは取引量が少ないため相場がブレやすい目安です。データは4時間おきに自動更新されます。",
    },
    en: {
      title: "Price Tracker Quick Guide",
      steps: [
        "Switch the currency axis (Divine / Exalted / Chaos) in the top right to re-price every row instantly.",
        "Search by English or Japanese name and filter by category tabs (Currency, Runes, Omens, etc.).",
        "Click any item name to view its 24h / 7d / 30d price chart and snapshot history.",
      ],
      tip: "The 'Low' badge flags low-volume items with higher price variance. Snapshots auto-update every 4 hours.",
    },
  },
  farms: {
    ja: {
      title: "ファーム比較のクイックガイド",
      steps: [
        "各手法の時給・1周純利益・ROIは、価格推移タブの最新相場から自動で再計算されます。",
        "手法名をクリックして詳細画面を開き、「+ 周回ログを記録」から複数周回（例：10周・60分）をまとめて記録できます。",
        "未登録アイテムや高額レアの売却益は、ログ登録時に「手動」行を選べばそのまま収益へ合算できます。",
      ],
      tip: "まずはプリセット手法を開いて内訳を確認するか、「+ 新規手法を追加」で自分の周回ルートを登録してみてください。",
    },
    en: {
      title: "Farm Comparator Quick Guide",
      steps: [
        "Profit/hour, profit/run, and ROI automatically recalculate using the latest Price Tracker snapshots.",
        "Click any strategy to open its detail page and record batched runs (e.g. 10 runs / 60 min) via '+ Log Runs'.",
        "Use 'Manual' rows for unindexed items or gear sales to include them in net profit.",
      ],
      tip: "Explore a preset strategy first or click '+ Add Strategy' to track your own farming route.",
    },
  },
  builds: {
    ja: {
      title: "ビルド計算機のクイックガイド",
      steps: [
        "一覧には各ビルドの Total DPS・平均 EHP・最小 Max Hit と、防御の穴（重大／注意）の件数が表示されます。",
        "プリセット3種（Deadeye / Stormweaver / Titan）を開いて挙動を見るか、「+ 新規ビルド作成」で自分のキャラを作れます。",
        "既存ビルドを「複製」しておくと、別パッシブ案や装備構成を安全に比較できます。",
      ],
      tip: "ゲーム内でアイテムにカーソルを合わせて Ctrl+C したテキストは、ビルド詳細画面からそのまま貼り付け解析できます（日本語・英語両対応）。",
    },
    en: {
      title: "Build Calculator Quick Guide",
      steps: [
        "Each row summarizes Total DPS, Average EHP, Min Max Hit, and defensive warning counts.",
        "Open one of the 3 presets (Deadeye / Stormweaver / Titan) or click '+ New Build' to start your own.",
        "Use 'Duplicate' to safely experiment with alternative gear or passive setups.",
      ],
      tip: "Inside a build, you can paste in-game Ctrl+C item text (English or Japanese client) directly into equipment slots.",
    },
  },
  buildDetail: {
    ja: {
      title: "計算機の使い方ポイント",
      steps: [
        "スキル・装備・パッシブ・敵条件を変えると上部の DPS / Max Hit / EHP と診断ランキングが即座に再計算されます（DB保存は右上の「変更を保存」）。",
        "「火力・防御の上げ方診断」の「仮追加」を押すと、そのステータスを伸ばしたときの伸び幅をワンクリックで試せます。",
        "「2. 装備スロット」や「5. Before / After 装備比較」にゲーム内の Ctrl+C テキストを貼ると、入替時の火力・耐久・耐性変化を確認できます。",
      ],
      tip: "回避やブロックは平均EHPを伸ばしますが、一撃耐え（Max Hit）は増えません。即死対策は Min Max Hit を目安にしてください。",
    },
    en: {
      title: "Calculator Tips",
      steps: [
        "Any edit to skills, gear, passives, or config recalculates DPS, Max Hit, EHP, and Advisor instantly (click 'Save Changes' to persist).",
        "Click 'Test' in the Upgrade Advisor to temporarily add a stat to passives and see its impact.",
        "Paste in-game Ctrl+C item text in Equipment or '5. Before / After Swap' to preview DPS, EHP, and resistance deltas.",
      ],
      tip: "Evasion and Block increase Average EHP but not Max Hit. Watch Min Max Hit to prevent one-shots.",
    },
  },
};

export function QuickGuide({ pageKey }: { pageKey: QuickGuidePageKey }) {
  const { locale } = useLocale();
  const isJa = locale === "ja";
  const storageKey = `poe2-toolkit:quickguide-collapsed:${pageKey}`;

  const [isOpen, setIsOpen] = useState(true);
  const [hydrated, setHydrated] = useState(false);

  useEffect(() => {
    try {
      const collapsed = window.localStorage.getItem(storageKey) === "1";
      setIsOpen(!collapsed);
    } catch {
      // ignore storage errors
    } finally {
      setHydrated(true);
    }
  }, [storageKey]);

  function toggleOpen() {
    setIsOpen((prev) => {
      const next = !prev;
      try {
        window.localStorage.setItem(storageKey, next ? "0" : "1");
      } catch {
        // ignore storage errors
      }
      return next;
    });
  }

  const content = GUIDE_CONTENT[pageKey][locale];

  return (
    <div className="guide-shell">
      <aside className={`quick-guide ${isOpen ? "open" : "closed"}`}>
        <div className="quick-guide-head">
          <div className="quick-guide-title-row">
            <span className="quick-guide-badge">GUIDE</span>
            <strong>{content.title}</strong>
          </div>
          <div className="quick-guide-actions">
            <Link href="/guide" className="quick-guide-link">
              {isJa ? "詳しい使い方を見る →" : "Full Guide →"}
            </Link>
            <button
              type="button"
              className="btn-ghost btn-xs"
              onClick={toggleOpen}
              aria-expanded={isOpen}
            >
              {isOpen
                ? isJa
                  ? "閉じる"
                  : "Hide"
                : isJa
                  ? "開く"
                  : "Show"}
            </button>
          </div>
        </div>

        {hydrated && isOpen && (
          <div className="quick-guide-body">
            <ol className="quick-guide-list">
              {content.steps.map((step, idx) => (
                <li key={idx}>{step}</li>
              ))}
            </ol>
            <p className="quick-guide-tip">{content.tip}</p>
          </div>
        )}
      </aside>
    </div>
  );
}
