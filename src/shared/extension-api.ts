// 🧩 拡張APIのバージョンと互換判定の正本。
// 💡 アプリ本体の版とは独立に管理し、拡張コードを実行しない現行方針でも
// 💡 マニフェスト宣言と現在のAPI面を同じ規則で照合できるようにする。

/** 💡 現在の拡張APIバージョン。互換性を壊す変更ではメジャーを上げる。 */
export const EXTENSION_API_VERSION = "1.106.0";

/** 💡 拡張が宣言できる権限と、その権限がAPIへ入った版。 */
export interface ExtensionCapabilityDefinition {
  id: string;
  since: string;
  description: string;
}

/** 💡 現在の拡張APIが理解する権限カタログ。未知の権限は許可しない。 */
export const EXTENSION_CAPABILITIES: readonly ExtensionCapabilityDefinition[] =
  [
    {
      id: "commands",
      since: "1.0.0",
      description: "コマンドを提供する",
    },
    {
      id: "workspace.read",
      since: "1.0.0",
      description: "ワークスペース内のファイルを読む",
    },
    {
      id: "workspace.write",
      since: "1.0.0",
      description: "ワークスペース内のファイルを変更する",
    },
    {
      id: "notifications",
      since: "1.0.0",
      description: "利用者へ通知を表示する",
    },
    {
      id: "terminal.create",
      since: "1.0.0",
      description: "ターミナルを作成する",
    },
    {
      id: "debug.start",
      since: "1.0.0",
      description: "デバッグセッションを開始する",
    },
    {
      id: "workspace.events",
      since: "1.1.0",
      description: "ファイル保存・ワークスペース変更などのイベントを受け取る",
    },
    {
      id: "statusbar",
      since: "1.1.0",
      description: "ステータスバーへ項目を表示する",
    },
    {
      id: "quickpick",
      since: "1.2.0",
      description: "クイックピックで利用者に選択させる",
    },
    {
      id: "inputbox",
      since: "1.3.0",
      description: "入力ボックスで利用者に入力させる",
    },
    {
      id: "progress",
      since: "1.3.0",
      description: "進捗表示を表示する",
    },
    {
      id: "output",
      since: "1.4.0",
      description: "出力チャンネルへ書き込む",
    },
    {
      id: "treeview",
      since: "1.5.0",
      description: "ツリービューを表示する",
    },
    {
      id: "webview",
      since: "1.6.0",
      description: "サンドボックス化した Webview パネルを表示する",
    },
    {
      id: "configuration",
      since: "1.7.0",
      description: "拡張ごとの設定を読み書きする",
    },
    {
      id: "secrets",
      since: "1.7.0",
      description: "拡張ごとの秘密情報を OS の安全な保管へ保存する",
    },
    {
      id: "diagnostics",
      since: "1.8.0",
      description: "診断情報（Problems）を表示する",
    },
    {
      id: "workspace.watch",
      since: "1.9.0",
      description: "ワークスペース内のファイル変更を監視する",
    },
    {
      id: "workspace.search",
      since: "1.9.0",
      description: "ワークスペース内のファイルを検索する",
    },
    {
      id: "languages",
      since: "1.10.0",
      description: "補完・ホバー・定義へ移動の言語機能を提供する",
    },
    {
      id: "tasks",
      since: "1.11.0",
      description: "アプリが決めた形のタスクを提供する",
    },
    {
      id: "debug.configurations",
      since: "1.11.0",
      description: "アプリが決めた形のデバッグ構成を提供する",
    },
    {
      id: "snippets",
      since: "1.12.0",
      description: "対象言語のスニペットを提供する",
    },
    {
      id: "keybindings",
      since: "1.12.0",
      description: "宣言済みコマンドへのキーバインドを提供する",
    },
    {
      id: "themes",
      since: "1.13.0",
      description: "カラーテーマを提供する",
    },
    {
      id: "icons",
      since: "1.13.0",
      description: "ファイルアイコンテーマを提供する",
    },
    {
      id: "editor",
      since: "1.14.0",
      description: "現在開いているエディタの選択範囲を取得・変更する",
    },
    {
      id: "tabs",
      since: "1.15.0",
      description: "開いているタブの一覧取得・切り替えとファイルを開く",
    },
    {
      id: "workbench.commands",
      since: "1.16.0",
      description: "安全に許可された本体コマンドの一覧取得と実行",
    },
    {
      id: "workbench.settings",
      since: "1.16.0",
      description: "本体設定の参照（変更はできない）",
    },
    {
      id: "workbench.terminals",
      since: "1.17.0",
      description: "所有ウィンドウのターミナル状態の参照",
    },
    {
      id: "workbench.tasks",
      since: "1.17.0",
      description: "ワークスペースタスクの参照・実行・停止",
    },
    {
      id: "workbench.debug",
      since: "1.18.0",
      description: "所有ウィンドウのデバッグセッション状態の参照",
    },
    {
      id: "workbench.git",
      since: "1.18.0",
      description: "Git の状態と履歴の参照（書き込みはできない）",
    },
    {
      id: "workbench.search",
      since: "1.19.0",
      description: "ワークスペース検索の実行（置換はできない）",
    },
    {
      id: "workbench.problems",
      since: "1.19.0",
      description: "問題（診断）の一覧と件数の参照（変更はできない）",
    },
    {
      id: "workbench.workspace",
      since: "1.20.0",
      description: "ワークスペースの概要と項目情報の参照（変更はできない）",
    },
    {
      id: "workbench.extensions",
      since: "1.21.0",
      description: "拡張自身・本体・有効な拡張の情報の参照（変更はできない）",
    },
    {
      id: "workbench.languages",
      since: "1.22.0",
      description: "対応言語・ファイル種別の一覧と判定の参照（変更はできない）",
    },
    {
      id: "workbench.taskDefinitions",
      since: "1.23.0",
      description: "タスク定義の形式と一覧の参照（実行はできない）",
    },
    {
      id: "workbench.debugConfigurations",
      since: "1.23.0",
      description: "デバッグ構成の形式とアダプター一覧の参照（開始はできない）",
    },
    {
      id: "workbench.keybindings",
      since: "1.24.0",
      description: "組み込みと登録済みのキー割り当ての参照（実行はできない）",
    },
    {
      id: "workbench.snippets",
      since: "1.24.0",
      description: "登録済みスニペットの情報の参照（本文は含まない）",
    },
    {
      id: "workbench.colorThemes",
      since: "1.25.0",
      description: "利用できるカラーテーマの情報の参照（変更はできない）",
    },
    {
      id: "workbench.iconThemes",
      since: "1.25.0",
      description:
        "利用できるファイルアイコンテーマの情報の参照（変更はできない）",
    },
    {
      id: "workbench.settingDefinitions",
      since: "1.26.0",
      description: "設定項目の定義（型・既定値・説明）の参照（変更はできない）",
    },
    {
      id: "workbench.displayInfo",
      since: "1.27.0",
      description:
        "通知・出力チャンネルなど表示系の上限と形式の参照（表示はできない）",
    },
    {
      id: "workbench.editorInfo",
      since: "1.28.0",
      description:
        "エディター操作・タブ操作の上限と形式の参照（操作はできない）",
    },
    {
      id: "workbench.operationInfo",
      since: "1.29.0",
      description:
        "ワークベンチ操作の上限と形式の参照（操作はできない）",
    },
    {
      id: "workbench.permissionInfo",
      since: "1.30.0",
      description:
        "権限カタログ自体の情報の参照（付与・剥奪はできない）",
    },
    {
      id: "workbench.manifestInfo",
      since: "1.31.0",
      description:
        "マニフェスト宣言の上限と形式の情報の参照（変更はできない）",
    },
    {
      id: "workbench.compatibilityInfo",
      since: "1.32.0",
      description:
        "互換判定の規則とこの拡張の判定結果の参照（変更はできない）",
    },
    {
      id: "workbench.activationInfo",
      since: "1.33.0",
      description:
        "拡張の有効化まわりの規則とこの拡張の状態の参照（変更はできない）",
    },
    {
      id: "workbench.isolationInfo",
      since: "1.34.0",
      description:
        "拡張ホストの隔離まわりの規則とこの拡張の隔離状態の参照（変更はできない）",
    },
    {
      id: "workbench.startupInfo",
      since: "1.35.0",
      description:
        "拡張ホストの起動制限まわりの規則とこの拡張の起動状態の参照（変更はできない）",
    },
    {
      id: "workbench.responseInfo",
      since: "1.36.0",
      description:
        "拡張ホストの応答制限まわりの規則とこの拡張の応答待ち状態の参照（変更はできない）",
    },
    {
      id: "workbench.storageInfo",
      since: "1.37.0",
      description:
        "拡張の保存制限まわりの規則とこの拡張の保存件数の参照（変更はできない）",
    },
    {
      id: "workbench.fileOperationInfo",
      since: "1.38.0",
      description:
        "拡張のファイル操作制限まわりの規則とこの拡張の読み書き可否の参照（変更はできない）",
    },
    {
      id: "workbench.searchInfo",
      since: "1.39.0",
      description:
        "拡張の検索制限まわりの規則とこの拡張の検索可否の参照（変更はできない）",
    },
    {
      id: "workbench.languageFeatureInfo",
      since: "1.40.0",
      description:
        "拡張の言語機能制限まわりの規則とこの拡張の提供状況の参照（変更はできない）",
    },
    {
      id: "workbench.diagnosticInfo",
      since: "1.41.0",
      description:
        "拡張の診断制限まわりの規則とこの拡張の診断状況の参照（変更はできない）",
    },
    {
      id: "workbench.taskExecutionInfo",
      since: "1.42.0",
      description:
        "拡張のタスク実行制限まわりの規則とこの拡張のタスク実行状況の参照（変更はできない）",
    },
    {
      id: "workbench.debugExecutionInfo",
      since: "1.43.0",
      description:
        "拡張のデバッグ実行制限まわりの規則とこの拡張のデバッグ実行状況の参照（変更はできない）",
    },
    {
      id: "workbench.terminalInfo",
      since: "1.44.0",
      description:
        "拡張のターミナル制限まわりの規則とこの拡張のターミナル状況の参照（変更はできない）",
    },
    {
      id: "workbench.outputInfo",
      since: "1.45.0",
      description:
        "拡張の出力制限まわりの規則とこの拡張の出力状況の参照（変更はできない）",
    },
    {
      id: "workbench.notificationInfo",
      since: "1.46.0",
      description:
        "拡張の通知制限まわりの規則とこの拡張の通知状況の参照（変更はできない）",
    },
    {
      id: "workbench.progressInfo",
      since: "1.47.0",
      description:
        "拡張の進捗制限まわりの規則とこの拡張の進捗状況の参照（変更はできない）",
    },
    {
      id: "workbench.quickPickInfo",
      since: "1.48.0",
      description:
        "拡張のクイックピック制限まわりの規則とこの拡張のクイックピック状況の参照（変更はできない）",
    },
    {
      id: "workbench.inputBoxInfo",
      since: "1.49.0",
      description:
        "拡張の入力ボックス制限まわりの規則とこの拡張の入力ボックス状況の参照（変更はできない）",
    },
    {
      id: "workbench.statusBarInfo",
      since: "1.50.0",
      description:
        "拡張のステータスバー制限まわりの規則とこの拡張のステータスバー状況の参照（変更はできない）",
    },
    {
      id: "workbench.treeViewInfo",
      since: "1.51.0",
      description:
        "拡張のツリービュー制限まわりの規則とこの拡張のツリービュー状況の参照（変更はできない）",
    },    {
      id: "workbench.webviewInfo",
      since: "1.52.0",
      description:
        "拡張の Webview 制限まわりの規則とこの拡張の Webview 状況の参照（変更はできない）",
    },
    {
      id: "workbench.configurationSecretsInfo",
      since: "1.53.0",
      description:
        "拡張の設定・シークレット制限まわりの規則とこの拡張の設定・シークレット状況の参照（変更はできない）",
    },
    {
      id: "workbench.commandInfo",
      since: "1.54.0",
      description:
        "拡張のコマンド制限まわりの規則とこの拡張のコマンド状況の参照（変更はできない）",
    },
    {
      id: "workbench.keybindingSnippetInfo",
      since: "1.55.0",
      description:
        "拡張のキーバインド・スニペット制限まわりの規則とこの拡張の登録状況の参照（変更はできない）",
    },
    {
      id: "workbench.themeIconInfo",
      since: "1.56.0",
      description:
        "拡張のテーマ・アイコン制限まわりの規則とこの拡張の登録状況の参照（変更はできない）",
    },
    {
      id: "workbench.editorOperationInfo",
      since: "1.57.0",
      description:
        "拡張のエディタ操作制限まわりの規則とこの拡張の要求状況の参照（変更はできない）",
    },
    {
      id: "workbench.tabWorkspaceInfo",
      since: "1.58.0",
      description:
        "拡張のタブ・ワークスペース制限まわりの規則とこの拡張の要求状況の参照（変更はできない）",
    },
    {
      id: "workbench.workbenchOperationInfo",
      since: "1.59.0",
      description:
        "拡張のワークベンチ操作制限まわりの規則とこの拡張の利用可否の参照（変更はできない）",
    },
    {
      id: "workbench.permissionLimitInfo",
      since: "1.60.0",
      description:
        "拡張の権限制限まわりの規則とこの拡張の宣言件数の参照（変更はできない）",
    },
    {
      id: "workbench.manifestLimitInfo",
      since: "1.61.0",
      description:
        "拡張の宣言制限まわりの規則とこの拡張の宣言件数の参照（変更はできない）",
    },
    {
      id: "workbench.compatibilityLimitInfo",
      since: "1.62.0",
      description:
        "拡張の互換制限まわりの規則とこの拡張の宣言・理由の件数の参照（変更はできない）",
    },
    {
      id: "workbench.activationLimitInfo",
      since: "1.63.0",
      description:
        "拡張の起動制限まわりの規則とこの拡張の宣言・登録の件数の参照（変更はできない）",
    },
    {
      id: "workbench.isolationLimitInfo",
      since: "1.64.0",
      description:
        "拡張の隔離制限まわりの規則とこの拡張の隔離の形・宣言・登録の件数の参照（変更はできない）",
    },
    {
      id: "workbench.startupLimitInfo",
      since: "1.65.0",
      description:
        "拡張の起動（startup）制限まわりの規則とこの拡張の起動状態・宣言・登録の件数の参照（変更はできない）",
    },
    {
      id: "workbench.responseLimitInfo",
      since: "1.66.0",
      description:
        "拡張の応答制限まわりの規則とこの拡張の応答待ち状態・宣言・登録の件数の参照（変更はできない）",
    },
    {
      id: "workbench.storageLimitInfo",
      since: "1.67.0",
      description:
        "拡張の保存制限まわりの規則とこの拡張の保存状態・宣言・登録の件数の参照（変更はできない）",
    },
    {
      id: "workbench.fileOperationLimitInfo",
      since: "1.68.0",
      description:
        "拡張のファイル操作制限まわりの規則とこの拡張の読み書き可否・上限・宣言・登録の件数の参照（変更はできない）",
    },
    {
      id: "workbench.searchLimitInfo",
      since: "1.69.0",
      description:
        "拡張の検索制限まわりの規則とこの拡張の検索可否・上限・直近の検索回数・宣言・登録の件数の参照（変更はできない）",
    },
    {
      id: "workbench.languageFeatureLimitInfo",
      since: "1.70.0",
      description:
        "拡張の言語機能制限まわりの規則とこの拡張の提供可否・プロバイダー件数・上限・直近の要求回数・宣言・登録の件数の参照（変更はできない）",
    },
    {
      id: "workbench.diagnosticLimitInfo",
      since: "1.71.0",
      description:
        "拡張の診断制限まわりの規則とこの拡張の表示可否・コレクションと診断の件数・上限・宣言・登録の件数の参照（変更はできない）",
    },
    {
      id: "workbench.taskExecutionLimitInfo",
      since: "1.72.0",
      description:
        "拡張のタスク実行制限まわりの規則とこの拡張の提供・実行可否・プロバイダーと提供タスクと実行中タスクの件数・上限・宣言・登録の件数の参照（変更はできない）",
    },
    {
      id: "workbench.debugExecutionLimitInfo",
      since: "1.73.0",
      description:
        "拡張のデバッグ実行制限まわりの規則とこの拡張の開始・提供・参照可否・プロバイダーと提供構成の件数・デバッグ中かどうか・上限・宣言・登録の件数の参照（変更はできない）",
    },
    {
      id: "workbench.terminalLimitInfo",
      since: "1.74.0",
      description:
        "拡張のターミナル制限まわりの規則とこの拡張の作成・参照可否・ターミナル件数・上限・宣言・登録の件数の参照（変更はできない）",
    },
    {
      id: "workbench.outputLimitInfo",
      since: "1.75.0",
      description:
        "拡張の出力制限まわりの規則とこの拡張の書き込み・参照可否・チャンネル件数・上限・宣言・登録の件数の参照（変更はできない）",
    },
    {
      id: "workbench.notificationLimitInfo",
      since: "1.76.0",
      description:
        "拡張の通知制限まわりの規則とこの拡張の表示・参照可否・待機件数・上限・宣言・登録の件数の参照（変更はできない）",
    },
    {
      id: "workbench.progressLimitInfo",
      since: "1.77.0",
      description:
        "拡張の進捗制限まわりの規則とこの拡張の表示・参照可否・進捗件数・上限・宣言・登録の件数の参照（変更はできない）",
    },
    {
      id: "workbench.quickPickLimitInfo",
      since: "1.78.0",
      description:
        "拡張のクイックピック制限まわりの規則とこの拡張の表示・参照可否・表示中件数・上限・宣言・登録の件数の参照（変更はできない）",
    },
    {
      id: "workbench.inputBoxLimitInfo",
      since: "1.79.0",
      description:
        "拡張の入力ボックス制限まわりの規則とこの拡張の表示・参照可否・表示中件数・上限・宣言・登録の件数の参照（変更はできない）",
    },
    {
      id: "workbench.statusBarLimitInfo",
      since: "1.80.0",
      description:
        "拡張のステータスバー制限まわりの規則とこの拡張の表示・参照可否・項目件数・上限・宣言・登録の件数の参照（変更はできない）",
    },
    {
      id: "workbench.treeViewLimitInfo",
      since: "1.81.0",
      description:
        "拡張のツリービュー制限まわりの規則とこの拡張の表示・参照可否・ビューと項目の件数・上限・宣言・登録の件数の参照（変更はできない）",
    },
    {
      id: "workbench.webviewLimitInfo",
      since: "1.82.0",
      description:
        "拡張のWebview制限まわりの規則とこの拡張の表示・参照可否・パネルの件数・上限・宣言・登録の件数の参照（変更はできない）",
    },
    {
      id: "workbench.configurationSecretsLimitInfo",
      since: "1.83.0",
      description:
        "拡張の設定・シークレット制限まわりの規則とこの拡張の参照可否・件数・上限・宣言・登録の件数の参照（変更はできない）",
    },
    {
      id: "workbench.tabWorkspaceLimitInfo",
      since: "1.84.0",
      description:
        "拡張のワークスペース・ファイル制限まわりの規則とこの拡張の参照可否・件数・上限・宣言・登録の件数の参照（変更はできない）",
    },
    {
      id: "workbench.searchReplaceLimitInfo",
      since: "1.85.0",
      description:
        "拡張の検索・置換制限まわりの規則とこの拡張の参照可否・件数・上限・宣言・登録の件数の参照（変更はできない）",
    },
    {
      id: "workbench.commandLimitInfo",
      since: "1.86.0",
      description:
        "拡張のコマンド制限まわりの規則とこの拡張の参照可否・件数・上限・宣言・登録の件数の参照（変更はできない）",
    },
    {
      id: "workbench.keybindingSnippetLimitInfo",
      since: "1.87.0",
      description:
        "拡張のキーバインド・スニペット制限まわりの規則とこの拡張の参照可否・件数・上限・宣言・登録の件数の参照（変更はできない）",
    },
    {
      id: "workbench.themeIconLimitInfo",
      since: "1.88.0",
      description:
        "拡張のテーマ・アイコン制限まわりの規則とこの拡張の参照可否・件数・上限・宣言・登録の件数の参照（変更はできない）",
    },
    {
      id: "workbench.displayLimitInfo",
      since: "1.89.0",
      description:
        "拡張の表示制限まわりの規則とこの拡張の参照可否・件数・上限の参照（変更はできない）",
    },
    {
      id: "workbench.editorOperationLimitInfo",
      since: "1.90.0",
      description:
        "拡張のエディタ操作制限まわりの規則とこの拡張の参照可否・件数・上限の参照（変更はできない）",
    },
    {
      id: "workbench.workbenchOperationLimitInfo",
      since: "1.91.0",
      description:
        "拡張のワークベンチ操作制限まわりの規則とこの拡張の参照可否・件数・上限の参照（変更はできない）",
    },
    {
      id: "workbench.languageLimitInfo",
      since: "1.92.0",
      description:
        "拡張の言語制限まわりの規則とこの拡張の参照可否・件数・上限の参照（変更はできない）",
    },
    {
      id: "workbench.settingLimitInfo",
      since: "1.93.0",
      description:
        "拡張の設定制限まわりの規則とこの拡張の参照可否・件数・上限の参照（変更はできない）",
    },
    {
      id: "workbench.extensionLimitInfo",
      since: "1.94.0",
      description:
        "拡張の拡張制限まわりの規則とこの拡張の参照可否・件数・上限の参照（変更はできない）",
    },
    {
      id: "workbench.gitLimitInfo",
      since: "1.95.0",
      description:
        "拡張のGit制限まわりの規則とこの拡張の参照可否・件数・上限の参照（変更はできない）",
    },
    {
      id: "workbench.workspaceLimitInfo",
      since: "1.96.0",
      description:
        "拡張のワークスペース制限まわりの規則とこの拡張の参照可否・件数・上限の参照（変更はできない）",
    },
    {
      id: "workbench.editorTabLimitInfo",
      since: "1.97.0",
      description:
        "拡張のエディター・タブ制限まわりの規則とこの拡張の参照可否・件数・上限の参照（変更はできない）",
    },
    {
      id: "workbench.runConfigurationLimitInfo",
      since: "1.98.0",
      description:
        "拡張の実行構成制限まわりの規則とこの拡張の参照可否・件数・上限の参照（変更はできない）",
    },
    {
      id: "workbench.languageServerLimitInfo",
      since: "1.99.0",
      description:
        "拡張の言語サーバー制限まわりの規則とこの拡張の参照可否・件数・上限の参照（変更はできない）",
    },
    {
      id: "workbench.fileWatcherLimitInfo",
      since: "1.100.0",
      description:
        "拡張のファイル監視制限まわりの規則とこの拡張の参照可否・件数・上限の参照（変更はできない）",
    },
    {
      id: "workbench.processExecutionLimitInfo",
      since: "1.101.0",
      description:
        "拡張のプロセス実行制限まわりの規則とこの拡張の参照可否・件数・上限の参照（変更はできない）",
    },
    {
      id: "workbench.eventSubscriptionLimitInfo",
      since: "1.102.0",
      description:
        "拡張のイベント購読制限まわりの規則とこの拡張の参照可否・件数・上限の参照（変更はできない）",
    },
    {
      id: "workbench.ipcRequestLimitInfo",
      since: "1.103.0",
      description:
        "拡張のIPCリクエスト制限まわりの規則とこの拡張の参照可否・件数・上限の参照（変更はできない）",
    },
    {
      id: "workbench.typecheckExecutionLimitInfo",
      since: "1.104.0",
      description:
        "拡張の型チェック実行制限まわりの規則とこの拡張の参照可否・件数・上限の参照（変更はできない）",
    },
    {
      id: "workbench.gitOperationLimitInfo",
      since: "1.105.0",
      description:
        "拡張のGit操作実行制限まわりの規則とこの拡張の参照可否・件数・上限の参照（変更はできない）",
    },
    {
      id: "workbench.debugAdapterDetectionLimitInfo",
      since: "1.106.0",
      description:
        "拡張のデバッグアダプタ検出制限まわりの規則とこの拡張の参照可否・件数・上限の参照（変更はできない）",
    },
  ];

