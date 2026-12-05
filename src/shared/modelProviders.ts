export type ModelProviderKey =
  | 'claude'
  | 'openai'
  | 'gemini'
  | 'grok'
  | 'deepseek'
  | 'qwen'
  | 'glm'
  | 'mistral'
  | 'meta'
  | 'kimi'
  | 'cursor'
  | 'copilot';

export interface ModelProvider {
  key: ModelProviderKey;
  label: string;
  color: { dark: string; light: string };
}

/** 버전이나 등급과 상관없이 제공사마다 한 색. OpenAI만 테마에 따라 밝기가 다르다. */
function provider(key: ModelProviderKey, label: string, dark: string, light = dark): ModelProvider {
  return { key, label, color: { dark, light } };
}

const RULES: ReadonlyArray<readonly [RegExp, ModelProvider]> = [
  [/^claude/, provider('claude', 'Claude', '#d97757')],
  // o1·o3·o4는 짧아서 이름 전체이거나 뒤에 '-'가 올 때만 인정한다.
  [/^(?:gpt|codex|chatgpt|o[134](?:-|$))/, provider('openai', 'OpenAI', '#d4d8de', '#3b4049')],
  [/^(?:gemini|gemma)/, provider('gemini', 'Gemini', '#4f8df8')],
  [/^grok/, provider('grok', 'Grok', '#9aa3ae')],
  [/^deepseek/, provider('deepseek', 'DeepSeek', '#4d6bfe')],
  [/^(?:qwen|qwq)/, provider('qwen', 'Qwen', '#7b61ff')],
  [/^(?:glm|zhipu)/, provider('glm', 'GLM', '#2bb5c9')],
  [/^(?:mistral|codestral|devstral|magistral)/, provider('mistral', 'Mistral', '#f59e0b')],
  [/^llama/, provider('meta', 'Meta', '#1877f2')],
  [/^(?:kimi|moonshot)/, provider('kimi', 'Kimi', '#a78bfa')],
  [/^cursor/, provider('cursor', 'Cursor', '#9aa3ae')],
  [/^copilot/, provider('copilot', 'Copilot', '#c084fc')]
];

/** 모델 이름으로 제공사를 고른다. `provider/model` 꼴이면 마지막 '/' 뒤만 본다. 모르는 이름은 null. */
export function modelProvider(name: string): ModelProvider | null {
  const lower = name.toLowerCase();
  const model = lower.slice(lower.lastIndexOf('/') + 1);
  return RULES.find(([pattern]) => pattern.test(model))?.[1] ?? null;
}
