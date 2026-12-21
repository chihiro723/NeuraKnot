# NeuraKnot ドキュメント

プロジェクトの技術ドキュメント集です。

[← メイン README に戻る](../)

## 目次

- [プロジェクト全体](#プロジェクト全体)
- [AWS インフラ](#aws-インフラ)
- [バックエンド](#バックエンド)
- [フロントエンド](#フロントエンド)
- [音声通話（Realtime）](#音声通話realtime)
- [将来の機能](#将来の機能)

## プロジェクト全体

### [CONTRIBUTING.md](./CONTRIBUTING.md)

開発ルール、ブランチ戦略、コミットメッセージ規約

### [DATABASE.md](./DATABASE.md)

データベース設計書

- ER 図
- 8 テーブル詳細定義
- インデックス戦略
- マイグレーション管理（golang-migrate）
- セキュリティ（AES-256-GCM 暗号化）
- パフォーマンス最適化

### [LOCAL_LLM_WEBLLM_INTEGRATION.md](./LOCAL_LLM_WEBLLM_INTEGRATION.md)

ローカルLLM（WebLLM）ハイブリッド統合

- 実行場所（`execution_location`）による推論経路の分岐設計
- マイグレーション 000012（`webllm` プロバイダー / 実行場所カラム）
- Go の prepare / complete チャットフロー
- フロントのエンジン管理・送信ルーター・管理UI
- 課金 $0 の担保と検証結果

## AWS インフラ

### [aws/README.md](./aws/README.md)

AWS ドキュメントのインデックス

### [aws/INFRASTRUCTURE.md](./aws/INFRASTRUCTURE.md)

AWS インフラストラクチャ構成

- ネットワーク設計（VPC、サブネット）
- ECS Fargate
- RDS PostgreSQL
- Application Load Balancer
- セキュリティグループ
- コスト見積もり

### [aws/COGNITO_SETUP.md](./aws/COGNITO_SETUP.md)

AWS Cognito 認証システム

- User Pool 設定（DEV/PROD 分離）
- OAuth 認証（Google, Apple, LINE）
- トークン設定

## バックエンド

### [backend/SWAGGER_GUIDE.md](./backend/SWAGGER_GUIDE.md)

Swagger/OpenAPI 設定ガイド

- Swagger アノテーションの書き方
- ドキュメント生成方法
- エンドポイント定義

## フロントエンド

### [frontend/GETTING_STARTED.md](./frontend/GETTING_STARTED.md)

フロントエンド開発ガイド

- セットアップ手順
- 開発環境
- ディレクトリ構成

### [frontend/ARCHITECTURE.md](./frontend/ARCHITECTURE.md)

フロントエンドアーキテクチャ

- コンポーネント設計
- 状態管理
- ディレクトリ構造

### [frontend/AUTH_ARCHITECTURE.md](./frontend/AUTH_ARCHITECTURE.md)

認証アーキテクチャ

- AWS Cognito 連携
- JWT トークン管理
- 認証フロー

### [frontend/ERROR_HANDLING_ARCHITECTURE.md](./frontend/ERROR_HANDLING_ARCHITECTURE.md)

エラーハンドリング

- エラー処理パターン
- エラー境界
- ユーザーフィードバック

### [frontend/ROUTING_BEST_PRACTICES.md](./frontend/ROUTING_BEST_PRACTICES.md)

ルーティングベストプラクティス

- App Router
- 動的ルーティング
- ミドルウェア

### [frontend/SERVER_SIDE_FETCH.md](./frontend/SERVER_SIDE_FETCH.md)

サーバーサイドフェッチ

- Server Components
- データフェッチパターン
- キャッシング戦略

## 音声通話（Realtime）

### [VOICE_REALTIME_DESIGN.md](./VOICE_REALTIME_DESIGN.md)

1:1 AI 音声通話の設計（MVP・構成・**OpenAI Realtime API 選定理由**）

- 会話性能・パーソナライズ・speed / Barge-in を重視したプロバイダー比較
- Go が SDP シグナリングを中継（`POST .../voice-call/webrtc`）+ フロント WebRTC
- チャットの provider とは独立（**webllm のみ非対応**）
- エージェント音声設定: マイグレーション `000013`

## 将来の機能

### [important/BILLING_SYSTEM_DESIGN.md](./important/BILLING_SYSTEM_DESIGN.md)

課金システム設計（将来実装予定）

- サブスクリプションモデル
- 従量課金
- 決済連携

## ドキュメント作成ガイドライン

新しいドキュメントを作成する際は、以下のガイドラインに従ってください：

1. **明確な目的**: ドキュメントの目的を冒頭に明記
2. **構造化**: 目次を作成し、セクションを明確に分ける
3. **コード例**: 実際のコード例を含める
4. **最新性**: 実装と同期を保つ
5. **簡潔さ**: 必要な情報のみを記載

## メンテナンス

ドキュメントは実装と同時に更新してください。古い情報や実装済みの一時的なドキュメントは定期的に削除します。