/**
 * 💡 拡張が購読できるイベントの種類。ペイロードはワークスペース内の
 * 💡 相対パスなど最小限の情報だけで、本文や絶対パスは含めない。
 */
export const EXTENSION_EVENT_TYPES = [
  "didSaveTextDocument",
  "didChangeFiles",
  "didCreateFiles",
  "didDeleteFiles",
  "didRenameFiles",
  "didChangeWorkspace",
] as const;

/** 💡 拡張が購読できるイベントの種類。 */
export type ExtensionEventType = (typeof EXTENSION_EVENT_TYPES)[number];

/** 💡 イベント種別が現在の拡張APIで購読できるかを返す。 */
export function isKnownExtensionEventType(
  type: string,
): type is ExtensionEventType {
  return (EXTENSION_EVENT_TYPES as readonly string[]).includes(type);
}

/** 💡 権限IDが現在の拡張APIカタログにあるかを返す。 */
export function isKnownExtensionCapability(id: string): boolean {
  return EXTENSION_CAPABILITIES.some((capability) => capability.id === id);
}

/** 💡 バージョン範囲を解釈できたかと、対象版が満たすかを分けて返す。 */
export interface VersionRangeEvaluation {
  valid: boolean;
  satisfied: boolean;
}

type VersionTuple = readonly [number, number, number];

