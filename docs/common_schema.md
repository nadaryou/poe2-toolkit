# Common Data Schema (PoE2 Toolkit)

## 設計方針
- **リーグ分離:** 経済データは必ず `league_id` 単位で分離する
- **パッチ管理:** ビルド計算やアイテム仕様変更に備え、`patch_version` を保持できる構造にする
- **外部ソース疎結合:** 価格取得元の変更・追加に耐えられるよう、内部IDと外部IDをマッピングテーブルで分離する
- **時刻表記:** すべて UTC（ISO 8601: `YYYY-MM-DDTHH:MM:SSZ`）で統一する
- **基準通貨:** PoE2の取引実態に合わせ、基準通貨（Exalted Orb / Divine Orb 等）の両方で評価できるようにする

---

## 1. Phase 1 で必須のテーブル

### `leagues`（リーグ情報）
| カラム名 | 型 | 制約 | 説明 |
| :--- | :--- | :--- | :--- |
| `id` | string | PK | 内部リーグID（例: `standard`, `dawn_of_the_hunt`） |
| `name` | string | NOT NULL | 表示名 |
| `realm` | string | NOT NULL | 対象環境（例: `poe2`） |
| `is_active` | boolean | NOT NULL | 現在取得対象かどうか |
| `started_at` | timestamp | NULL | 開始日時（UTC） |
| `ended_at` | timestamp | NULL | 終了日時（UTC） |

### `items`（アイテムマスター）
| カラム名 | 型 | 制約 | 説明 |
| :--- | :--- | :--- | :--- |
| `id` | string | PK | 内部正規化ID（例: `currency:divine-orb`） |
| `name_en` | string | NOT NULL | 英語正式名（外部データ突合の基準） |
| `name_ja` | string | NULL | 日本語名（UI表示用・後から補完可能） |
| `category` | string | NOT NULL | 大分類（`currency`, `unique`, `waystone`, `gem`, `fragment`, `base` 等） |
| `base_type` | string | NULL | ベースアイテム名（ユニークや装備の識別用） |
| `icon_url` | string | NULL | アイコンURL |
| `metadata` | json | NULL | 可変情報（スタック数、アイテムクラス、ティア等） |
| `updated_at` | timestamp | NOT NULL | 更新日時（UTC） |

### `item_source_mappings`（外部データソースとのID紐づけ）
| カラム名 | 型 | 制約 | 説明 |
| :--- | :--- | :--- | :--- |
| `source` | string | PK | 取得元識別子（例: `poe2scout`, `manual_csv` 等） |
| `external_id` | string | PK | 取得元側のIDまたはスラッグ |
| `item_id` | string | FK -> `items.id` | 内部アイテムID |

### `price_snapshots`（価格時系列データ：数時間おきに追記）
| カラム名 | 型 | 制約 | 説明 |
| :--- | :--- | :--- | :--- |
| `id` | integer/uuid | PK | レコードID |
| `league_id` | string | FK -> `leagues.id` | 対象リーグ |
| `item_id` | string | FK -> `items.id` | 対象アイテム |
| `source` | string | NOT NULL | 取得元識別子 |
| `price_exalted` | decimal | NULL | Exalted Orb 換算価格 |
| `price_divine` | decimal | NULL | Divine Orb 換算価格 |
| `price_chaos` | decimal | NULL | Chaos Orb 換算価格 |
| `listing_count` | integer | NULL | 出品数（流動性・異常値の判定用） |
| `low_confidence` | boolean | NOT NULL | 出品少数など信頼度が低い場合のフラグ |
| `fetched_at` | timestamp | NOT NULL | 取得日時（UTC） |

**推奨インデックス:** `(league_id, item_id, fetched_at DESC)`

---

## 2. Phase 2 向け予約（ファーム比較ツール）
Phase 1の `items` と `price_snapshots` をそのまま参照する。

- `farm_strategies`: ファーム手法マスター（名称、想定Tier、所要時間目安、メモ）
- `farm_run_logs`: 実行記録（`league_id`, `strategy_id`, プレイ時間、投入コスト配列 `[{item_id, qty}]`, 獲得ドロップ配列 `[{item_id, qty}]`, `recorded_at`）
- ※時給・利益率は保存値に固定せず、最新または指定日時の `price_snapshots` と掛け合わせて算出する

---

## 3. Phase 3 向け予約（ビルド計算機：C）
PoE2のパッチ更新で計算式や数値が変わるため、データと計算エンジンをバージョン管理できるようにする。

