"use client";

import { useState, useEffect, useTransition } from "react";
import {
  Bot,
  User,
  ArrowRight,
  UserPlus,
  QrCode,
  Users,
  Handshake,
  Server,
  ChevronRight,
  ChevronDown,
  ChevronUp,
  X,
  CheckSquare,
  Square,
  Camera,
} from "lucide-react";
import { getPersonalityLabel } from "@/lib/constants/personalities";
import { cn } from "@/lib/utils/cn";
import type { FriendData } from "@/lib/types";
import type { AuthUser } from "@/lib/types/auth";
import { createAgent } from "@/lib/actions/ai-agent";
import { useServerActionWithAuth } from "@/lib/hooks/useServerActionWithAuth";
import { getUserServicesWithDetails } from "@/lib/actions/services";
import { listLLMProviderModels } from "@/lib/actions/llm-models";
import type { UserServiceWithDetails } from "@/lib/types/service";
import type { LLMProviderModels } from "@/lib/types/llm-model";
import { VoiceAgentSettingsSection } from "@/components/friends/VoiceAgentSettingsSection";
import { GREEN_RANGE_SLIDER_CLASS } from "@/lib/ui/green-range-slider";
import { VOICE_MAX_RESPONSE_TOKENS_DEFAULT } from "@/lib/voice/voice-max-response-tokens";
import { ServiceSelectorModal } from "@/components/services/ServiceSelectorModal";
import { generateAgentIntroduction } from "@/lib/actions/agent-introduction";
import { enhanceSystemPrompt } from "@/lib/actions/prompt-enhancement";
import { useRouter } from "next/navigation";
import { ImageCropper } from "@/components/ui/ImageCropper";
import { uploadAgentAvatar } from "@/lib/api/upload";

type AddType = "user" | "ai" | "group" | null;

interface AddFriendsPanelProps {
  user: AuthUser;
}

/**
 * 新規追加パネル - 完璧に統一されたデザインシステム
 */