/** 💡 バージョン範囲の上限。互換判定の情報も同じ値を参照する。 */
export const VERSION_RANGE_LIMITS = {
  rangeChars: 128,
  clauses: 8,
  comparators: 16,
} as const;

const MAX_RANGE_LENGTH = VERSION_RANGE_LIMITS.rangeChars;
const MAX_RANGE_CLAUSES = VERSION_RANGE_LIMITS.clauses;
const MAX_RANGE_COMPARATORS = VERSION_RANGE_LIMITS.comparators;
const COMPARATOR_PATTERN =
  /^(>=|<=|>|<|=|!=|\^|~)?v?(\d+)(?:\.(\d+))?(?:\.(\d+))?(?:-[0-9A-Za-z.-]+)?(?:\+[0-9A-Za-z.-]+)?$/;
const WILDCARD_PATTERN = /^(?:(\d+)(?:\.(\d+))?\.)?(?:x|X|\*)$/;

/**
 * 💡 `x.y.z` 形式の版を数値の組へ変換し、不正なら null を返す。
 * 💡 プレリリース／ビルドメタデータ付きも受け付け、数値部分で比べる。
 */
export function parseExtensionVersion(
  version: string,
): VersionTuple | null {
  const match =
    /^v?(\d+)\.(\d+)\.(\d+)(?:-[0-9A-Za-z.-]+)?(?:\+[0-9A-Za-z.-]+)?$/.exec(
      version,
    );
  if (match === null) return null;
  const parsed: VersionTuple = [
    Number(match[1]),
    Number(match[2]),
    Number(match[3]),
  ];
  return parsed.every((part) => Number.isSafeInteger(part)) ? parsed : null;
}

