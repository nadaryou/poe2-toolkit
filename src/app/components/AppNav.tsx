"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useLocale } from "./LocaleContext";

export function AppNav() {
  const pathname = usePathname();
  const { locale, setLocale } = useLocale();
  const isJa = locale === "ja";

  const isPrice = pathname === "/" || pathname.startsWith("/items");
  const isFarm = pathname.startsWith("/farms");
  const isBuild = pathname.startsWith("/builds");
  const isAlerts = pathname.startsWith("/alerts");
  const isGuide = pathname.startsWith("/guide");

  return (
    <nav
      className="topnav"
      aria-label={isJa ? "メインナビゲーション" : "Main navigation"}
    >
      <div className="topnav-inner">
        <div className="topnav-left">
          <Link href="/" className="brand">
            PoE2 Toolkit
          </Link>
          <div className="nav-links">
            <Link href="/" className={`nav-link ${isPrice ? "active" : ""}`}>
              {isJa ? "価格推移" : "Price Tracker"}
            </Link>
            <Link
              href="/farms"
              className={`nav-link ${isFarm ? "active" : ""}`}
            >
              {isJa ? "ファーム比較" : "Farm Comparator"}
            </Link>
            <Link
              href="/builds"
              className={`nav-link ${isBuild ? "active" : ""}`}
            >
              {isJa ? "ビルド計算機" : "Build Calc"}
            </Link>
            <Link
              href="/alerts"
              className={`nav-link ${isAlerts ? "active" : ""}`}
            >
              {isJa ? "通知設定" : "Alerts"}
            </Link>
            <Link
              href="/guide"
              className={`nav-link ${isGuide ? "active" : ""}`}
            >
              {isJa ? "使い方ガイド" : "Guide"}
            </Link>
          </div>
        </div>

        <div
          className="axis-group lang-switch"
          role="group"
          aria-label={isJa ? "言語切替" : "Language switch"}
        >
          <button
            type="button"
            className={`axis-btn ${locale === "ja" ? "active" : ""}`}
            onClick={() => setLocale("ja")}
          >
            日本語
          </button>
          <button
            type="button"
            className={`axis-btn ${locale === "en" ? "active" : ""}`}
            onClick={() => setLocale("en")}
          >
            EN
          </button>
        </div>
      </div>
    </nav>
  );
}
