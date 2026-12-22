# Phase 3: ビルド計算機（火力・防御の上げ方）要件定義

## 1. 目的とMVPゴール
- Path of Exile 2 のビルド状態（スキル・装備・サポート・パッシブ合計Mod・敵条件）から **正確な DPS・EHP・属性別 Max Hit** を算出する。
- 現在のビルドに対して仮想Modをシミュレーション（感度分析）し、**「次にどのステータスを伸ばすと最も火力・防御が上がるか」** と **「優先すべき防御の穴」** を数値根拠つきで提示する。

## 2. スコープ（やること / やらないこと）
### やること（MVP）
- ビルドプロファイルの作成・編集・複製・削除（定番アーキタイプの初期プリセット投入機能あり）
- パッチ定数管理（`game_patches`：耐性キャップ、ベースCrit倍率、アーマー係数等をバージョン管理）
- 火力（DPS）計算エンジン：
  - Attack / Spell 切り替え
  - 5属性（Physical / Fire / Cold / Lightning / Chaos）の Base + Flat Added Damage
  - PoE2 仕様のダメージ変換（変換後属性のスケーリングのみ適用）
  - Increased / More / Attack・Cast Speed / Crit Chance・Crit Bonus / Accuracy(Hit Chance)
  - 敵耐性・Penetration・Exposure・Shock 等の被ダメ倍率
- 防御（EHP / Max Hit）計算エンジン：
  - Life / Energy Shield / Mana (Mind over Matter 吸収率)
  - 4属性耐性（Fire / Cold / Lightning / Chaos）＋最大耐性上限
  - Armour（想定ヒットダメージ依存の物理軽減）、Evasion（回避率）、Block（ブロック率）、Physical Taken as Elemental
  - 5属性ごとの **Max Hit（一撃耐え）** と **EHP（回避・ブロック込み実質耐久）** の分離算出
- 「火力・防御の上げ方」自動診断（Advisor）：
  - 防御ボトルネック警告（耐性未達、Chaos耐性低、Physical Max Hit不足 等）
  - 感度分析（仮想Mod投入時の DPS / EHP / Max Hit 増加率ランキング）
- ゲーム内アイテムテキスト（`Ctrl+C` コピー）貼り付けパーサーによる装備スロット入力補助
- 装備入替 Before / After 差分シミュレーター（変更前後の DPS・EHP・Max Hit 増減比較）

### やらないこと（MVP対象外）
- 全パッシブツリー（数千ノード）のグラフィカル描画エディタ（まずはパッシブ合計Mod＋主要キーストーンとして入力し、将来ノードJSON連携へ拡張）
- 状態異常（Ignite / Bleed / Poison）の詳細DoT計算およびマルチヒット・トーテム・ミニオンの完全再現（Phase 3.5 拡張枠）
- PoB（Path of Building）圧縮コードの完全双方向変換（将来 `BuildImportAdapter` で追加）

## 3. 計算ロジック仕様（`src/core/build/`）
すべてUI・DBから分離した純粋関数として実装し、Vitest で計算式ごとに検証する。
- `types.ts`: ビルド状態、Mod表現、パッチ定数、計算結果の共通型
- `dps.ts`: 属性別ダメージ・変換・DPS内訳算出
- `ehp.ts`: 属性別軽減率・Max Hit・EHP算出
- `advisor.ts`: ボトルネック検知＋仮想Modによる限界効用（上げ方）ランキング算出
- `itemParser.ts`: PoE2ゲーム内アイテムコピーテキストからの主要Mod抽出

## 4. 完了条件（Definition of Done）
- DPS・EHP・Advisor・アイテムパーサーの単体テストが全件パスすること
- プリセットおよび自作ビルドで、装備やModを変更するとリアルタイムに DPS / Max Hit / EHP / 上げ方提案が再計算されること
- 装備の Before / After 比較で、入替による火力・防御の増減（%）が確認できること