function compareVersion(a: VersionTuple, b: VersionTuple): number {
  for (let index = 0; index < 3; index += 1) {
    if (a[index] !== b[index]) return a[index] - b[index];
  }
  return 0;
}

function caretUpperBound(base: VersionTuple): VersionTuple {
  if (base[0] > 0) return [base[0] + 1, 0, 0];
  if (base[1] > 0) return [0, base[1] + 1, 0];
  return [0, 0, base[2] + 1];
}

function evaluateComparator(
  token: string,
  version: VersionTuple,
): VersionRangeEvaluation {
  if (token === "*" || token === "x" || token === "X") {
    return { valid: true, satisfied: true };
  }

  const wildcard = WILDCARD_PATTERN.exec(token);
  if (wildcard !== null && token.includes(".")) {
    const major = Number(wildcard[1]);
    const minor =
      wildcard[2] === undefined ? null : Number(wildcard[2]);
    if (
      !Number.isSafeInteger(major) ||
      (minor !== null && !Number.isSafeInteger(minor))
    ) {
      return { valid: false, satisfied: false };
    }
    return {
      valid: true,
      satisfied:
        version[0] === major && (minor === null || version[1] === minor),
    };
  }

  const match = COMPARATOR_PATTERN.exec(token);
  if (match === null) return { valid: false, satisfied: false };
  const operator = match[1] ?? "=";
  // 💡 部分版（`^1`、`>=1.2` 等）は不足分を0で補い、精度を覚える。
  const precision =
    match[4] !== undefined ? 3 : match[3] !== undefined ? 2 : 1;
  const base: VersionTuple = [
    Number(match[2]),
    match[3] === undefined ? 0 : Number(match[3]),
    match[4] === undefined ? 0 : Number(match[4]),
  ];
  if (!base.every((part) => Number.isSafeInteger(part))) {
    return { valid: false, satisfied: false };
  }
  const comparison = compareVersion(version, base);
  // 💡 部分版の上限（`1` は <2.0.0、`1.2` は <1.3.0）。
  const partialUpper: VersionTuple =
    precision === 1
      ? [base[0] + 1, 0, 0]
      : precision === 2
        ? [base[0], base[1] + 1, 0]
        : base;
  const belowPartialUpper = compareVersion(version, partialUpper) < 0;
  switch (operator) {
    case "=":
      return {
        valid: true,
        satisfied:
          precision === 3
            ? comparison === 0
            : comparison >= 0 && belowPartialUpper,
      };
    case "!=":
      return {
        valid: true,
        satisfied:
          precision === 3
            ? comparison !== 0
            : comparison < 0 || !belowPartialUpper,
      };
    case ">":
      return {
        valid: true,
        satisfied:
          precision === 3 ? comparison > 0 : !belowPartialUpper,
      };
    case ">=":
      return { valid: true, satisfied: comparison >= 0 };
    case "<":
      return { valid: true, satisfied: comparison < 0 };
    case "<=":
      return {
        valid: true,
        satisfied:
          precision === 3 ? comparison <= 0 : belowPartialUpper,
      };
    case "^": {
      const upper =
        precision === 1
          ? [base[0] + 1, 0, 0]
          : precision === 2 && base[0] === 0
            ? [0, base[1] + 1, 0]
            : caretUpperBound(base);
      return {
        valid: true,
        satisfied:
          comparison >= 0 &&
          compareVersion(version, upper as VersionTuple) < 0,
      };
    }
    case "~": {
      const upper: VersionTuple =
        precision === 1 ? [base[0] + 1, 0, 0] : [base[0], base[1] + 1, 0];
      return {
        valid: true,
        satisfied:
          comparison >= 0 && compareVersion(version, upper) < 0,
      };
    }
    default:
      return { valid: false, satisfied: false };
  }
}

