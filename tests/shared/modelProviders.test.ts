import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { ModelMark } from '@/components/ModelMark';
import { MODEL_PALETTE, modelColor } from '@/shared/modelColors';
import { MODEL_ICON_PATHS, modelIconSvg } from '@/shared/modelIcons';
import { modelProvider } from '@/shared/modelProviders';

describe('모델 제공사', () => {
  it.each([
    ['claude-opus-4-5', 'claude'], ['anthropic/claude-sonnet-4', 'claude'], ['gpt-5-codex', 'openai'], ['o3', 'openai'],
    ['o3-mini', 'openai'], ['gemini-2.5-pro', 'gemini'], ['gemma-3', 'gemini'], ['grok-4', 'grok'], ['deepseek-v3.1', 'deepseek'],
    ['qwen3-coder', 'qwen'], ['glm-4.6', 'glm'], ['devstral-medium', 'mistral'], ['llama-4-maverick', 'meta'],
    ['kimi-k2', 'kimi'], ['cursor-small', 'cursor'], ['copilot-chat', 'copilot']
  ])('%s는 %s 제공사다', (name, key) => expect(modelProvider(name)?.key).toBe(key));

  it.each([
    ['o1', 'openai'], ['o4-mini', 'openai'], ['codex-mini', 'openai'], ['chatgpt-4o-latest', 'openai'], ['qwq-32b', 'qwen'],
    ['zhipu-1', 'glm'], ['mistral-large', 'mistral'], ['codestral-latest', 'mistral'], ['magistral-small', 'mistral'],
    ['moonshot-v1', 'kimi'], ['OpenRouter/Meta-Llama/Llama-3', 'meta'], ['Claude-Opus-4', 'claude']
  ])('나머지 접두사와 대소문자, 여러 단계 경로: %s는 %s 제공사다', (name, key) => expect(modelProvider(name)?.key).toBe(key));

  it('맞지 않는 이름은 제공사가 없다', () => {
    for (const name of ['local-llm', 'ollama', 'o30-test', 'mygpt', '', 'claude/local-llm']) expect(modelProvider(name)).toBeNull();
  });
});

describe('제공사 색', () => {
  it('같은 제공사는 버전과 등급이 달라도 한 색이다', () => {
    expect(modelColor('claude-opus-4')).toBe('#d97757');
    expect(modelColor('claude-haiku-4-5')).toBe('#d97757');
    expect(modelColor('gemini-2.5-flash')).toBe(modelColor('gemini-2.5-pro'));
  });
  it('제공사마다 정해진 색이고, OpenAI 밖에는 두 테마가 같다', () => {
    const expected: Record<string, string> = {
      claude: '#d97757', gemini: '#4f8df8', grok: '#9aa3ae', deepseek: '#4d6bfe', qwen: '#7b61ff', glm: '#2bb5c9',
      mistral: '#f59e0b', llama: '#1877f2', kimi: '#a78bfa', cursor: '#9aa3ae', copilot: '#c084fc'
    };
    for (const [name, color] of Object.entries(expected)) {
      expect(modelColor(name)).toBe(color);
      expect(modelColor(name, 'light')).toBe(color);
    }
  });
  it('OpenAI는 테마에 따라 흑백이다', () => {
    expect(modelColor('gpt-5')).toBe('#d4d8de');
    expect(modelColor('gpt-5', 'light')).toBe('#3b4049');
  });
  it('제공사가 없으면 기존 팔레트, 기타는 전용 색이다', () => {
    expect(MODEL_PALETTE).toContain(modelColor('local-llm'));
    expect(modelColor('local-llm', 'light')).toBe(modelColor('local-llm'));
    expect(modelColor('기타')).toBe('#8a7dff');
  });
});

describe('모델 아이콘', () => {
  it('아이콘 SVG는 12개 제공사 모두 있고 모델 색으로 칠한다', () => {
    expect(Object.keys(MODEL_ICON_PATHS)).toHaveLength(12);
    const svg = modelIconSvg('claude', 10, 20, 16, '#d97757');
    expect(svg).toMatch(/^<svg x="10" y="20" width="16" height="16" viewBox="0 0 24 24" fill="#d97757"/);
    expect(svg).not.toContain('<title>');
    expect(svg.endsWith('</svg>')).toBe(true);
  });
  it('안쪽 마크업은 단색 경로만 담는다', () => {
    for (const inner of Object.values(MODEL_ICON_PATHS)) {
      expect(inner).toMatch(/^(<path [^<>]*><\/path>)+$/);
      expect(inner).not.toMatch(/fill=|url\(|href/);
    }
  });
  it('ModelMark는 제공사가 있으면 아이콘, 없으면 색 점이다', () => {
    const icon = renderToStaticMarkup(createElement(ModelMark, { name: 'gpt-5' }));
    expect(icon).toContain('data-provider="openai"');
    expect(icon).toContain('aria-hidden="true"');
    expect(icon).toContain('fill:light-dark(#3b4049, #d4d8de)');
    expect(icon).toContain('width="12"');
    expect(icon).toMatch(/^<svg [^>]*class="inline-block shrink-0"/);
    const dot = renderToStaticMarkup(createElement(ModelMark, { name: 'local-llm', size: 16, className: 'mr-1' }));
    // 바깥 상자는 아이콘과 같은 크기이고 className을 받으며, 점은 그 안의 가운데에 놓인다.
    const [, outer, inner] = dot.match(/^<span ([^>]*)><span ([^>]*)><\/span><\/span>$/) ?? [];
    expect(outer).toContain('aria-hidden="true"');
    expect(outer).toContain('data-provider="none"');
    expect(outer).toContain('class="inline-flex shrink-0 items-center justify-center mr-1"');
    expect(outer).toContain('style="width:16px;height:16px"');
    expect(dot).not.toContain('margin');
    expect(inner).toContain('class="rounded-full"');
    expect(inner).toContain(`style="width:11px;height:11px;background:${modelColor('local-llm')}"`);
  });
});