- `game_patches`: `patch_version`（例: `0.2.0`）ごとの仕様・係数バージョン管理
- `mod_definitions`: Modの正規化定義（対象ステータス、`increased` / `more` / `flat` 区分、条件タグ）
- `skill_definitions` / `passive_nodes`: スキル・パッシブの静的データ（外部データまたはコミュニティ形式の取り込みを想定）
- `build_profiles`: ユーザー入力のビルド状態（クラス、装備スロットごとの `item_id` + Mod一覧、リンク構成、パッシブ取得ID一覧）
---

## 2-詳細. Phase 2 確定テーブル定義（ファーム比較ツール）

### `farm_strategies`（ファーム手法マスター）
| カラム名 | 型 | 制約 | 説明 |
| :--- | :--- | :--- | :--- |
| `id` | string | PK | スラッグID（例: `t15-breach-delirium`） |
| `name` | string | NOT NULL | 手法名 |
| `mechanic` | string | NOT NULL | 主な要素（`breach`, `ritual`, `delirium`, `expedition`, `trial_of_chaos`, `sekhemas`, `boss`, `mapping`, `other`） |
| `league_phase` | string | NOT NULL | 想定時期（`early`, `mid`, `late`, `any`） |
| `difficulty` | string | NOT NULL | 必要ビルド強度（`low`, `mid`, `high`） |
| `estimated_minutes_per_run` | real | NULL | 1周あたりの目安時間（分） |
| `notes` | text | NULL | アトラス構成・タブレット・コツ等のメモ |
| `created_at` | timestamp | NOT NULL | 作成日時（UTC） |
| `updated_at` | timestamp | NOT NULL | 更新日時（UTC） |

### `farm_run_logs`（ファーム実行記録）
| カラム名 | 型 | 制約 | 説明 |
| :--- | :--- | :--- | :--- |
| `id` | integer | PK (Auto) | ログID |
| `league_id` | string | FK -> `leagues.id` | 対象リーグ |
| `strategy_id` | string | FK -> `farm_strategies.id` | 対象手法 |
| `run_count` | integer | NOT NULL | 記録した周回数（1以上） |
| `duration_minutes` | real | NOT NULL | 合計所要時間（分、0より大） |
| `costs` | json | NOT NULL | 投入コスト配列 `[{ itemId?, label?, qty, manualPrice?, manualCurrency? }]` |
| `drops` | json | NOT NULL | 獲得ドロップ配列 `[{ itemId?, label?, qty, manualPrice?, manualCurrency? }]` |
| `memo` | text | NULL | 周回メモ（例: 「ボス撃破込み」「レア靴2div売却」） |
| `recorded_at` | timestamp | NOT NULL | 記録日時（UTC） |

**推奨インデックス:** `(league_id, strategy_id, recorded_at DESC)`

---

## 3-詳細. Phase 3 確定テーブル定義（ビルド計算機）

### `game_patches`（パッチ別計算定数）
| カラム名 | 型 | 制約 | 説明 |
| :--- | :--- | :--- | :--- |
| `version` | string | PK | パッチバージョン（例: `0.2.0`） |
| `label` | string | NOT NULL | 表示名（例: `PoE2 0.2.x (Default)`） |
| `is_default` | boolean | NOT NULL | 既定パッチかどうか |
| `constants` | json | NOT NULL | 計算定数（`defaultMaxRes`, `armourFormulaFactor`, `baseCritBonusPercent`, `maxBlockChance`, `maxEvadeChance`, `defaultEnemyHit` 等） |
| `updated_at` | timestamp | NOT NULL | 更新日時（UTC） |

### `build_profiles`（ユーザービルド定義）
| カラム名 | 型 | 制約 | 説明 |
| :--- | :--- | :--- | :--- |
| `id` | string | PK | スラッグID（例: `la-deadeye-crit`） |
| `name` | string | NOT NULL | ビルド名 |
| `class_name` | string | NOT NULL | クラス／アセンダンシー（例: `Deadeye`, `Stormweaver`, `Titan`） |
| `patch_version` | string | FK -> `game_patches.version` | 適用する計算定数パッチ |
| `main_skill` | json | NOT NULL | メインスキル定義（名称、Attack/Spell、ベースダメージ、速度、Crit、変換率、サポートMore倍率一覧） |
| `equipment` | json | NOT NULL | スロット別装備配列（`slot`, `name`, `baseValues`, `mods`, `rawText?`） |
| `passive_mods` | json | NOT NULL | パッシブツリー・アセンダンシー・ジュエル由来の合算Mod配列 |
| `config` | json | NOT NULL | 計算条件（キャラLv、敵Lv/耐性、想定敵ヒット量、Shock/Exposure有無、MoM割合等） |
| `notes` | text | NULL | ビルドメモ・目標 |
| `created_at` | timestamp | NOT NULL | 作成日時（UTC） |
| `updated_at` | timestamp | NOT NULL | 更新日時（UTC） |