/**
 * 💡 バージョン範囲を評価する。対応形式は未指定・空文字・`*`、完全一致、
 * 💡 `^x.y.z`、`~x.y.z`、比較演算子、空白区切りのAND、`||` 区切りのOR、
 * 💡 `1.x` / `1.2.x`。解釈できない形式は互換なしとして扱う。
 */
export function evaluateVersionRange(
  range: string | undefined,
  version: string,
): VersionRangeEvaluation {
  if (range === undefined || range.trim() === "") {
    return { valid: true, satisfied: true };
  }
  const parsedVersion = parseExtensionVersion(version);
  if (parsedVersion === null || range.length > MAX_RANGE_LENGTH) {
    return { valid: false, satisfied: false };
  }

  const clauses = range.trim().split(/\s*\|\|\s*/);
  if (
    clauses.length === 0 ||
    clauses.length > MAX_RANGE_CLAUSES ||
    clauses.some((clause) => clause === "")
  ) {
    return { valid: false, satisfied: false };
  }

  let comparatorCount = 0;
  for (const clause of clauses) {
    // 💡 `>= 1.2.0` のように演算子と版の間に空白があっても受ける。
    const rawTokens = clause.split(/\s+/).filter((token) => token !== "");
    const tokens: string[] = [];
    for (const token of rawTokens) {
      if (
        tokens.length > 0 &&
        /^(>=|<=|>|<|=|!=|\^|~)$/.test(tokens[tokens.length - 1])
      ) {
        tokens[tokens.length - 1] += token;
      } else {
        tokens.push(token);
      }
    }
    comparatorCount += tokens.length;
    if (tokens.length === 0 || comparatorCount > MAX_RANGE_COMPARATORS) {
      return { valid: false, satisfied: false };
    }
    const evaluations = tokens.map((token) =>
      evaluateComparator(token, parsedVersion),
    );
    if (evaluations.some((evaluation) => !evaluation.valid)) {
      return { valid: false, satisfied: false };
    }
    if (evaluations.every((evaluation) => evaluation.satisfied)) {
      return { valid: true, satisfied: true };
    }
  }
  return { valid: true, satisfied: false };
}