export function AddFriendsPanel({ user }: AddFriendsPanelProps) {
  const [selectedType, setSelectedType] = useState<AddType>(null);

  // ローカル状態を使用
  const currentSelectedType = selectedType;
  const setCurrentSelectedType = setSelectedType;

  const addTypes = [
    {
      type: "user" as const,
      icon: User,
      title: "ユーザー",
      description: "他のユーザーとつながって会話しよう",
      comingSoon: true,
    },
    {
      type: "ai" as const,
      icon: Bot,
      title: "エージェント",
      description: "様々な個性を持つAIと会話しよう",
      comingSoon: false,
    },
    {
      type: "group" as const,
      icon: Handshake,
      title: "グループ",
      description: "複数の友だちやAIとグループチャット",
      comingSoon: true,
    },
  ];

  return (
    <div className="flex flex-col h-full bg-gray-50 dark:bg-gray-900">
      {/* モバイル・タブレット用の従来レイアウト */}
      <div className="lg:hidden">
        {currentSelectedType ? (
          currentSelectedType === "ai" ? (
            <AIAgentCreationPanel onBack={() => setCurrentSelectedType(null)} />
          ) : (
            <UserFriendAddPanel onBack={() => setCurrentSelectedType(null)} />
          )
        ) : (
          <div className="flex flex-col h-full">
            {/* ヘッダー */}
            <div className="flex items-center px-4 h-16 bg-white border-b border-gray-200 sm:h-16 sm:px-6 dark:bg-gray-900 dark:border-gray-700">
              <h1 className="text-xl font-bold text-gray-900 dark:text-white">
                追加
              </h1>
            </div>

            {/* 選択カード */}
            <div className="flex overflow-y-auto flex-1 justify-center items-start p-4 pb-8 sm:p-6">
              <div className="space-y-4 w-full">
                {addTypes.map((type) => {
                  const Icon = type.icon;
                  return (
                    <button
                      key={type.type}
                      onClick={() =>
                        !type.comingSoon && setCurrentSelectedType(type.type)
                      }
                      disabled={type.comingSoon}
                      className={cn(
                        "relative w-full bg-white dark:bg-gray-800 rounded-xl border p-4 sm:p-6 shadow-sm hover:shadow-md transition-all duration-200 text-left block min-h-[104px]",
                        type.comingSoon
                          ? "opacity-60 cursor-not-allowed border-gray-300 dark:border-gray-700"
                          : "border-gray-300 dark:border-gray-700 hover:border-green-300 dark:hover:border-green-600",
                      )}
                    >
                      <div className="flex justify-between items-start mb-2">
                        <h3 className="flex items-center font-medium text-gray-900 dark:text-white">
                          <Icon className="mr-2 w-5 h-5" />
                          {type.title}
                          {type.comingSoon && (
                            <span className="ml-2 px-2 py-0.5 text-[10px] font-medium text-gray-600 bg-gray-100 rounded dark:text-gray-400 dark:bg-gray-700">
                              近日追加予定
                            </span>
                          )}
                        </h3>
                        <ChevronRight className="flex-shrink-0 w-5 h-5 text-gray-400 dark:text-gray-500" />
                      </div>
                      <p className="text-sm text-gray-600 dark:text-gray-400">
                        {type.description}
                      </p>
                    </button>
                  );
                })}
              </div>
            </div>
          </div>
        )}
      </div>

      {/* デスクトップ用レイアウト */}
      <div className="hidden flex-col h-full lg:flex">
        {/* 選択カード */}
        <div className="flex overflow-y-auto flex-1 items-start p-4 lg:p-6">
          <div className="space-y-6 w-full">
            {addTypes.map((type) => {
              const Icon = type.icon;
              const isSelected = currentSelectedType === type.type;
              return (
                <button
                  key={type.type}
                  onClick={() =>
                    !type.comingSoon && setCurrentSelectedType(type.type)
                  }
                  disabled={type.comingSoon}
                  className={cn(
                    "relative w-full bg-white dark:bg-gray-800 rounded-xl border p-6 shadow-sm hover:shadow-md transition-all duration-200 text-left block min-h-[104px]",
                    type.comingSoon
                      ? "opacity-60 cursor-not-allowed border-gray-300 dark:border-gray-700"
                      : isSelected
                        ? "border-green-400 bg-green-50 dark:bg-green-500/10"
                        : "border-gray-300 dark:border-gray-700 hover:border-green-300 dark:hover:border-green-600",
                  )}
                >
                  <div className="flex justify-between items-start mb-2">
                    <h3 className="flex items-center font-medium text-gray-900 dark:text-white lg:text-sm">
                      <Icon className="mr-2 w-5 h-5" />
                      {type.title}
                      {type.comingSoon && (
                        <span className="ml-2 px-2 py-0.5 text-[10px] font-medium text-gray-600 bg-gray-100 rounded dark:text-gray-400 dark:bg-gray-700">
                          近日追加予定
                        </span>
                      )}
                    </h3>
                    <ChevronRight className="flex-shrink-0 w-5 h-5 text-gray-400 dark:text-gray-500" />
                  </div>
                  <p className="text-sm text-gray-600 dark:text-gray-400 lg:text-xs">
                    {type.description}
                  </p>
                </button>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
}

/**
 * デスクトップ用の右側パネル - 完璧に統一されたデザインシステム
 */
export function AddFriendsRightPanel({
  selectedType,
  user,
}: {
  selectedType: AddType;
  user: AuthUser;
}) {
  if (selectedType === "ai") {
    return <AIAgentCreationPanel onBack={() => {}} isDesktop />;
  }

  if (selectedType === "user") {
    return <UserFriendAddPanel onBack={() => {}} isDesktop />;
  }

  return (
    <>
      {/* ヘッダー */}
      <div className="flex justify-between items-center px-4 h-16 bg-white border-b border-gray-200 sm:h-16 sm:px-6 dark:bg-gray-900 dark:border-gray-700">
        <div className="flex items-center space-x-3">
          <div className="flex justify-center items-center w-10 h-10 bg-green-100 rounded-lg dark:bg-green-500/20">
            <UserPlus className="w-5 h-5 text-green-600 dark:text-green-400" />
          </div>
          <div>
            <h2 className="text-sm font-semibold text-gray-900 dark:text-white">
              新規追加
            </h2>
            <p className="text-xs text-gray-500 dark:text-gray-400">
              左側から追加したい種類を選択してください
            </p>
          </div>
        </div>
      </div>

      {/* メインコンテンツエリア */}
      <div className="flex flex-1 justify-center items-center bg-gray-50 dark:bg-gray-900">
        <div className="p-4 text-center sm:p-8">
          <div className="flex justify-center items-center mx-auto mb-4 w-16 h-16 bg-green-100 rounded-2xl shadow-lg dark:bg-green-500/20 shadow-green-500/20">
            <UserPlus className="w-8 h-8 text-green-600 drop-shadow-[0_0_8px_rgba(34,197,94,0.5)] dark:text-green-400" />
          </div>
          <h3 className="mb-2 text-lg font-semibold text-gray-900 dark:text-white">
            友だちを追加
          </h3>
          <p className="mb-6 max-w-md text-sm text-gray-500 dark:text-gray-400">
            左側から種類を選択して、新しい友だちを追加しましょう
          </p>
          <div className="flex gap-6 justify-center">
            <div className="flex items-center space-x-2 text-xs text-gray-500 dark:text-gray-400">
              <div className="flex justify-center items-center w-8 h-8 bg-green-100 rounded-lg dark:bg-green-500/20">
                <User className="w-4 h-4 text-green-600 dark:text-green-400" />
              </div>
              <span>ユーザー</span>
            </div>
            <div className="flex items-center space-x-2 text-xs text-gray-500 dark:text-gray-400">
              <div className="flex justify-center items-center w-8 h-8 bg-green-100 rounded-lg dark:bg-green-500/20">
                <Bot className="w-4 h-4 text-green-600 dark:text-green-400" />
              </div>
              <span>AI</span>
            </div>
            <div className="flex items-center space-x-2 text-xs text-gray-500 dark:text-gray-400">
              <div className="flex justify-center items-center w-8 h-8 bg-green-100 rounded-lg dark:bg-green-500/20">
                <Handshake className="w-4 h-4 text-green-600 dark:text-green-400" />
              </div>
              <span>グループ</span>
            </div>
          </div>
        </div>
      </div>
    </>
  );
}

export interface AIAgentCreationPanelProps {
  onBack: () => void;
  isDesktop?: boolean;
}

export function AIAgentCreationPanel({
  onBack,
  isDesktop = false,
}: AIAgentCreationPanelProps) {
  const router = useRouter();
  const [formData, setFormData] = useState({
    // 基本情報
    name: "",
    description: "",
    avatar_url: "",

    // ペルソナ設定
    persona_type: "",
    system_prompt: "",

    // LLM設定
    provider: "openai",
    model: "gpt-4.1",
    temperature: 0.7,
    max_tokens: 2000,

    // 機能設定
    tools_enabled: true,
    streaming_enabled: true,

    voice_enabled: true,
    realtime_voice: "marin",
    speech_speed: 1,
    voice_max_response_tokens: VOICE_MAX_RESPONSE_TOKENS_DEFAULT,
    voice_instructions: "",
  });
  const [isPending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);

  // 画像アップロード用の状態
  const [showCropper, setShowCropper] = useState(false);
  const [selectedImage, setSelectedImage] = useState<string | null>(null);
  const [isUploadingAvatar, setIsUploadingAvatar] = useState(false);
  const [pendingAvatarBlob, setPendingAvatarBlob] = useState<Blob | null>(null);

  // プロンプト強化機能の状態
  const [isEnhancing, setIsEnhancing] = useState(false);
  const [enhanceError, setEnhanceError] = useState<string>("");
  const [isEnhanceButtonHovered, setIsEnhanceButtonHovered] = useState(false);

  // サービス選択
  const [userServices, setUserServices] = useState<UserServiceWithDetails[]>(
    [],
  );
  const [selectedServices, setSelectedServices] = useState<
    Array<{
      service_class: string;
      service_name: string;
      tool_selection_mode: "all" | "selected";
      selected_tools: string[];
      enabled: boolean;
    }>
  >([]);
  const [isServiceModalOpen, setIsServiceModalOpen] = useState(false);
  const [expandedServices, setExpandedServices] = useState<Set<string>>(
    new Set(),
  );
  const [providerModels, setProviderModels] = useState<LLMProviderModels[]>([]);
  // WebGPU（ブラウザローカルLLM）が使えるか
  const [localWebGPUSupported, setLocalWebGPUSupported] = useState(true);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      const { checkWebGPUSupport } = await import("@/lib/local-llm/support");
      const support = await checkWebGPUSupport();
      if (!cancelled) setLocalWebGPUSupported(support.supported);
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  // ユーザーのサービス一覧を取得
  useEffect(() => {
    const fetchInitialData = async () => {
      try {
        const [services, llmProviders] = await Promise.all([
          getUserServicesWithDetails(),
          listLLMProviderModels(true),
        ]);
        setUserServices(services);

        setProviderModels(llmProviders);
        if (llmProviders.length > 0) {
          const providerExists = llmProviders.some(
            (provider) => provider.provider === formData.provider,
          );
          const fallbackProvider = providerExists
            ? formData.provider
            : llmProviders[0].provider;
          const fallbackModel =
            llmProviders.find(
              (provider) => provider.provider === fallbackProvider,
            )?.models[0]?.model || "";

          setFormData((prev) => ({
            ...prev,
            provider: fallbackProvider,
            model: fallbackModel || prev.model,
          }));
        }
      } catch (err) {
        console.error("Failed to load initial data:", err);
      }
    };
    fetchInitialData();
  }, []);

  // 401エラー時に自動リフレッシュ
  const createAgentWithAuth = useServerActionWithAuth(createAgent);

  const personalities = [
    {
      id: "assistant",
      name: "アシスタント",
      description: "親切で丁寧なアシスタント",
    },
    {
      id: "creative",
      name: "クリエイティブ",
      description: "創造的で発想豊かな対話",
    },
    {
      id: "analytical",
      name: "アナリティカル",
      description: "論理的で分析的な対話",
    },
    {
      id: "concise",
      name: "簡潔",
      description: "要点を絞った簡潔な応答",
    },
  ];

  const providerLabels: Record<string, string> = {
    openai: "OpenAI",
    anthropic: "Anthropic",
    google: "Google",
    webllm: "ブラウザローカル (WebLLM)",
  };

  const currentProvider = providerModels.find(
    (provider) => provider.provider === formData.provider,
  );
  const currentModelConfig =
    currentProvider?.models.find((model) => model.model === formData.model) ||
    currentProvider?.models[0];
  const temperatureMin = currentModelConfig?.temperature_min ?? 0;
  const temperatureMax = currentModelConfig?.temperature_max ?? 2;
  const isTemperatureFixed = temperatureMin === temperatureMax;
  const maxTokensMin = currentModelConfig?.max_tokens_min ?? 100;
  const maxTokensMax = currentModelConfig?.max_tokens_max ?? 8000;

  const clampToRange = (value: number, min: number, max: number) =>
    Math.min(max, Math.max(min, value));

  const applyModelConstraints = (
    prev: typeof formData,
    provider: string,
    model: string,
  ) => {
    const providerEntry = providerModels.find((p) => p.provider === provider);
    const modelConfig =
      providerEntry?.models.find((m) => m.model === model) ||
      providerEntry?.models[0];

    if (!modelConfig) {
      return { ...prev, provider, model };
    }

    return {
      ...prev,
      provider,
      model: modelConfig.model,
      temperature: clampToRange(
        prev.temperature,
        modelConfig.temperature_min,
        modelConfig.temperature_max,
      ),
      max_tokens: clampToRange(
        prev.max_tokens,
        modelConfig.max_tokens_min,
        modelConfig.max_tokens_max,
      ),
    };
  };

  // サービス追加処理
  const handleAddServices = (
    services: Array<{
      service_class: string;
      service_name: string;
      tool_selection_mode: "all" | "selected";
      selected_tools: string[];
      enabled: boolean;
    }>,
  ) => {
    setSelectedServices([...selectedServices, ...services]);
  };

  // サービス削除処理
  const handleRemoveService = (serviceClass: string) => {
    setSelectedServices(
      selectedServices.filter((s) => s.service_class !== serviceClass),
    );
    setExpandedServices((prev) => {
      const next = new Set(prev);
      next.delete(serviceClass);
      return next;
    });
  };

  // ツール選択の切り替え
  const toggleServiceExpand = (serviceClass: string) => {
    setExpandedServices((prev) => {
      const next = new Set(prev);
      if (next.has(serviceClass)) {
        next.delete(serviceClass);
      } else {
        next.add(serviceClass);
      }
      return next;
    });
  };

  // ツール選択モードの変更
  const updateToolSelection = (
    serviceClass: string,
    mode: "all" | "selected",
    tools: string[],
  ) => {
    setSelectedServices(
      selectedServices.map((s) =>
        s.service_class === serviceClass
          ? { ...s, tool_selection_mode: mode, selected_tools: tools }
          : s,
      ),
    );
  };

  // モデル変更時に温度/トークンを許容範囲内へ補正
  useEffect(() => {
    if (!currentModelConfig) return;

    setFormData((prev) => {
      const nextTemperature = Math.min(
        temperatureMax,
        Math.max(temperatureMin, prev.temperature),
      );
      const nextMaxTokens = Math.min(
        maxTokensMax,
        Math.max(maxTokensMin, prev.max_tokens),
      );

      if (
        nextTemperature === prev.temperature &&
        nextMaxTokens === prev.max_tokens
      ) {
        return prev;
      }

      return {
        ...prev,
        temperature: nextTemperature,
        max_tokens: nextMaxTokens,
      };
    });
  }, [
    currentModelConfig,
    temperatureMin,
    temperatureMax,
    maxTokensMin,
    maxTokensMax,
  ]);

  // AI強化ハンドラー
  // プロンプト強化は常にクラウドの固定モデル（有料LLM API）で実行する。
  // ローカルLLMの品質では強化用途に不十分なため、意図的にローカル分岐は設けない。
  const handleEnhancePrompt = async () => {
    setIsEnhancing(true);
    setEnhanceError("");

    try {
      const result = await enhanceSystemPrompt(formData.system_prompt || "");

      if (!result.success) {
        setEnhanceError(result.error || "プロンプト生成に失敗しました");
        return;
      }

      setFormData({ ...formData, system_prompt: result.data || "" });
    } catch {
      setEnhanceError("プロンプト生成中にエラーが発生しました");
    } finally {
      setIsEnhancing(false);
    }
  };

  // 画像アップロードハンドラー
  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    // ファイルサイズチェック（5MB）
    if (file.size > 5 * 1024 * 1024) {
      setError("画像サイズは5MB以下にしてください");
      return;
    }

    // ファイルタイプチェック
    if (!file.type.startsWith("image/")) {
      setError("画像ファイルを選択してください");
      return;
    }

    // プレビュー用にFileReaderで読み込み
    const reader = new FileReader();
    reader.onloadend = () => {
      setSelectedImage(reader.result as string);
      setShowCropper(true);
    };
    reader.readAsDataURL(file);
  };

  const handleCropComplete = async (croppedBlob: Blob) => {
    // エージェント作成時は、プレビュー用のURLを生成（保存時にアップロード）
    // 古いプレビューURLがあればクリーンアップ
    if (formData.avatar_url && formData.avatar_url.startsWith("blob:")) {
      URL.revokeObjectURL(formData.avatar_url);
    }
    const previewUrl = URL.createObjectURL(croppedBlob);
    setFormData({ ...formData, avatar_url: previewUrl });
    setPendingAvatarBlob(croppedBlob);
    setShowCropper(false);
    setSelectedImage(null);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    startTransition(async () => {
      try {
        const providerEntry = providerModels.find(
          (provider) => provider.provider === formData.provider,
        );

        const modelConfig =
          providerEntry?.models.find(
            (model) => model.model === formData.model,
          ) || providerEntry?.models[0];

        if (!modelConfig) {
          throw new Error(
            "選択中モデルの設定取得に失敗しました。画面を再読み込みしてもう一度お試しください。",
          );
        }
        const normalizedTemperature = modelConfig
          ? clampToRange(
              formData.temperature,
              modelConfig.temperature_min,
              modelConfig.temperature_max,
            )
          : formData.temperature;
        const normalizedMaxTokens = modelConfig
          ? clampToRange(
              formData.max_tokens,
              modelConfig.max_tokens_min,
              modelConfig.max_tokens_max,
            )
          : formData.max_tokens;

        // Server Actionを呼び出す（401エラー時に自動リフレッシュ）
        const result = await createAgentWithAuth({
          name: formData.name,
          persona_type: formData.persona_type,
          model: formData.model,
          description: formData.description || undefined,
          avatar_url: undefined, // アバターは後でアップロード
          system_prompt: formData.system_prompt || undefined,
          provider: formData.provider,
          temperature: normalizedTemperature,
          max_tokens: normalizedMaxTokens,
          tools_enabled: true, // 常に有効
          streaming_enabled: formData.streaming_enabled,
          voice_enabled: formData.voice_enabled,
          realtime_voice: formData.realtime_voice,
          speech_speed: formData.speech_speed,
          voice_max_response_tokens: formData.voice_max_response_tokens,
          voice_instructions: formData.voice_instructions || null,
          services: selectedServices.length > 0 ? selectedServices : undefined,
        });

        if (!result) {
          throw new Error("Server Actionから応答がありません");
        }

        if (!result.success) {
          throw new Error(result.error || "Failed to create agent");
        }

        const agentId = result.data.id;

        // アバターがある場合はエージェント作成後にアップロード
        if (pendingAvatarBlob) {
          try {
            setIsUploadingAvatar(true);
            await uploadAgentAvatar(agentId, pendingAvatarBlob);
          } catch (err) {
            console.error("Failed to upload avatar:", err);
            // アバターのアップロードに失敗してもエージェント作成は成功
          } finally {
            setIsUploadingAvatar(false);
          }
        }

        // バックグラウンドで自己紹介を生成（遅延実行）
        setTimeout(() => {
          generateAgentIntroduction(
            agentId,
            {
              name: formData.name,
              persona_type: formData.persona_type,
              description: formData.description,
            },
            selectedServices,
          ).catch((err) => {
            console.error("Failed to generate introduction:", err);
          });
        }, 2000); // 2秒後に実行

        // すぐにrosterページに遷移
        router.push(`/dashboard/roster/${agentId}`);

        // フォームをリセット
        setFormData({
          name: "",
          description: "",
          avatar_url: "",
          persona_type: "assistant",
          system_prompt: "",
          provider: "openai",
          model: "gpt-4.1",
          temperature: 0.7,
          max_tokens: 2000,
          tools_enabled: true,
          streaming_enabled: true,
        });
        setPendingAvatarBlob(null);

        // デスクトップの場合もモバイルの場合も、rosterページに遷移するため
        // isDesktopフラグによる分岐を削除
      } catch (error) {
        console.error("Error creating agent:", error);
        setError(
          error instanceof Error
            ? error.message
            : "AI Agentの作成に失敗しました",
        );
      }
    });
  };

  return (
    <div className="flex flex-col h-full bg-gray-50 dark:bg-gray-900">
      {/* ヘッダー */}
      <div className="flex justify-between items-center px-4 h-16 bg-white border-b border-gray-200 sm:h-16 sm:px-6 dark:bg-gray-900 dark:border-gray-700">
        <div className="flex items-center space-x-3">
          <div className="flex justify-center items-center w-10 h-10 bg-green-100 rounded-lg dark:bg-green-500/20">
            <Bot className="w-5 h-5 text-green-600 drop-shadow-[0_0_8px_rgba(34,197,94,0.5)] dark:text-green-400" />
          </div>
          <div>
            <h1 className="text-sm font-semibold text-gray-900 dark:text-white">
              エージェント作成
            </h1>
            <p className="text-xs text-gray-500 dark:text-gray-400">
              あなた専用のエージェントを作成
            </p>
          </div>
        </div>
        {/* 戻るボタン（モバイルのみ、右側に配置） */}
        {!isDesktop && (
          <button
            onClick={onBack}
            className="flex justify-center items-center p-2 text-gray-600 rounded-lg transition-all duration-200 bg-gray-50/80 dark:text-gray-300 dark:bg-gray-800/50 hover:text-gray-900 hover:bg-gray-100 dark:hover:text-white dark:hover:bg-gray-700"
            title="戻る"
          >
            <ArrowRight className="w-5 h-5 rotate-180" />
          </button>
        )}
      </div>

      {/* フォーム */}
      <div className="overflow-y-auto flex-1">
        <form
          onSubmit={(e) => e.preventDefault()}
          className="p-4 mx-auto space-y-8 max-w-2xl sm:p-8 sm:space-y-10"
        >
          {/* セクション1: 基本情報 */}
          <div className="space-y-6">
            <div className="pb-3 border-b border-gray-200 dark:border-gray-800">
              <h2 className="text-lg font-semibold text-gray-900 dark:text-white">
                基本情報
              </h2>
            </div>

            {/* 名前入力 */}
            <div className="space-y-2">
              <label className="block text-sm font-medium text-gray-900 dark:text-white">
                エージェント名 <span className="text-green-600">*</span>
              </label>
              <input
                type="text"
                value={formData.name}
                onChange={(e) =>
                  setFormData({ ...formData, name: e.target.value })
                }
                placeholder="例: マイアシスタント"
                className={cn(
                  "px-4 py-3 w-full bg-white rounded-lg border border-gray-300 dark:bg-gray-900 dark:border-gray-700",
                  "focus:outline-none focus:ring-1 focus:ring-green-500 focus:border-green-500",
                  "placeholder-gray-400 text-gray-900 dark:text-white dark:placeholder-gray-500",
                )}
                required
              />
            </div>

            {/* 説明入力 */}
            <div className="space-y-2">
              <label className="block text-sm font-medium text-gray-900 dark:text-white">
                説明 <span className="text-xs text-gray-400">任意</span>
              </label>
              <textarea
                value={formData.description}
                onChange={(e) =>
                  setFormData({ ...formData, description: e.target.value })
                }
                placeholder="このエージェントの特徴や役割を説明してください"
                rows={3}
                className={cn(
                  "px-4 py-3 w-full bg-white rounded-lg border border-gray-300 dark:bg-gray-900 dark:border-gray-700",
                  "focus:outline-none focus:ring-1 focus:ring-green-500 focus:border-green-500",
                  "placeholder-gray-400 text-gray-900 resize-none dark:text-white dark:placeholder-gray-500",
                )}
              />
            </div>

            {/* アイコン設定 */}
            <div className="space-y-2">
              <label className="block text-sm font-medium text-gray-900 dark:text-white">
                アイコン <span className="text-xs text-gray-400">任意</span>
              </label>
              <div className="flex items-center space-x-3 md:space-x-4">
                {/* アバタープレビュー */}
                <div className="relative">
                  <div className="flex overflow-hidden justify-center items-center w-16 h-16 bg-gray-300 rounded-full ring-2 ring-gray-200 shadow-lg md:w-20 md:h-20 dark:bg-gray-700 dark:ring-gray-800">
                    {isUploadingAvatar ? (
                      <div className="w-5 h-5 rounded-full border-2 border-white animate-spin md:w-6 md:h-6 border-t-transparent" />
                    ) : formData.avatar_url ? (
                      <img
                        src={formData.avatar_url}
                        alt="アイコンプレビュー"
                        className="object-cover w-full h-full"
                      />
                    ) : (
                      <Bot className="w-6 h-6 text-white md:w-8 md:h-8" />
                    )}
                  </div>
                  <input
                    type="file"
                    id="agent-avatar-upload"
                    accept="image/*"
                    className="hidden"
                    onChange={handleFileChange}
                    disabled={isUploadingAvatar || isPending}
                  />
                  <label
                    htmlFor="agent-avatar-upload"
                    className="flex absolute -right-1 -bottom-1 justify-center items-center w-7 h-7 text-white bg-green-500 rounded-full ring-2 ring-white shadow-lg transition-all duration-200 cursor-pointer md:w-8 md:h-8 hover:bg-green-600 hover:scale-110 dark:ring-gray-900"
                  >
                    <Camera className="w-3.5 h-3.5 md:w-4 md:h-4" />
                  </label>
                </div>
                <div className="flex-1">
                  <p className="text-xs text-gray-600 dark:text-gray-400">
                    クリックして画像を選択してください
                  </p>
                  <p className="mt-1 text-xs text-gray-500 dark:text-gray-500">
                    推奨: 正方形の画像、最大5MB
                  </p>
                </div>
              </div>
            </div>
          </div>

          {/* セクション2: パーソナリティ設定 */}
          <div className="space-y-6">
            <div className="pb-3 border-b border-gray-200 dark:border-gray-800">
              <h2 className="text-lg font-semibold text-gray-900 dark:text-white">
                パーソナリティ
              </h2>
            </div>

            {/* パーソナリティ選択 */}
            <div className="space-y-2">
              <label className="block text-sm font-medium text-gray-900 dark:text-white">
                対話スタイル
              </label>
              <div className="grid grid-cols-2 gap-3">
                {personalities.map((personality) => {
                  const isSelected = formData.persona_type === personality.id;
                  return (
                    <button
                      key={personality.id}
                      type="button"
                      onClick={() =>
                        setFormData({
                          ...formData,
                          persona_type: isSelected ? "" : personality.id,
                        })
                      }
                      className={cn(
                        "relative p-4 text-center rounded-lg border transition-all",
                        isSelected
                          ? "bg-green-50 border-green-500 dark:bg-green-900/20 dark:border-green-500"
                          : "bg-white border-gray-300 dark:bg-gray-900 dark:border-gray-700 hover:border-gray-400 dark:hover:border-gray-600",
                      )}
                    >
                      <div className="flex flex-col items-center space-y-1">
                        <h4 className="text-sm font-medium text-gray-900 dark:text-white">
                          {personality.name}
                        </h4>
                        <p className="text-xs text-gray-500 dark:text-gray-400">
                          {personality.description}
                        </p>
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* システムプロンプト */}
            <div className="space-y-2">
              <div className="flex justify-between items-center">
                <label className="block text-sm font-medium text-gray-900 dark:text-white">
                  カスタム指示{" "}
                </label>
                <button
                  type="button"
                  onClick={handleEnhancePrompt}
                  onMouseEnter={() => setIsEnhanceButtonHovered(true)}
                  onMouseLeave={() => setIsEnhanceButtonHovered(false)}
                  disabled={isEnhancing || !formData.system_prompt?.trim()}
                  className={cn(
                    "flex items-center gap-1.5 px-4 py-2 text-xs font-bold rounded-xl transition-all duration-300 transform",
                    isEnhancing || !formData.system_prompt?.trim()
                      ? "bg-gray-200 text-gray-400 cursor-not-allowed dark:bg-gray-800"
                      : "text-white bg-gradient-to-r from-emerald-500 via-emerald-400 to-cyan-500 shadow-lg hover:from-emerald-600 hover:via-emerald-500 hover:to-cyan-600 hover:scale-105 hover:shadow-emerald-500/30",
                  )}
                  title={
                    !formData.system_prompt?.trim()
                      ? "カスタム指示を入力してください"
                      : "AIでカスタム指示を強化"
                  }
                >
                  {isEnhancing ? (
                    <>
                      <div className="w-3 h-3 rounded-full border-2 border-white animate-spin border-t-transparent" />
                      <span>生成中...</span>
                    </>
                  ) : (
                    <>
                      <span>AI強化</span>
                    </>
                  )}
                </button>
              </div>
              <textarea
                value={formData.system_prompt}
                onChange={(e) =>
                  setFormData({ ...formData, system_prompt: e.target.value })
                }
                placeholder="エージェントの振る舞いや特徴を具体的指示（キーワード入力→AI強化を使ってみよう）"
                rows={Math.max(
                  6,
                  Math.ceil((formData.system_prompt?.length || 0) / 50),
                )}
                disabled={isEnhancing}
                className={cn(
                  "px-4 py-3 w-full bg-white rounded-lg border-2 transition-all duration-300",
                  "focus:outline-none focus:ring-2 focus:ring-green-500 focus:border-green-500",
                  "text-sm placeholder-gray-400 text-gray-900 resize-none dark:text-white dark:placeholder-gray-500",
                  isEnhancing && "opacity-50 cursor-not-allowed",
                  isEnhanceButtonHovered &&
                    !isEnhancing &&
                    formData.system_prompt?.trim()
                    ? "border-emerald-400 shadow-lg shadow-emerald-500/20 dark:border-emerald-500 dark:bg-gray-900 animate-glow-border"
                    : "border-gray-300 dark:bg-gray-900 dark:border-gray-700",
                )}
              />
              {enhanceError && (
                <p className="mt-1 text-xs text-red-600 dark:text-red-400">
                  {enhanceError}
                </p>
              )}
            </div>
          </div>

          {/* セクション3: AI モデル設定 */}
          <div className="space-y-6">
            <div className="pb-3 border-b border-gray-200 dark:border-gray-800">
              <h2 className="text-lg font-semibold text-gray-900 dark:text-white">
                AI モデル設定
              </h2>
            </div>

            {/* プロバイダーとモデル選択 */}
            <div className="space-y-2">
              <label className="block text-sm font-medium text-gray-900 dark:text-white">
                AI プロバイダー
              </label>
              <div className="grid grid-cols-3 gap-3">
                {providerModels.map((provider) => (
                  <button
                    key={provider.provider}
                    type="button"
                    onClick={() => {
                      setFormData((prev) => {
                        const firstModel = provider.models[0]?.model;
                        if (!firstModel) return prev;
                        return applyModelConstraints(
                          prev,
                          provider.provider,
                          firstModel,
                        );
                      });
                    }}
                    className={cn(
                      "p-3 rounded-lg border transition-all font-medium text-sm",
                      formData.provider === provider.provider
                        ? "bg-green-50 border-green-500 text-green-700 dark:bg-green-900/20 dark:text-green-400 dark:border-green-500"
                        : "bg-white border-gray-300 text-gray-700 dark:bg-gray-900 dark:border-gray-700 dark:text-gray-300 hover:border-gray-400 dark:hover:border-gray-600",
                    )}
                  >
                    {providerLabels[provider.provider] || provider.provider}
                  </button>
                ))}
              </div>
              {providerModels.length === 0 && (
                <p className="text-xs text-gray-500 dark:text-gray-400">
                  現在利用可能なモデルがありません。
                </p>
              )}
            </div>

            <div className="space-y-2">
              <label className="block text-sm font-medium text-gray-900 dark:text-white">
                モデル
              </label>
              <div className="space-y-2">
                {currentProvider?.models.map((model) => {
                  const isLocalModel = model.execution_location === "client";
                  // WebGPU 非対応時はローカルモデルを選択不可にする
                  const disabledLocal = isLocalModel && !localWebGPUSupported;
                  return (
                    <button
                      key={model.id}
                      type="button"
                      disabled={disabledLocal}
                      onClick={() => {
                        if (disabledLocal) return;
                        setFormData((prev) =>
                          applyModelConstraints(
                            prev,
                            prev.provider,
                            model.model,
                          ),
                        );
                      }}
                      className={cn(
                        "w-full p-4 rounded-lg border transition-all text-left",
                        disabledLocal
                          ? "bg-gray-100 border-gray-200 opacity-60 cursor-not-allowed dark:bg-gray-800 dark:border-gray-700"
                          : formData.model === model.model
                            ? "bg-green-50 border-green-500 dark:bg-green-900/20 dark:border-green-500"
                            : "bg-white border-gray-300 dark:bg-gray-900 dark:border-gray-700 hover:border-gray-400 dark:hover:bg-gray-600",
                      )}
                    >
                      <div className="flex gap-3 justify-between items-center">
                        <div className="min-w-0">
                          <h4 className="text-sm font-medium text-gray-900 dark:text-white">
                            {model.display_name}
                          </h4>
                          <p className="text-xs text-gray-500 truncate dark:text-gray-400">
                            {model.model}
                          </p>
                          {disabledLocal && (
                            <p className="text-[10px] text-amber-600 dark:text-amber-400">
                              WebGPU 非対応のため利用できません
                            </p>
                          )}
                        </div>
                        <div className="text-right shrink-0">
                          {isLocalModel ? (
                            <span className="inline-flex items-center rounded-full bg-emerald-100 px-2 py-0.5 text-[10px] font-medium text-emerald-700 dark:bg-emerald-900/40 dark:text-emerald-300">
                              ブラウザ実行・無料
                            </span>
                          ) : model.current_pricing ? (
                            <div className="space-y-0.5 font-mono text-[11px] leading-tight text-gray-600 dark:text-gray-300">
                              <p>
                                入力 $
                                {model.current_pricing.prompt_cost_per_1m.toFixed(
                                  2,
                                )}
                              </p>
                              <p>
                                出力 $
                                {model.current_pricing.completion_cost_per_1m.toFixed(
                                  2,
                                )}
                              </p>
                              <p className="text-[10px] text-gray-400 dark:text-gray-500">
                                / 1Mトークン
                              </p>
                            </div>
                          ) : (
                            <span className="text-[10px] text-amber-600 dark:text-amber-400">
                              単価未設定
                            </span>
                          )}
                        </div>
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Temperature設定 */}
            <div className="space-y-2">
              <div className="flex justify-between items-center">
                <label className="text-sm font-medium text-gray-900 dark:text-white">
                  創造性レベル (Temperature)
                </label>
                <span className="font-mono text-sm font-semibold text-green-600 dark:text-green-400">
                  {formData.temperature.toFixed(1)}
                </span>
              </div>
              {isTemperatureFixed ? (
                <div className="px-3 py-2 text-sm text-gray-700 bg-gray-100 rounded-lg border border-gray-300 dark:border-gray-700 dark:bg-gray-800 dark:text-gray-300">
                  このモデルの Temperature は固定値です:{" "}
                  <span className="font-mono font-semibold">
                    {temperatureMin.toFixed(1)}
                  </span>
                </div>
              ) : (
                <>
                  <input
                    type="range"
                    min={temperatureMin}
                    max={temperatureMax}
                    step="0.1"
                    value={formData.temperature}
                    onChange={(e) =>
                      setFormData({
                        ...formData,
                        temperature: parseFloat(e.target.value),
                      })
                    }
                    className={GREEN_RANGE_SLIDER_CLASS}
                  />
                  <div className="flex justify-between text-xs text-gray-500 dark:text-gray-400">
                    <span>最小 ({temperatureMin.toFixed(1)})</span>
                    <span>
                      中央 ({((temperatureMin + temperatureMax) / 2).toFixed(1)}
                      )
                    </span>
                    <span>最大 ({temperatureMax.toFixed(1)})</span>
                  </div>
                </>
              )}
            </div>

            {/* Max Tokens設定 */}
            <div className="space-y-2">
              <div className="flex justify-between items-center">
                <label className="text-sm font-medium text-gray-900 dark:text-white">
                  最大トークン数
                </label>
                <span className="font-mono text-sm font-semibold text-green-600 dark:text-green-400">
                  {formData.max_tokens}
                </span>
              </div>
              <input
                type="range"
                min={maxTokensMin}
                max={maxTokensMax}
                step="1"
                value={formData.max_tokens}
                onChange={(e) =>
                  setFormData({
                    ...formData,
                    max_tokens: parseInt(e.target.value),
                  })
                }
                className={GREEN_RANGE_SLIDER_CLASS}
              />
              <p className="text-xs text-gray-500 dark:text-gray-400">
                設定可能範囲: {maxTokensMin} - {maxTokensMax}
              </p>
            </div>
          </div>

          <div className="space-y-4">
            <div className="pb-3 border-b border-gray-200 dark:border-gray-800">
              <h2 className="text-lg font-semibold text-gray-900 dark:text-white">
                音声通話
              </h2>
            </div>
            <VoiceAgentSettingsSection
              isWebLLM={formData.provider === "webllm"}
              formData={{
                voice_enabled: formData.voice_enabled,
                realtime_voice: formData.realtime_voice,
                speech_speed: formData.speech_speed,
                voice_max_response_tokens: formData.voice_max_response_tokens,
                voice_instructions: formData.voice_instructions || undefined,
              }}
              onChange={(patch) =>
                setFormData((prev) => ({ ...prev, ...patch }))
              }
            />
          </div>

          {/* セクション4: 機能設定 */}
          <div className="space-y-6">
            <div className="pb-3 border-b border-gray-200 dark:border-gray-800">
              <h2 className="text-lg font-semibold text-gray-900 dark:text-white">
                機能設定
              </h2>
            </div>

            <div className="space-y-4">
              {/* ストリーミング有効化 */}
              <div className="flex justify-between items-center py-3">
                <div className="flex-1">
                  <h4 className="font-medium text-gray-900 dark:text-white">
                    ストリーミングチャット
                  </h4>
                  <p className="mt-1 text-xs text-gray-500 dark:text-gray-400">
                    応答をリアルタイムで表示します（対応モデルのみ）
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() =>
                    setFormData({
                      ...formData,
                      streaming_enabled: !formData.streaming_enabled,
                    })
                  }
                  className={cn(
                    "relative inline-flex h-7 w-12 items-center rounded-full transition-colors duration-200 focus:outline-none focus:ring-1 focus:ring-green-500 focus:ring-offset-2",
                    formData.streaming_enabled
                      ? "bg-green-500"
                      : "bg-gray-300 dark:bg-gray-600",
                  )}
                >
                  <span
                    className={cn(
                      "inline-block h-5 w-5 transform rounded-full bg-white transition-transform duration-200",
                      formData.streaming_enabled
                        ? "translate-x-6"
                        : "translate-x-1",
                    )}
                  />
                </button>
              </div>

              {/* サービス選択 */}
              <div className="py-3">
                <div className="flex justify-between items-center mb-3">
                  <div>
                    <h4 className="font-medium text-gray-900 dark:text-white">
                      外部サービス連携
                    </h4>
                    <p className="mt-1 text-xs text-gray-500 dark:text-gray-400">
                      このエージェントが使用できるサービスとツールを設定
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => setIsServiceModalOpen(true)}
                    className="px-3 py-1.5 text-sm font-medium text-green-600 dark:text-green-400 bg-green-50 dark:bg-green-900/20 rounded-lg hover:bg-green-100 dark:hover:bg-green-900/30 transition-colors"
                  >
                    サービスを追加
                  </button>
                </div>

                {/* 選択済みサービス一覧 */}
                {selectedServices.length > 0 ? (
                  <div className="space-y-2">
                    {selectedServices.map((service) => {
                      const userService = userServices.find(
                        (s) => s.service.class_name === service.service_class,
                      );
                      const isExpanded = expandedServices.has(
                        service.service_class,
                      );

                      return (
                        <div
                          key={service.service_class}
                          className="bg-white rounded-lg border border-gray-200 dark:border-gray-700 dark:bg-gray-800/50"
                        >
                          {/* サービスヘッダー */}
                          <div className="flex gap-3 items-center p-3">
                            <div
                              className={cn(
                                "w-10 h-10 rounded-lg flex items-center justify-center flex-shrink-0",
                                userService?.service.type === "built_in"
                                  ? "bg-gradient-to-br from-blue-500 to-blue-600"
                                  : "bg-gradient-to-br from-green-500 to-green-600",
                              )}
                            >
                              <Server className="w-5 h-5 text-white" />
                            </div>
                            <div className="flex-1 min-w-0">
                              <h5 className="font-medium text-gray-900 truncate dark:text-white">
                                {service.service_name}
                              </h5>
                              <p className="text-xs text-gray-500 dark:text-gray-400">
                                {service.tool_selection_mode === "all"
                                  ? "全ツール使用可能"
                                  : `${service.selected_tools.length}個のツールを選択中`}
                              </p>
                            </div>
                            <button
                              type="button"
                              onClick={() =>
                                toggleServiceExpand(service.service_class)
                              }
                              className="p-2 text-gray-400 rounded-lg transition-colors hover:text-gray-600 dark:hover:text-gray-300 hover:bg-gray-100 dark:hover:bg-gray-700"
                            >
                              {isExpanded ? (
                                <ChevronUp className="w-4 h-4" />
                              ) : (
                                <ChevronDown className="w-4 h-4" />
                              )}
                            </button>
                            <button
                              type="button"
                              onClick={() =>
                                handleRemoveService(service.service_class)
                              }
                              className="p-2 text-red-400 rounded-lg transition-colors hover:text-red-600 dark:hover:text-red-300 hover:bg-red-50 dark:hover:bg-red-900/20"
                            >
                              <X className="w-4 h-4" />
                            </button>
                          </div>

                          {/* ツール一覧（展開時） */}
                          {isExpanded && userService && (
                            <div className="p-3 space-y-2 border-t border-gray-200 dark:border-gray-700">
                              <div className="flex gap-2 mb-2">
                                <button
                                  type="button"
                                  onClick={() =>
                                    updateToolSelection(
                                      service.service_class,
                                      "all",
                                      [],
                                    )
                                  }
                                  className={cn(
                                    "px-3 py-1 text-xs rounded-lg transition-colors",
                                    service.tool_selection_mode === "all"
                                      ? "bg-green-500 text-white"
                                      : "bg-gray-200 dark:bg-gray-700 text-gray-700 dark:text-gray-300",
                                  )}
                                >
                                  全ツール
                                </button>
                                <button
                                  type="button"
                                  onClick={() =>
                                    updateToolSelection(
                                      service.service_class,
                                      "selected",
                                      [],
                                    )
                                  }
                                  className={cn(
                                    "px-3 py-1 text-xs rounded-lg transition-colors",
                                    service.tool_selection_mode === "selected"
                                      ? "bg-green-500 text-white"
                                      : "bg-gray-200 dark:bg-gray-700 text-gray-700 dark:text-gray-300",
                                  )}
                                >
                                  個別選択
                                </button>
                              </div>

                              {service.tool_selection_mode === "selected" && (
                                <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                                  {userService.tools.map((tool) => {
                                    const isSelected =
                                      service.selected_tools.includes(
                                        tool.name,
                                      );
                                    return (
                                      <button
                                        key={tool.name}
                                        type="button"
                                        onClick={() => {
                                          const newTools = isSelected
                                            ? service.selected_tools.filter(
                                                (t) => t !== tool.name,
                                              )
                                            : [
                                                ...service.selected_tools,
                                                tool.name,
                                              ];
                                          updateToolSelection(
                                            service.service_class,
                                            "selected",
                                            newTools,
                                          );
                                        }}
                                        className={cn(
                                          "flex gap-2 items-center p-2 text-left rounded-lg transition-colors",
                                          isSelected
                                            ? "text-green-900 bg-green-100 dark:bg-green-900/30 dark:text-green-300"
                                            : "text-gray-600 bg-gray-100 dark:bg-gray-700 dark:text-gray-400",
                                        )}
                                      >
                                        {isSelected ? (
                                          <CheckSquare className="flex-shrink-0 w-4 h-4" />
                                        ) : (
                                          <Square className="flex-shrink-0 w-4 h-4" />
                                        )}
                                        <div className="flex-1 min-w-0">
                                          <div className="text-sm font-medium truncate">
                                            {tool.name}
                                          </div>
                                        </div>
                                      </button>
                                    );
                                  })}
                                </div>
                              )}
                            </div>
                          )}
                        </div>
                      );
                    })}
                  </div>
                ) : (
                  <div className="py-6 text-center rounded-lg border border-gray-300 border-dashed dark:border-gray-700">
                    <Server className="mx-auto mb-2 w-8 h-8 text-gray-400" />
                    <p className="text-sm text-gray-500 dark:text-gray-400">
                      サービスが選択されていません
                    </p>
                  </div>
                )}
              </div>
            </div>
          </div>

          {/* エラー表示 */}
          {error && (
            <div className="p-4 bg-red-50 rounded-lg border border-red-200 dark:bg-red-900/20 dark:border-red-800">
              <p className="text-sm text-red-700 dark:text-red-400">{error}</p>
            </div>
          )}

          {/* 作成ボタン */}
          <div className="pt-6 border-t border-gray-200 dark:border-gray-800">
            <button
              type="button"
              onClick={(e) => {
                e.preventDefault();
                handleSubmit(e as React.FormEvent);
              }}
              disabled={!formData.name || !formData.model || isPending}
              className={cn(
                "px-6 py-3 w-full font-medium rounded-lg transition-all",
                "flex justify-center items-center space-x-2",
                "text-white bg-green-600 hover:bg-green-700",
                "disabled:bg-gray-400 dark:disabled:bg-gray-600",
                "disabled:cursor-not-allowed",
              )}
            >
              {isPending ? (
                <>
                  <div className="w-4 h-4 rounded-full border-2 border-white animate-spin border-t-transparent" />
                  <span>作成中...</span>
                </>
              ) : (
                <span>エージェントを作成</span>
              )}
            </button>
          </div>
        </form>

        {/* サービス選択モーダル */}
        <ServiceSelectorModal
          isOpen={isServiceModalOpen}
          onClose={() => setIsServiceModalOpen(false)}
          userServices={userServices}
          onAddServices={handleAddServices}
        />

        {/* 画像トリミングモーダル */}
        {showCropper && selectedImage && (
          <ImageCropper
            src={selectedImage}
            onCropComplete={handleCropComplete}
            onCancel={() => {
              setShowCropper(false);
              setSelectedImage(null);
            }}
          />
        )}
      </div>
    </div>
  );
}

export interface UserFriendAddPanelProps {
  onBack: () => void;
  isDesktop?: boolean;
}

export function UserFriendAddPanel({
  onBack,
  isDesktop = false,
}: UserFriendAddPanelProps) {
  const [searchQuery, setSearchQuery] = useState("");

  const addMethods = [
    {
      icon: QrCode,
      title: "QRコードスキャン",
      description: "QRコードをスキャンして新規追加",
      iconColor: "text-gray-600 dark:text-gray-400",
      bgColor: "bg-gray-100 dark:bg-gray-800",
    },
    {
      icon: Users,
      title: "連絡先から招待",
      description: "連絡先の友だちをアプリに招待",
      iconColor: "text-gray-600 dark:text-gray-400",
      bgColor: "bg-gray-100 dark:bg-gray-800",
    },
  ];

  return (
    <div className="flex flex-col h-full bg-gray-50 dark:bg-gray-900">
      {/* ヘッダー */}
      <div className="flex justify-between items-center px-4 h-16 bg-white border-b border-gray-200 sm:h-16 sm:px-6 dark:bg-gray-900 dark:border-gray-700">
        <div className="flex items-center space-x-3">
          <div className="flex justify-center items-center w-10 h-10 bg-gray-100 rounded-lg dark:bg-gray-800">
            <User className="w-5 h-5 text-gray-600 dark:text-gray-400" />
          </div>
          <div>
            <h1 className="text-sm font-semibold text-gray-900 dark:text-white">
              ユーザー追加
            </h1>
            <p className="text-xs text-gray-500 dark:text-gray-400">
              新しいユーザーを追加
            </p>
          </div>
        </div>
        {/* 戻るボタン（モバイルのみ、右側に配置） */}
        {!isDesktop && (
          <button
            onClick={onBack}
            className="flex justify-center items-center p-2 text-gray-600 rounded-lg transition-all duration-200 bg-gray-50/80 dark:text-gray-300 dark:bg-gray-800/50 hover:text-gray-900 hover:bg-gray-100 dark:hover:text-white dark:hover:bg-gray-700"
            title="戻る"
          >
            <ArrowRight className="w-5 h-5 rotate-180" />
          </button>
        )}
      </div>

      {/* コンテンツ */}
      <div className="overflow-y-auto flex-1">
        <div className="p-4 mx-auto space-y-8 max-w-2xl sm:p-8 sm:space-y-10">
          {/* 検索セクション */}
          <div className="space-y-4">
            <div className="pb-3 border-b border-gray-200 dark:border-gray-800">
              <h2 className="text-lg font-semibold text-gray-900 dark:text-white">
                ユーザー名で検索
              </h2>
            </div>
            <div className="flex space-x-2">
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="ユーザー名を入力..."
                className={cn(
                  "flex-1 px-4 py-3 bg-white rounded-lg border border-gray-300 dark:bg-gray-900 dark:border-gray-700",
                  "focus:outline-none focus:ring-1 focus:ring-green-500 focus:border-green-500",
                  "placeholder-gray-400 text-gray-900 dark:text-white dark:placeholder-gray-500",
                )}
              />
              <button
                className={cn(
                  "px-6 py-3 font-medium rounded-lg transition-all",
                  "text-white bg-green-600 hover:bg-green-700",
                )}
              >
                検索
              </button>
            </div>
            {searchQuery && (
              <div className="p-3 bg-gray-50 rounded-lg dark:bg-gray-800">
                <p className="text-sm text-center text-gray-500 dark:text-gray-400">
                  「{searchQuery}」の検索結果はありません
                </p>
              </div>
            )}
          </div>

          {/* 追加方法 */}
          <div className="space-y-4">
            <div className="pb-3 border-b border-gray-200 dark:border-gray-800">
              <h2 className="text-lg font-semibold text-gray-900 dark:text-white">
                その他の追加方法
              </h2>
            </div>
            <div className="space-y-3">
              {addMethods.map((method, index) => {
                const Icon = method.icon;
                return (
                  <button
                    key={index}
                    onClick={() => {
                      // 実装予定
                    }}
                    className={cn(
                      "flex items-center p-4 space-x-3 w-full bg-white rounded-lg border border-gray-300",
                      "text-left transition-all dark:bg-gray-900 dark:border-gray-700",
                      "hover:border-gray-400 dark:hover:border-gray-600 hover:bg-gray-50 dark:hover:bg-gray-800",
                    )}
                  >
                    <div
                      className={cn(
                        "w-10 h-10 rounded-lg flex items-center justify-center",
                        method.bgColor,
                      )}
                    >
                      <Icon className={cn("w-5 h-5", method.iconColor)} />
                    </div>
                    <div className="flex-1">
                      <h4 className="text-sm font-medium text-gray-900 dark:text-white">
                        {method.title}
                      </h4>
                      <p className="mt-0.5 text-xs text-gray-500 dark:text-gray-400">
                        {method.description}
                      </p>
                    </div>
                    <ArrowRight className="w-4 h-4 text-gray-400" />
                  </button>
                );
              })}
            </div>
          </div>

          {/* 招待セクション */}
          <div className="space-y-4">
            <div className="pb-3 border-b border-gray-200 dark:border-gray-800">
              <h2 className="text-lg font-semibold text-gray-900 dark:text-white">
                ユーザーを招待
              </h2>
              <p className="mt-1 text-sm text-gray-500 dark:text-gray-400">
                招待リンクを送ってユーザーをアプリに招待しましょう
              </p>
            </div>
            <button
              className={cn(
                "px-6 py-3 w-full font-medium rounded-lg transition-all",
                "text-white bg-green-600 hover:bg-green-700",
              )}
            >
              招待リンクを作成
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