/** 💡 バージョン範囲を対象版が満たすかだけを返す簡易判定。 */
export function versionRangeSatisfied(
  range: string | undefined,
  version: string,
): boolean {
  return evaluateVersionRange(range, version).satisfied;
}

/** 💡 拡張マニフェストの互換状態。従来形式は互換だが明示宣言を促す。 */
export type ExtensionCompatibilityStatus =
  | "compatible"
  | "legacy"
  | "incompatible";

/** 💡 本体版と拡張API版の両方に対する互換判定結果。 */
export interface ExtensionCompatibility {
  compatible: boolean;
  status: ExtensionCompatibilityStatus;
  issues: string[];
}

/** 💡 互換判定へ渡す宣言と現在の版。 */
export interface ExtensionCompatibilityInput {
  engineRequirement: string | null;
  apiVersionRequirement: string | null;
  appVersion: string;
  extensionApiVersion?: string;
  capabilities?: readonly string[];
}

/**
 * 💡 `engines.touwa` と `apiVersion` を現在の本体版・拡張API版へ照合する。
 * 💡 `apiVersion` 未指定の既存マニフェストは拡張API 1.x の間だけ
 * 💡 従来形式として互換扱いにし、2.0 以降は互換なしにする。
 * 💡 宣言した権限の追加版（since）より古い版まで apiVersion が
 * 💡 許す場合は、互換のまま警告として issues に残す。
 */
export function evaluateExtensionCompatibility(
  input: ExtensionCompatibilityInput,
): ExtensionCompatibility {
  const extensionApiVersion =
    input.extensionApiVersion ?? EXTENSION_API_VERSION;
  const issues: string[] = [];

  if (input.engineRequirement !== null) {
    const engine = evaluateVersionRange(
      input.engineRequirement,
      input.appVersion,
    );
    if (!engine.valid) {
      issues.push(
        `engines.touwa の範囲「${input.engineRequirement}」を解釈できません。`,
      );
    } else if (!engine.satisfied) {
      issues.push(
        `Touwa Editor ${input.appVersion} は engines.touwa「${input.engineRequirement}」を満たしません。`,
      );
    }
  }

  if (input.apiVersionRequirement !== null) {
    const api = evaluateVersionRange(
      input.apiVersionRequirement,
      extensionApiVersion,
    );
    if (!api.valid) {
      issues.push(
        `apiVersion の範囲「${input.apiVersionRequirement}」を解釈できません。`,
      );
    } else if (!api.satisfied) {
      issues.push(
        `拡張API ${extensionApiVersion} は apiVersion「${input.apiVersionRequirement}」を満たしません。`,
      );
    }
  }

  const apiMajor = parseExtensionVersion(extensionApiVersion)?.[0] ?? 0;
  if (input.apiVersionRequirement === null && apiMajor >= 2) {
    issues.push(
      "apiVersion が未指定のため、拡張API 2.0 以降では互換として扱えません。",
    );
  }

  if (issues.length > 0) {
    return { compatible: false, status: "incompatible", issues };
  }

  // 💡 権限の追加版より古い拡張APIまで宣言範囲が許すと、旧版では
  // 💡 未知権限として起動できなくなる。互換のまま警告を残す。
  const warnings: string[] = [];
  if (input.apiVersionRequirement !== null && input.capabilities) {
    for (const id of input.capabilities) {
      const capability = EXTENSION_CAPABILITIES.find(
        (candidate) => candidate.id === id,
      );
      if (capability === undefined) continue;
      const since = parseExtensionVersion(capability.since);
      if (since === null || compareVersion(since, [1, 0, 0]) <= 0) continue;
      const beforeSince: VersionTuple =
        since[1] > 0
          ? [since[0], since[1] - 1, 999999]
          : [since[0] - 1, 999999, 999999];
      const beforeText = beforeSince.join(".");
      if (
        evaluateVersionRange(input.apiVersionRequirement, beforeText)
          .satisfied
      ) {
        warnings.push(
          `権限 ${id} は拡張API ${capability.since} で追加されましたが、apiVersion「${input.apiVersionRequirement}」はそれより古い版も許します。`,
        );
      }
    }
  }
  return {
    compatible: true,
    status: input.apiVersionRequirement === null ? "legacy" : "compatible",
    issues: warnings,
  };
}
